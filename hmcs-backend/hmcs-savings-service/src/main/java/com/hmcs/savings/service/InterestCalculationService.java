package com.hmcs.savings.service;

import com.hmcs.savings.entity.Account;
import com.hmcs.savings.entity.DailyBalance;
import com.hmcs.savings.entity.Transaction;
import com.hmcs.savings.multitenancy.TenantContext;
import com.hmcs.savings.repository.AccountRepository;
import com.hmcs.savings.repository.DailyBalanceRepository;
import com.hmcs.savings.repository.TransactionRepository;
import jakarta.annotation.PostConstruct;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.Year;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
public class InterestCalculationService {

    private final AccountRepository accountRepository;
    private final DailyBalanceRepository dailyBalanceRepository;
    private final TransactionRepository transactionRepository;
    private final com.hmcs.savings.repository.SchedulerLogRepository schedulerLogRepository;
    private final JdbcTemplate jdbcTemplate;

    private final UUID SYSTEM_USER_ID = UUID.fromString("00000000-0000-0000-0000-000000000000");

    public InterestCalculationService(AccountRepository accountRepository,
                                      DailyBalanceRepository dailyBalanceRepository,
                                      TransactionRepository transactionRepository,
                                      com.hmcs.savings.repository.SchedulerLogRepository schedulerLogRepository,
                                      JdbcTemplate jdbcTemplate) {
        this.accountRepository = accountRepository;
        this.dailyBalanceRepository = dailyBalanceRepository;
        this.transactionRepository = transactionRepository;
        this.schedulerLogRepository = schedulerLogRepository;
        this.jdbcTemplate = jdbcTemplate;
    }

    /**
     * Gets all active tenant IDs from organizations table.
     * This ensures new tenants are picked up automatically as soon as they register,
     * even before they create any savings accounts.
     */
    private List<Integer> getAllTenantIds() {
        try {
            List<Integer> orgIds = jdbcTemplate.queryForList(
                "SELECT organization_id FROM auth_service.organizations WHERE organization_id > 0 AND status = 'ACTIVE'",
                Integer.class
            );
            if (!orgIds.isEmpty()) {
                return orgIds;
            }
        } catch (Exception ignored) {
        }
        try {
            List<Integer> tenantIds = jdbcTemplate.queryForList(
                "SELECT DISTINCT tenant_id FROM account_service.savings_accounts WHERE tenant_id IS NOT NULL AND tenant_id > 0",
                Integer.class
            );
            if (!tenantIds.isEmpty()) {
                return tenantIds;
            }
        } catch (Exception e) {
            System.err.println("Failed to get tenants: " + e.getMessage());
        }
        return java.util.Collections.singletonList(1);
    }

    /**
     * Runs asynchronously after startup and hourly to backfill any missing daily balance snapshots
     * for days the server was offline. Runs isolated per tenant.
     */
    @Scheduled(initialDelay = 45000, fixedDelay = 3600000)
    public void catchUpMissingDailyBalances() {
        List<Integer> tenantIds = getAllTenantIds();
        for (Integer tenantId : tenantIds) {
            try {
                TenantContext.setTenantId(tenantId);
                catchUpForTenant(tenantId);
            } catch (Exception e) {
                System.err.println("[InterestCalculationService] Catch-up failed for tenant " + tenantId + ": " + e.getMessage());
            } finally {
                TenantContext.clear();
            }
        }
    }

    @Transactional
    public void catchUpForTenant(Integer tenantId) {
        LocalDate yesterday = LocalDate.now().minusDays(1);
        
        com.hmcs.savings.entity.SchedulerLog lastLog = schedulerLogRepository
                .findFirstByTaskNameOrderByExecutionTimeDesc("EOD_SAVINGS").orElse(null);

        LocalDate lastProcessedDate;
        if (lastLog == null) {
            lastProcessedDate = yesterday.minusMonths(3);
        } else {
            lastProcessedDate = lastLog.getExecutionTime().toLocalDate();
        }

        LocalDate startDate = lastProcessedDate.plusDays(1);
        if (startDate.isAfter(yesterday)) {
            return;
        }

        boolean caughtUpAny = false;

        List<Account> activeAccounts = accountRepository.findByStatus("ACTIVE");

        System.out.println("[InterestCalculationService] Tenant " + tenantId + ": catching up from " + startDate + " to " + yesterday + " for " + activeAccounts.size() + " accounts");

        LocalDate date = startDate;
        while (!date.isAfter(yesterday)) {
            caughtUpAny = true;
            for (Account account : activeAccounts) {
                // Get all transactions for this account, sorted by timestamp ascending
                List<Transaction> allTransactions = transactionRepository
                        .findByAccountAccountId(account.getAccountId())
                        .stream()
                        .sorted(Comparator.comparing(Transaction::getTransactionTimestamp))
                        .toList();

                // Get all already-recorded snapshot dates
                List<LocalDate> recordedDates = dailyBalanceRepository
                        .findByAccountId(account.getAccountId())
                        .stream()
                        .map(DailyBalance::getRecordDate)
                        .toList();

                if (!recordedDates.contains(date)) {
                    LocalDateTime endOfDay = date.atTime(23, 59, 59);

                    Optional<Transaction> lastTx = allTransactions.stream()
                            .filter(tx -> !tx.getTransactionTimestamp().isAfter(endOfDay))
                            .reduce((first, second) -> second);

                    if (lastTx.isEmpty()) {
                        continue;
                    }

                    BigDecimal closingBalance = lastTx.get().getBalanceAfter();

                    DailyBalance snapshot = new DailyBalance();
                    snapshot.setAccountId(account.getAccountId());
                    snapshot.setRecordDate(date);
                    snapshot.setClosingBalance(closingBalance);
                    snapshot.setAnnualInterestRate(account.getAnnualInterestRate() != null
                            ? account.getAnnualInterestRate()
                            : new BigDecimal("0.0600"));
                    dailyBalanceRepository.save(snapshot);
                }

                // If this is the last day of the month, check if we missed monthly interest calculation
                if (date.equals(date.withDayOfMonth(date.lengthOfMonth()))) {
                    final LocalDate finalDate = date;
                    boolean alreadyCredited = transactionRepository.findByAccountAccountId(account.getAccountId())
                            .stream()
                            .anyMatch(tx -> ("INTEREST_CREDIT".equals(tx.getTransactionType()) || "INTEREST".equals(tx.getTransactionType())) &&
                                            tx.getTransactionTimestamp().toLocalDate().getMonth().equals(finalDate.getMonth()) &&
                                            tx.getTransactionTimestamp().toLocalDate().getYear() == finalDate.getYear());

                    if (!alreadyCredited) {
                        int daysInYear = Year.isLeap(date.getYear()) ? 366 : 365;
                        calculateAndCreditMonthlyInterest(account, date, daysInYear);
                        System.out.println("[InterestCalculationService] Auto-caught up monthly interest for account: " + account.getAccountId() + " for " + date);
                    }
                }
            }
            date = date.plusDays(1);
        }

        if (caughtUpAny) {
            com.hmcs.savings.entity.SchedulerLog log = new com.hmcs.savings.entity.SchedulerLog();
            log.setTaskName("EOD_SAVINGS");
            log.setExecutionTime(LocalDateTime.now());
            log.setStatus("SUCCESS");
            log.setDetails("CATCH-UP: Tenant " + tenantId + " - Recovered missing snapshots/interest for active accounts up to " + yesterday);
            schedulerLogRepository.save(log);
        }

        System.out.println("[InterestCalculationService] Catch-up complete for tenant " + tenantId + " up to: " + yesterday);
    }

    /**
     * Runs every day at 23:59 to take an end-of-day snapshot of the balance
     * and calculate/credit interest if it's the last day of the month.
     * Runs for ALL tenants.
     */
    @Scheduled(cron = "0 59 23 * * ?", zone = "Asia/Colombo")
    public void processDailyBalancesAndMonthlyInterest() {
        List<Integer> tenantIds = getAllTenantIds();
        System.out.println("[InterestCalculationService] EOD running for tenants: " + tenantIds);
        for (Integer tenantId : tenantIds) {
            try {
                TenantContext.setTenantId(tenantId);
                processDailyForTenant(tenantId);
            } finally {
                TenantContext.clear();
            }
        }
    }

    @Transactional
    public void processDailyForTenant(Integer tenantId) {
        LocalDate today = LocalDate.now();
        List<Account> activeAccounts = accountRepository.findByStatus("ACTIVE");

        int daysInYear = Year.isLeap(today.getYear()) ? 366 : 365;

        for (Account account : activeAccounts) {
            boolean alreadyRecorded = dailyBalanceRepository
                    .findByAccountId(account.getAccountId())
                    .stream()
                    .anyMatch(db -> today.equals(db.getRecordDate()));

            if (!alreadyRecorded) {
                DailyBalance snapshot = new DailyBalance();
                snapshot.setAccountId(account.getAccountId());
                snapshot.setRecordDate(today);
                snapshot.setClosingBalance(account.getBalance());
                snapshot.setAnnualInterestRate(account.getAnnualInterestRate() != null
                        ? account.getAnnualInterestRate()
                        : new BigDecimal("0.0600"));
                dailyBalanceRepository.save(snapshot);
            }

            if (today.equals(today.withDayOfMonth(today.lengthOfMonth()))) {
                calculateAndCreditMonthlyInterest(account, today, daysInYear);
            }
        }

        com.hmcs.savings.entity.SchedulerLog log = new com.hmcs.savings.entity.SchedulerLog();
        log.setTaskName("EOD_SAVINGS");
        log.setExecutionTime(LocalDateTime.now());
        log.setStatus("SUCCESS");
        log.setDetails("EOD: Tenant " + tenantId + " - Processed " + activeAccounts.size() + " accounts for " + today);
        schedulerLogRepository.save(log);
    }

    public void forceTriggerMonthlyInterest(int year, int month) {
        List<Integer> tenantIds = getAllTenantIds();
        for (Integer tenantId : tenantIds) {
            try {
                TenantContext.setTenantId(tenantId);
                LocalDate endOfMonth = LocalDate.of(year, month, 1).withDayOfMonth(LocalDate.of(year, month, 1).lengthOfMonth());
                int daysInYear = Year.isLeap(year) ? 366 : 365;
                List<Account> activeAccounts = accountRepository.findAll().stream()
                        .filter(a -> "ACTIVE".equals(a.getStatus()))
                        .toList();
                for (Account account : activeAccounts) {
                    calculateAndCreditMonthlyInterest(account, endOfMonth, daysInYear);
                }
            } finally {
                TenantContext.clear();
            }
        }
        System.out.println("[InterestCalculationService] Force triggered monthly interest for " + year + "-" + month);
    }

    public void calculateAndCreditMonthlyInterest(Account account, LocalDate endOfMonth, int daysInYear) {
        LocalDate startOfMonth = endOfMonth.withDayOfMonth(1);

        List<DailyBalance> monthBalances = dailyBalanceRepository
                .findByAccountIdAndRecordDateBetween(account.getAccountId(), startOfMonth, endOfMonth);

        if (monthBalances.isEmpty()) {
            return;
        }

        // Find the absolute minimum closing balance of the month
        BigDecimal minBalance = monthBalances.stream()
                .map(DailyBalance::getClosingBalance)
                .min(BigDecimal::compareTo)
                .orElse(BigDecimal.ZERO);

        // Get the latest interest rate of the month
        BigDecimal annualRate = monthBalances.get(monthBalances.size() - 1).getAnnualInterestRate();
        if (annualRate == null) {
            annualRate = account.getAnnualInterestRate() != null ? account.getAnnualInterestRate() : new BigDecimal("0.0600");
        }

        // Monthly Interest = (Min Balance × Annual Rate) / 12
        BigDecimal grossInterest = minBalance.multiply(annualRate)
                .divide(BigDecimal.valueOf(12), 6, RoundingMode.HALF_UP);

        if (grossInterest.compareTo(BigDecimal.ZERO) > 0) {
            BigDecimal netInterest = grossInterest.setScale(2, RoundingMode.HALF_UP);

            if (netInterest.compareTo(BigDecimal.ZERO) > 0) {
                account.setBalance(account.getBalance().add(netInterest));
                accountRepository.save(account);

                Transaction transaction = new Transaction();
                transaction.setAccount(account);
                transaction.setTransactionType("INTEREST");
                transaction.setAmount(netInterest);
                transaction.setBalanceAfter(account.getBalance());
                transaction.setTransactionTimestamp(endOfMonth.atTime(23, 59, 59));
                transaction.setProcessedBy(SYSTEM_USER_ID);
                transactionRepository.save(transaction);
            }
        }
    }
}

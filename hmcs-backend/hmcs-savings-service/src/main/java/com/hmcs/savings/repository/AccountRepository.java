package com.hmcs.savings.repository;
import com.hmcs.savings.dto.AccountSummaryDto;
import com.hmcs.savings.entity.Account;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.Optional;
import java.util.UUID;
import java.util.List;

public interface AccountRepository extends JpaRepository<Account, UUID> {
    List<Account> findByMemberId(UUID memberId);
    List<Account> findByBranchId(Integer branchId);
    List<Account> findByStatus(String status);
    Account findByAccountNumber(String accountNumber);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT a FROM Account a WHERE a.accountNumber = :accountNumber")
    Account findByAccountNumberForUpdate(@Param("accountNumber") String accountNumber);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT a FROM Account a WHERE a.accountId = :accountId")
    Optional<Account> findByIdForUpdate(@Param("accountId") UUID accountId);
    List<Account> findByBranchIdOrderByCreatedAtDesc(Integer branchId, org.springframework.data.domain.Pageable pageable);
    List<Account> findByBranchIdAndCreatedAtBetweenOrderByCreatedAtDesc(Integer branchId, java.time.LocalDateTime start, java.time.LocalDateTime end, org.springframework.data.domain.Pageable pageable);

    @Query("SELECT new com.hmcs.savings.dto.AccountSummaryDto(" +
           "a.tenantId, a.accountId, a.accountNumber, a.memberId, a.memberId2, a.memberId3, " +
           "a.occupation1, a.occupation2, a.occupation3, a.accountMode, a.modeOfOperation, " +
           "a.witnessName, a.witnessAddress, a.accountType, a.balance, a.initialDeposit, " +
           "a.branchId, a.createdAt, a.openedDate, a.status, a.childName, " +
           "a.childBirthCertificate, a.childDateOfBirth, a.annualInterestRate, a.isSocietyMember) " +
           "FROM Account a WHERE (:branchId IS NULL OR a.branchId = :branchId)")
    List<AccountSummaryDto> findAccountSummaries(@Param("branchId") Integer branchId);
}

package com.hmcs.savings.config;

import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * Ensures hot-path PostgreSQL indexes exist and periodically purges expired idempotency keys.
 */
@Component
public class DatabaseIndexInitializer {

    private static final Logger logger = LoggerFactory.getLogger(DatabaseIndexInitializer.class);
    private final JdbcTemplate jdbcTemplate;

    public DatabaseIndexInitializer(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @PostConstruct
    public void ensureIndexes() {
        List<String> statements = List.of(
            "CREATE INDEX IF NOT EXISTS idx_sav_acc_tenant_branch_num ON account_service.savings_accounts (tenant_id, branch_id, account_number)",
            "CREATE INDEX IF NOT EXISTS idx_sav_acc_tenant_member ON account_service.savings_accounts (tenant_id, member_id)",
            "CREATE INDEX IF NOT EXISTS idx_sav_acc_tenant_status ON account_service.savings_accounts (tenant_id, status)",
            "CREATE INDEX IF NOT EXISTS idx_sav_tx_account_ts ON account_service.transactions (account_id, transaction_timestamp DESC)",
            "CREATE INDEX IF NOT EXISTS idx_sav_tx_tenant_branch_ts ON account_service.transactions (tenant_id, branch_id, transaction_timestamp DESC)",
            "CREATE INDEX IF NOT EXISTS idx_sav_dbal_acc_date ON account_service.daily_balances (account_id, record_date)",
            "CREATE INDEX IF NOT EXISTS idx_sav_fd_tenant_branch_status ON account_service.fixed_deposits (tenant_id, branch_id, status)",
            "CREATE INDEX IF NOT EXISTS idx_sav_fd_member ON account_service.fixed_deposits (member_id)",
            "CREATE INDEX IF NOT EXISTS idx_sav_pa_status_created ON account_service.pending_approvals (status, created_at DESC)",
            "CREATE INDEX IF NOT EXISTS idx_sav_idem_expires ON account_service.idempotency_keys (expires_at)"
        );
        for (String sql : statements) {
            try {
                jdbcTemplate.execute(sql);
            } catch (Exception e) {
                logger.debug("Skipped index statement [{}]: {}", sql, e.getMessage());
            }
        }
    }

    @Scheduled(cron = "0 15 3 * * ?", zone = "Asia/Colombo")
    public void purgeExpiredIdempotencyKeys() {
        try {
            jdbcTemplate.update("DELETE FROM account_service.idempotency_keys WHERE expires_at < CURRENT_TIMESTAMP");
        } catch (Exception e) {
            logger.warn("Failed to purge expired savings idempotency keys: {}", e.getMessage());
        }
    }
}

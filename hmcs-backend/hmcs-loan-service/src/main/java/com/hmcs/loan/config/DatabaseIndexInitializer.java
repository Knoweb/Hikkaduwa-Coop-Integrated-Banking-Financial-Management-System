package com.hmcs.loan.config;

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
            "CREATE INDEX IF NOT EXISTS idx_loan_tenant_branch_status ON loan_service.loans (tenant_id, branch_id, status)",
            "CREATE INDEX IF NOT EXISTS idx_loan_tenant_member ON loan_service.loans (tenant_id, member_id)",
            "CREATE INDEX IF NOT EXISTS idx_loan_stage ON loan_service.loans (current_stage)",
            "CREATE INDEX IF NOT EXISTS idx_loan_repay_loan ON loan_service.loan_repayments (loan_id, payment_date)",
            "CREATE INDEX IF NOT EXISTS idx_loan_sched_loan ON loan_service.loan_schedules (loan_id, installment_number)",
            "CREATE INDEX IF NOT EXISTS idx_loan_ledger_branch_date ON loan_service.ledger_entries (tenant_id, branch_id, entry_date DESC)",
            "CREATE INDEX IF NOT EXISTS idx_loan_ledger_loan ON loan_service.ledger_entries (loan_id)",
            "CREATE INDEX IF NOT EXISTS idx_loan_pfc_branch_status ON loan_service.pending_field_collections (branch_id, status)",
            "CREATE INDEX IF NOT EXISTS idx_loan_pfc_user_status ON loan_service.pending_field_collections (field_officer_username, status)",
            "CREATE INDEX IF NOT EXISTS idx_loan_idem_expires ON loan_service.idempotency_keys (expires_at)"
        );
        for (String sql : statements) {
            try {
                jdbcTemplate.execute(sql);
            } catch (Exception e) {
                logger.debug("Skipped index statement [{}]: {}", sql, e.getMessage());
            }
        }
    }

    @Scheduled(cron = "0 20 3 * * ?", zone = "Asia/Colombo")
    public void purgeExpiredIdempotencyKeys() {
        try {
            jdbcTemplate.update("DELETE FROM loan_service.idempotency_keys WHERE expires_at < CURRENT_TIMESTAMP");
        } catch (Exception e) {
            logger.warn("Failed to purge expired loan idempotency keys: {}", e.getMessage());
        }
    }
}

package com.hmcs.pawning.config;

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
            "CREATE INDEX IF NOT EXISTS idx_pawn_ticket_tenant_branch ON pawning_service.pawn_tickets (tenant_id, branch_id, status, issue_date DESC)",
            "CREATE INDEX IF NOT EXISTS idx_pawn_ticket_member ON pawning_service.pawn_tickets (member_id)",
            "CREATE INDEX IF NOT EXISTS idx_pawn_pay_ticket ON pawning_service.pawn_payments (ticket_id, payment_date DESC)",
            "CREATE INDEX IF NOT EXISTS idx_pawn_idem_expires ON pawning_service.idempotency_keys (expires_at)"
        );
        for (String sql : statements) {
            try {
                jdbcTemplate.execute(sql);
            } catch (Exception e) {
                logger.debug("Skipped index statement [{}]: {}", sql, e.getMessage());
            }
        }
    }

    @Scheduled(cron = "0 25 3 * * ?", zone = "Asia/Colombo")
    public void purgeExpiredIdempotencyKeys() {
        try {
            jdbcTemplate.update("DELETE FROM pawning_service.idempotency_keys WHERE expires_at < CURRENT_TIMESTAMP");
        } catch (Exception e) {
            logger.warn("Failed to purge expired pawning idempotency keys: {}", e.getMessage());
        }
    }
}

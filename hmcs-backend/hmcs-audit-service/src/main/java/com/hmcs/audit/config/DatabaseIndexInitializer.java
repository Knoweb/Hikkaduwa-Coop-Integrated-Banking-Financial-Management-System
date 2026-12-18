package com.hmcs.audit.config;

import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * Ensures hot-path PostgreSQL indexes exist for audit queries.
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
            "CREATE INDEX IF NOT EXISTS idx_audit_corr_tenant_ts ON audit_service.audit_corrections (tenant_id, timestamp DESC)",
            "CREATE INDEX IF NOT EXISTS idx_audit_sys_tenant_ts ON audit_service.system_audit_logs (tenant_id, timestamp DESC)",
            "CREATE INDEX IF NOT EXISTS idx_audit_comments_tenant_branch ON audit_service.audit_comments (tenant_id, branch_id, created_at DESC)"
        );
        for (String sql : statements) {
            try {
                jdbcTemplate.execute(sql);
            } catch (Exception e) {
                logger.debug("Skipped index statement [{}]: {}", sql, e.getMessage());
            }
        }
    }
}

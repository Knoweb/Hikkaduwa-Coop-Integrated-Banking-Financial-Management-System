package com.hmcs.auth.config;

import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * Ensures hot-path PostgreSQL indexes exist for auth and member lookups.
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
            "CREATE INDEX IF NOT EXISTS idx_auth_users_username ON auth_service.users (username)",
            "CREATE INDEX IF NOT EXISTS idx_auth_users_tenant_branch ON auth_service.users (tenant_id, branch_id)",
            "CREATE INDEX IF NOT EXISTS idx_members_tenant_branch ON member_service.members (tenant_id, registered_branch_id)",
            "CREATE INDEX IF NOT EXISTS idx_members_nic ON member_service.members (nic)",
            "CREATE INDEX IF NOT EXISTS idx_members_membership_no ON member_service.members (membership_number)"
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

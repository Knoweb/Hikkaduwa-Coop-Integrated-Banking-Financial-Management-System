package com.hmcs.auth;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

import org.springframework.context.annotation.Bean;
import org.springframework.jdbc.core.JdbcTemplate;
import com.hmcs.auth.entity.Organization;
import com.hmcs.auth.repository.OrganizationRepository;
import java.util.List;

@SpringBootApplication
public class HmcsMemberAuthServiceApplication {

	public static void main(String[] args) {
		SpringApplication.run(HmcsMemberAuthServiceApplication.class, args);
	}

	@Bean
	public org.springframework.boot.CommandLineRunner syncDefaultsOnStartup(OrganizationRepository organizationRepository, JdbcTemplate jdbcTemplate) {
		return args -> {
			// Ensure multi-federation schema exists (idempotent, lock-safe migration)
			if (!tableExists(jdbcTemplate, "auth_service", "federations")) {
				jdbcTemplate.execute(
					"CREATE TABLE IF NOT EXISTS auth_service.federations (" +
					"federation_id SERIAL PRIMARY KEY, " +
					"name VARCHAR(255) NOT NULL, " +
					"code VARCHAR(100) NOT NULL UNIQUE, " +
					"status VARCHAR(20) DEFAULT 'ACTIVE', " +
					"created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)");
			}
			if (!columnExists(jdbcTemplate, "auth_service", "organizations", "federation_id")) {
				jdbcTemplate.execute("ALTER TABLE auth_service.organizations ADD COLUMN IF NOT EXISTS federation_id INTEGER");
			}
			if (!columnExists(jdbcTemplate, "auth_service", "users", "federation_id")) {
				jdbcTemplate.execute("ALTER TABLE auth_service.users ADD COLUMN IF NOT EXISTS federation_id INTEGER");
			}

			// Seed Demo Federation & Main Cooperative Federation if missing
			jdbcTemplate.update(
				"INSERT INTO auth_service.federations (name, code, status) " +
				"SELECT 'Demo Federation', 'demo', 'ACTIVE' " +
				"WHERE NOT EXISTS (SELECT 1 FROM auth_service.federations WHERE code = 'demo')");
			jdbcTemplate.update(
				"INSERT INTO auth_service.federations (name, code, status) " +
				"SELECT 'Main Cooperative Federation', 'main', 'ACTIVE' " +
				"WHERE NOT EXISTS (SELECT 1 FROM auth_service.federations WHERE code = 'main')");

			// Assign any unassigned organizations to Demo Federation only when needed
			Integer unassignedCount = jdbcTemplate.queryForObject(
				"SELECT COUNT(*) FROM auth_service.organizations WHERE federation_id IS NULL",
				Integer.class);
			if (unassignedCount != null && unassignedCount > 0) {
				Integer demoFedId = jdbcTemplate.queryForObject(
					"SELECT federation_id FROM auth_service.federations WHERE code = 'demo' LIMIT 1",
					Integer.class);
				if (demoFedId != null) {
					jdbcTemplate.update(
						"UPDATE auth_service.organizations SET federation_id = ? WHERE federation_id IS NULL",
						demoFedId);
				}
			}

			// Scope branch_name uniqueness to (tenant_id, branch_name) only if migration not yet applied
			if (needsBranchConstraintMigration(jdbcTemplate)) {
				jdbcTemplate.execute(
					"DO $$ " +
					"DECLARE c RECORD; " +
					"BEGIN " +
					"  FOR c IN (" +
					"    SELECT conname FROM pg_constraint " +
					"    WHERE conrelid = 'auth_service.branches'::regclass " +
					"      AND contype = 'u' " +
					"      AND array_length(conkey, 1) = 1 " +
					"      AND conkey[1] = (SELECT attnum FROM pg_attribute WHERE attrelid = 'auth_service.branches'::regclass AND attname = 'branch_name' AND NOT attisdropped)" +
					"  ) LOOP " +
					"    EXECUTE format('ALTER TABLE auth_service.branches DROP CONSTRAINT IF EXISTS %I', c.conname); " +
					"  END LOOP; " +
					"  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'auth_service.branches'::regclass AND conname = 'uk_branches_tenant_branch_name') THEN " +
					"    ALTER TABLE auth_service.branches ADD CONSTRAINT uk_branches_tenant_branch_name UNIQUE (tenant_id, branch_name); " +
					"  END IF; " +
					"END $$;");
			}

			// Ensure FED_ADMIN role exists (tenant_id = 0 for cross-society access)
			jdbcTemplate.update(
				"INSERT INTO auth_service.roles (role_name, description, tenant_id) " +
				"SELECT 'FED_ADMIN', 'Federation Administrator with cross-society access', 0 " +
				"WHERE NOT EXISTS (SELECT 1 FROM auth_service.roles WHERE role_name = 'FED_ADMIN')");

			List<Organization> orgs = organizationRepository.findByOrganizationIdGreaterThan(1);
			for (Organization o : orgs) {
				Integer tenantId = o.getOrganizationId();
				
				// Sync loan types
				jdbcTemplate.update(
					"INSERT INTO loan_service.loan_types (loan_type_id, name, description, interest_rate, max_amount, max_term_months, is_active, eligibility_criteria, created_at, updated_at, tenant_id) " +
					"SELECT gen_random_uuid(), name, description, interest_rate, max_amount, max_term_months, is_active, eligibility_criteria, now(), now(), ? " +
					"FROM loan_service.loan_types lt WHERE tenant_id = 1 AND NOT EXISTS (SELECT 1 FROM loan_service.loan_types lt2 WHERE lt2.tenant_id = ? AND lt2.name = lt.name)",
					tenantId, tenantId);

				// Sync pawning settings
				jdbcTemplate.update(
					"INSERT INTO pawning_service.pawning_settings (setting_key, setting_value, description, tenant_id) " +
					"SELECT setting_key, setting_value, description, ? " +
					"FROM pawning_service.pawning_settings ps WHERE tenant_id = 1 AND NOT EXISTS (SELECT 1 FROM pawning_service.pawning_settings ps2 WHERE ps2.tenant_id = ? AND ps2.setting_key = ps.setting_key)",
					tenantId, tenantId);
			}
			System.out.println("✅ Synced default loan types and pawning settings for all tenants.");
		};
	}

	private boolean tableExists(JdbcTemplate jdbcTemplate, String schema, String table) {
		Integer count = jdbcTemplate.queryForObject(
			"SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = ? AND table_name = ?",
			Integer.class, schema, table);
		return count != null && count > 0;
	}

	private boolean columnExists(JdbcTemplate jdbcTemplate, String schema, String table, String column) {
		Integer count = jdbcTemplate.queryForObject(
			"SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = ? AND table_name = ? AND column_name = ?",
			Integer.class, schema, table, column);
		return count != null && count > 0;
	}

	private boolean needsBranchConstraintMigration(JdbcTemplate jdbcTemplate) {
		Integer compositeExists = jdbcTemplate.queryForObject(
			"SELECT COUNT(*) FROM pg_constraint WHERE conrelid = 'auth_service.branches'::regclass AND conname = 'uk_branches_tenant_branch_name'",
			Integer.class);
		Integer legacySingleExists = jdbcTemplate.queryForObject(
			"SELECT COUNT(*) FROM pg_constraint " +
			"WHERE conrelid = 'auth_service.branches'::regclass AND contype = 'u' AND array_length(conkey, 1) = 1 " +
			"AND conkey[1] = (SELECT attnum FROM pg_attribute WHERE attrelid = 'auth_service.branches'::regclass AND attname = 'branch_name' AND NOT attisdropped)",
			Integer.class);
		return (compositeExists == null || compositeExists == 0) || (legacySingleExists != null && legacySingleExists > 0);
	}
}


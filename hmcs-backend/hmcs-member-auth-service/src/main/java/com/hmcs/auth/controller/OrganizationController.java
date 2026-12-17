package com.hmcs.auth.controller;

import com.hmcs.auth.entity.Organization;
import com.hmcs.auth.repository.OrganizationRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@RestController
@RequestMapping("/api/v1/auth/organizations")
public class OrganizationController {

    private final OrganizationRepository organizationRepository;
    private final org.springframework.jdbc.core.JdbcTemplate jdbcTemplate;

    public OrganizationController(OrganizationRepository organizationRepository, org.springframework.jdbc.core.JdbcTemplate jdbcTemplate) {
        this.organizationRepository = organizationRepository;
        this.jdbcTemplate = jdbcTemplate;
    }

    @GetMapping
    public ResponseEntity<List<Organization>> getAllOrganizations(@RequestParam(value = "federationId", required = false) Integer federationId) {
        Integer scopedFedId = FederationController.resolveCallerFederationScope(jdbcTemplate);
        Integer effectiveFederationId = scopedFedId != null ? scopedFedId : federationId;
        if (effectiveFederationId != null) {
            return ResponseEntity.ok(organizationRepository.findByFederationIdAndOrganizationIdGreaterThan(effectiveFederationId, 0));
        }
        return ResponseEntity.ok(organizationRepository.findByOrganizationIdGreaterThan(0));
    }

    @PostMapping
    public ResponseEntity<?> createOrganization(@RequestBody java.util.Map<String, String> request) {
        var auth = org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication();
        boolean isAuthorized = auth != null && auth.getAuthorities().stream()
            .anyMatch(a -> "ROLE_PLATFORM_ADMIN".equals(a.getAuthority()) || "ROLE_FED_ADMIN".equals(a.getAuthority()));
        if (!isAuthorized) {
            return ResponseEntity.status(403).body("Only PLATFORM_ADMIN or FED_ADMIN can create organizations");
        }

        String name = request.get("name");
        String subdomain = request.get("subdomain");
        String branchName = request.get("branchName");
        String adminUsername = request.get("adminUsername");
        String adminPassword = request.get("adminPassword");
        String federationIdRaw = request.get("federationId");

        if (name == null || name.trim().isEmpty()) {
            return ResponseEntity.badRequest().body("Organization name is required");
        }

        if (adminUsername == null || adminUsername.trim().isEmpty()) {
            return ResponseEntity.badRequest().body("Admin username is required");
        }

        if (adminPassword == null || !adminPassword.matches("^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[@$#&*])[A-Za-z\\d@$#&*]{8,}$")) {
            return ResponseEntity.badRequest().body("Password must be at least 8 characters long, contain uppercase, lowercase, number, and special character (@$#&*)");
        }

        Integer existingUserCount = jdbcTemplate.queryForObject(
            "SELECT COUNT(*) FROM auth_service.users WHERE username = ?",
            Integer.class, adminUsername.trim());
        if (existingUserCount != null && existingUserCount > 0) {
            return ResponseEntity.badRequest().body("Admin username already exists");
        }

        String rawBase = (subdomain != null && !subdomain.trim().isEmpty()) ? subdomain : name;
        String baseSlug = rawBase.toLowerCase().trim()
            .replaceAll("[^a-z0-9]+", "-")
            .replaceAll("^-+|-+$", "");
        if (baseSlug.isEmpty()) {
            baseSlug = "society";
        }
        if (baseSlug.length() > 85) {
            baseSlug = baseSlug.substring(0, 85);
        }

        String resolvedSubdomain = baseSlug;
        int suffix = 2;
        while (organizationRepository.findBySubdomain(resolvedSubdomain).isPresent()) {
            resolvedSubdomain = baseSlug + "-" + suffix;
            suffix++;
        }

        Integer scopedFedId = FederationController.resolveCallerFederationScope(jdbcTemplate);
        Integer federationId = null;
        if (scopedFedId != null) {
            federationId = scopedFedId;
        } else if (federationIdRaw != null && !federationIdRaw.trim().isEmpty()) {
            try {
                federationId = Integer.parseInt(federationIdRaw.trim());
            } catch (NumberFormatException e) {
                return ResponseEntity.badRequest().body("Invalid federationId");
            }
        } else {
            List<Integer> mainIds = jdbcTemplate.queryForList(
                "SELECT federation_id FROM auth_service.federations WHERE code = 'main' LIMIT 1",
                Integer.class);
            if (!mainIds.isEmpty()) {
                federationId = mainIds.get(0);
            } else {
                List<Integer> fallbackIds = jdbcTemplate.queryForList(
                    "SELECT federation_id FROM auth_service.federations ORDER BY federation_id ASC LIMIT 1",
                    Integer.class);
                federationId = fallbackIds.isEmpty() ? null : fallbackIds.get(0);
            }
        }

        // Save Organization
        Organization org = new Organization();
        org.setName(name.trim());
        org.setSubdomain(resolvedSubdomain);
        org.setStatus("ACTIVE");
        org.setFederationId(federationId);
        org.setCreatedAt(LocalDateTime.now());
        Organization saved = organizationRepository.save(org);
        
        Integer tenantId = saved.getOrganizationId();

        // Insert Default Branch using native query to bypass TenantId restrictions
        jdbcTemplate.update("INSERT INTO auth_service.branches (tenant_id, branch_name, location) VALUES (?, ?, ?)", 
                            tenantId, branchName != null ? branchName : "Main Branch", "Head Office");
                            
        // Get the generated branch_id
        Integer branchId = jdbcTemplate.queryForObject("SELECT branch_id FROM auth_service.branches WHERE tenant_id = ? ORDER BY branch_id DESC LIMIT 1", Integer.class, tenantId);

        // Insert Admin User using native query
        jdbcTemplate.update("INSERT INTO auth_service.users (tenant_id, username, password_hash, role_id, branch_id, full_name, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                            tenantId, adminUsername, adminPassword, 1, branchId, "System Administrator", "ACTIVE", LocalDateTime.now());

        // ── Seed default product types from Hikkaduwa template (tenant_id = 1) ──────────

        // 1. Savings account types
        jdbcTemplate.update(
            "INSERT INTO account_service.savings_account_type (code, name_en, name_si, is_child_account, interest_rate, tenant_id) " +
            "SELECT code, name_en, name_si, is_child_account, interest_rate, ? " +
            "FROM account_service.savings_account_type WHERE tenant_id = 1",
            tenantId);

        // 2. Fixed deposit types (code must be unique per tenant now)
        jdbcTemplate.update(
            "INSERT INTO account_service.fixed_deposit_types (id, code, name, term_months, interest_rate_maturity, interest_rate_monthly, is_active, is_senior_citizen, tenant_id) " +
            "SELECT gen_random_uuid(), code, name, term_months, interest_rate_maturity, interest_rate_monthly, is_active, is_senior_citizen, ? " +
            "FROM account_service.fixed_deposit_types WHERE tenant_id = 1",
            tenantId);

        // 3. Loan types
        jdbcTemplate.update(
            "INSERT INTO loan_service.loan_types (loan_type_id, name, description, interest_rate, max_amount, max_term_months, is_active, eligibility_criteria, created_at, updated_at, tenant_id) " +
            "SELECT gen_random_uuid(), name, description, interest_rate, max_amount, max_term_months, is_active, eligibility_criteria, now(), now(), ? " +
            "FROM loan_service.loan_types WHERE tenant_id = 1",
            tenantId);

        // 4. Pawning settings (composite unique key per tenant: setting_key + tenant_id)
        jdbcTemplate.update(
            "INSERT INTO pawning_service.pawning_settings (setting_key, setting_value, description, tenant_id) " +
            "VALUES (?, '24.00', 'Pawning annual interest rate (%)', ?), (?, '80000.00', 'Advance per gold sovereign (Rs.)', ?)",
            "INTEREST_RATE", tenantId,
            "ADVANCE_PER_SOVEREIGN", tenantId);

        return ResponseEntity.ok(saved);
    }

    @PutMapping("/{id}/status")
    @org.springframework.transaction.annotation.Transactional
    public ResponseEntity<?> updateStatus(@PathVariable Integer id, @RequestBody java.util.Map<String, String> body) {
        var auth = org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication();
        boolean isAuthorized = auth != null && auth.getAuthorities().stream()
            .anyMatch(a -> "ROLE_PLATFORM_ADMIN".equals(a.getAuthority()) || "ROLE_FED_ADMIN".equals(a.getAuthority()));
        if (!isAuthorized) {
            return ResponseEntity.status(403).body("Only PLATFORM_ADMIN or FED_ADMIN can update organization status");
        }

        String newStatus = body.get("status");
        if (newStatus == null) {
            return ResponseEntity.badRequest().body("Status is required");
        }
        String normalizedStatus = newStatus.trim().toUpperCase();
        if (!"ACTIVE".equals(normalizedStatus) && !"INACTIVE".equals(normalizedStatus)) {
            return ResponseEntity.badRequest().body("Status must be ACTIVE or INACTIVE");
        }

        Integer scopedFedId = FederationController.resolveCallerFederationScope(jdbcTemplate);
        return organizationRepository.findById(id).map(org -> {
            if (scopedFedId != null && !scopedFedId.equals(org.getFederationId())) {
                return ResponseEntity.status(403).body("You can only manage societies within your own federation");
            }
            org.setStatus(normalizedStatus);
            organizationRepository.save(org);
            if (!"ACTIVE".equals(normalizedStatus) && id > 0) {
                jdbcTemplate.update("UPDATE auth_service.users SET active_token = NULL WHERE tenant_id = ?", id);
            }
            return ResponseEntity.ok(org);
        }).orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    @org.springframework.transaction.annotation.Transactional
    public ResponseEntity<?> deleteOrganization(@PathVariable Integer id) {
        var auth = org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication();
        boolean isAuthorized = auth != null && auth.getAuthorities().stream()
            .anyMatch(a -> "ROLE_PLATFORM_ADMIN".equals(a.getAuthority()) || "ROLE_FED_ADMIN".equals(a.getAuthority()));
        if (!isAuthorized) {
            return ResponseEntity.status(403).body("Only PLATFORM_ADMIN or FED_ADMIN can delete organizations");
        }

        if (id == null || id <= 0 || id == 1) {
            return ResponseEntity.badRequest().body("System template organization cannot be deleted");
        }

        Optional<Organization> orgOpt = organizationRepository.findById(id);
        if (orgOpt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        Organization org = orgOpt.get();

        Integer scopedFedId = FederationController.resolveCallerFederationScope(jdbcTemplate);
        if (scopedFedId != null && !scopedFedId.equals(org.getFederationId())) {
            return ResponseEntity.status(403).body("You can only delete societies within your own federation");
        }

        List<String> financialTables = List.of(
            "member_service.members",
            "account_service.savings_accounts",
            "account_service.fixed_deposits",
            "account_service.transactions",
            "account_service.pending_approvals",
            "loan_service.loans",
            "pawning_service.pawn_tickets"
        );
        for (String table : financialTables) {
            if (countByTenant(table, id) > 0) {
                return ResponseEntity.status(409).body(
                    "Cannot delete society because it already has financial records. Please use Deactivate instead.");
            }
        }

        List<String> seededTables = List.of(
            "account_service.scheduler_logs",
            "account_service.savings_account_type",
            "account_service.fixed_deposit_types",
            "loan_service.loan_types",
            "pawning_service.pawning_settings",
            "auth_service.users",
            "auth_service.branches"
        );
        for (String table : seededTables) {
            jdbcTemplate.update("DELETE FROM " + table + " WHERE tenant_id = ?", id);
        }

        organizationRepository.delete(org);
        return ResponseEntity.ok(java.util.Map.of("message", "Society deleted successfully"));
    }

    private long countByTenant(String table, Integer tenantId) {
        try {
            Long count = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM " + table + " WHERE tenant_id = ?",
                Long.class, tenantId);
            return count != null ? count : 0L;
        } catch (Exception ignored) {
            return 0L;
        }
    }

    @PutMapping("/{id}/federation")
    public ResponseEntity<?> updateFederation(@PathVariable Integer id, @RequestBody java.util.Map<String, Integer> body) {
        Integer currentTenantId = com.hmcs.auth.multitenancy.TenantContext.getTenantId();
        if (currentTenantId != null && currentTenantId != 0) {
            return ResponseEntity.status(403).body("Only PLATFORM_ADMIN can reassign organization federation");
        }

        Integer federationId = body.get("federationId");
        if (federationId == null) {
            return ResponseEntity.badRequest().body("federationId is required");
        }

        Integer count = jdbcTemplate.queryForObject(
            "SELECT COUNT(*) FROM auth_service.federations WHERE federation_id = ?",
            Integer.class, federationId);
        if (count == null || count == 0) {
            return ResponseEntity.badRequest().body("Federation not found");
        }

        return organizationRepository.findById(id).map(org -> {
            org.setFederationId(federationId);
            organizationRepository.save(org);
            return ResponseEntity.ok(org);
        }).orElse(ResponseEntity.notFound().build());
    }

    @PostMapping("/{id}/committees")
    public ResponseEntity<?> createCommittee(@PathVariable Integer id, @RequestBody java.util.Map<String, String> body) {
        Integer currentTenantId = com.hmcs.auth.multitenancy.TenantContext.getTenantId();
        if (currentTenantId != null && currentTenantId != 0) {
            return ResponseEntity.status(403).body("Only PLATFORM_ADMIN can create committee via this endpoint");
        }

        String username = body.get("username");
        String password = body.get("password");
        String fullName = body.get("fullName");

        if (username == null || password == null || fullName == null) {
            return ResponseEntity.badRequest().body("username, password, and fullName are required");
        }

        if (!password.matches("^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[@$#&*])[A-Za-z\\d@$#&*]{8,}$")) {
            return ResponseEntity.badRequest().body("Password must be at least 8 characters long, contain uppercase, lowercase, number, and special character (@$#&*)");
        }

        Integer branchId;
        try {
            branchId = jdbcTemplate.queryForObject("SELECT branch_id FROM auth_service.branches WHERE tenant_id = ? ORDER BY branch_id ASC LIMIT 1", Integer.class, id);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body("No branch found for organization");
        }

        try {
            jdbcTemplate.update("INSERT INTO auth_service.users (tenant_id, username, password_hash, role_id, branch_id, full_name, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                                id, username, password, 5, branchId, fullName, "ACTIVE", LocalDateTime.now());
        } catch (Exception e) {
            return ResponseEntity.badRequest().body("Failed to create committee user: " + e.getMessage());
        }

        return ResponseEntity.ok(java.util.Map.of("message", "Committee created successfully"));
    }
}

package com.hmcs.auth.controller;

import com.hmcs.auth.entity.Federation;
import com.hmcs.auth.repository.FederationRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/v1/auth/federations")
public class FederationController {

    private final FederationRepository federationRepository;
    private final JdbcTemplate jdbcTemplate;

    public FederationController(FederationRepository federationRepository, JdbcTemplate jdbcTemplate) {
        this.federationRepository = federationRepository;
        this.jdbcTemplate = jdbcTemplate;
    }

    @GetMapping
    public ResponseEntity<List<Map<String, Object>>> getAllFederations() {
        Integer scopedFedId = resolveCallerFederationScope(jdbcTemplate);

        String sql =
            "SELECT f.federation_id, f.name, f.code, f.status, f.created_at, " +
            "COUNT(o.organization_id) AS organization_count " +
            "FROM auth_service.federations f " +
            "LEFT JOIN auth_service.organizations o ON o.federation_id = f.federation_id AND o.organization_id > 0 " +
            (scopedFedId != null ? "WHERE f.federation_id = ? " : "") +
            "GROUP BY f.federation_id, f.name, f.code, f.status, f.created_at " +
            "ORDER BY f.federation_id ASC";

        List<Map<String, Object>> rows = scopedFedId != null
            ? jdbcTemplate.queryForList(sql, scopedFedId)
            : jdbcTemplate.queryForList(sql);

        List<Map<String, Object>> result = rows.stream().map(row -> {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("federationId", row.get("federation_id"));
            item.put("name", row.get("name"));
            item.put("code", row.get("code"));
            item.put("status", row.get("status"));
            item.put("createdAt", row.get("created_at"));
            item.put("organizationCount", row.get("organization_count"));
            return item;
        }).collect(Collectors.toList());

        return ResponseEntity.ok(result);
    }

    public static Integer resolveCallerFederationScope(JdbcTemplate jdbcTemplate) {
        var auth = org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || auth.getName() == null) return null;
        boolean isFedAdmin = auth.getAuthorities().stream()
            .anyMatch(a -> "ROLE_FED_ADMIN".equals(a.getAuthority()));
        if (!isFedAdmin) return null;
        List<Integer> ids = jdbcTemplate.queryForList(
            "SELECT federation_id FROM auth_service.users WHERE username = ? LIMIT 1",
            Integer.class, auth.getName());
        return ids.isEmpty() ? null : ids.get(0);
    }

    public static Integer resolveCallerFederationScope(jakarta.persistence.EntityManager entityManager) {
        var auth = org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || auth.getName() == null) return null;
        boolean isFedAdmin = auth.getAuthorities().stream()
            .anyMatch(a -> "ROLE_FED_ADMIN".equals(a.getAuthority()));
        if (!isFedAdmin) return null;
        List<?> ids = entityManager.createNativeQuery(
            "SELECT federation_id FROM auth_service.users WHERE username = :uname LIMIT 1")
            .setParameter("uname", auth.getName())
            .getResultList();
        if (ids.isEmpty() || ids.get(0) == null) return null;
        return ((Number) ids.get(0)).intValue();
    }

    @PostMapping
    public ResponseEntity<?> createFederation(@RequestBody Map<String, String> request) {
        Integer currentTenantId = com.hmcs.auth.multitenancy.TenantContext.getTenantId();
        if (currentTenantId != null && currentTenantId != 0) {
            return ResponseEntity.status(403).body("Only PLATFORM_ADMIN can create federations");
        }

        String name = request.get("name");
        String code = request.get("code");

        if (name == null || name.trim().isEmpty()) {
            return ResponseEntity.badRequest().body("Federation name is required");
        }

        String normalizedCode = (code != null && !code.trim().isEmpty())
            ? code.trim().toLowerCase().replaceAll("[^a-z0-9_-]+", "-")
            : name.trim().toLowerCase().replaceAll("[^a-z0-9_-]+", "-").replaceAll("^-+|-+$", "");

        if (normalizedCode.isEmpty()) {
            return ResponseEntity.badRequest().body("Valid federation code is required");
        }

        Optional<Federation> existing = federationRepository.findByCode(normalizedCode);
        if (existing.isPresent()) {
            return ResponseEntity.badRequest().body("Federation code already exists");
        }

        Federation federation = new Federation();
        federation.setName(name.trim());
        federation.setCode(normalizedCode);
        federation.setStatus("ACTIVE");
        federation.setCreatedAt(LocalDateTime.now());

        Federation saved = federationRepository.save(federation);
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("federationId", saved.getFederationId());
        response.put("name", saved.getName());
        response.put("code", saved.getCode());
        response.put("status", saved.getStatus());
        response.put("createdAt", saved.getCreatedAt());
        response.put("organizationCount", 0);
        return ResponseEntity.ok(response);
    }

    @PutMapping("/{id}/status")
    @org.springframework.transaction.annotation.Transactional
    public ResponseEntity<?> updateStatus(@PathVariable Integer id, @RequestBody Map<String, String> body) {
        Integer currentTenantId = com.hmcs.auth.multitenancy.TenantContext.getTenantId();
        if (currentTenantId != null && currentTenantId != 0) {
            return ResponseEntity.status(403).body("Only PLATFORM_ADMIN can update federations");
        }

        String newStatus = body.get("status");
        if (newStatus == null || newStatus.trim().isEmpty()) {
            return ResponseEntity.badRequest().body("Status is required");
        }
        String normalizedStatus = newStatus.trim().toUpperCase();

        return federationRepository.findById(id).map(fed -> {
            fed.setStatus(normalizedStatus);
            Federation saved = federationRepository.save(fed);
            if (!"ACTIVE".equals(normalizedStatus)) {
                jdbcTemplate.update(
                    "UPDATE auth_service.users SET active_token = NULL " +
                    "WHERE federation_id = ? " +
                    "OR tenant_id IN (SELECT organization_id FROM auth_service.organizations WHERE federation_id = ? AND organization_id > 0)",
                    id, id);
            }
            return ResponseEntity.ok(saved);
        }).orElse(ResponseEntity.notFound().build());
    }
}

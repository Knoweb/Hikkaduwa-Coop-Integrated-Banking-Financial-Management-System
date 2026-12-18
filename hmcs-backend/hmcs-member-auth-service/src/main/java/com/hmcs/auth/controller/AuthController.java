package com.hmcs.auth.controller;

import com.hmcs.auth.dto.LoginRequest;
import com.hmcs.auth.dto.LoginResponse;
import com.hmcs.auth.entity.Branch;
import com.hmcs.auth.entity.Role;
import com.hmcs.auth.entity.User;
import com.hmcs.auth.repository.BranchRepository;
import com.hmcs.auth.repository.RoleRepository;
import com.hmcs.auth.repository.UserRepository;
import com.hmcs.auth.security.JwtUtil;
import com.hmcs.auth.entity.SystemAuditLog;
import com.hmcs.auth.repository.SystemAuditLogRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import jakarta.persistence.EntityManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.Cookie;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.access.prepost.PreAuthorize;

import java.security.SecureRandom;
import java.util.Optional;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {
    private static final Logger logger = LoggerFactory.getLogger(AuthController.class);
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();
    private static final int MAX_MFA_ATTEMPTS = 5;

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final BranchRepository branchRepository;
    private final JwtUtil jwtUtil;
    
    private static class OtpData {
        String code;
        java.time.LocalDateTime expiryTime;
        OtpData(String code, java.time.LocalDateTime expiryTime) {
            this.code = code;
            this.expiryTime = expiryTime;
        }
    }
    private static class MfaAttemptData {
        int attempts;
        java.time.LocalDateTime lockedUntil;
    }
    private static final java.util.Map<String, OtpData> otpStore = new java.util.concurrent.ConcurrentHashMap<>();
    private static final java.util.Map<String, MfaAttemptData> mfaAttempts = new java.util.concurrent.ConcurrentHashMap<>();

    @Value("${hmcs.allow-seed-endpoints:false}")
    private boolean allowSeedEndpoints;

    private final EntityManager entityManager;
    private final PasswordEncoder passwordEncoder;
    private final SystemAuditLogRepository systemAuditLogRepository;

    @Autowired(required = false)
    private org.springframework.mail.javamail.JavaMailSender mailSender;

    public AuthController(UserRepository userRepo, RoleRepository roleRepo, BranchRepository branchRepo, JwtUtil jwtUtil, EntityManager entityManager, PasswordEncoder passwordEncoder, SystemAuditLogRepository systemAuditLogRepository) {
        this.userRepository = userRepo;
        this.roleRepository = roleRepo;
        this.branchRepository = branchRepo;
        this.jwtUtil = jwtUtil;
        this.entityManager = entityManager;
        this.passwordEncoder = passwordEncoder;
        this.systemAuditLogRepository = systemAuditLogRepository;
    }

    @PostMapping("/login")
    @Transactional
    public ResponseEntity<?> login(@jakarta.validation.Valid @RequestBody LoginRequest request, HttpServletRequest httpRequest) {
        if (request.getUsername() == null || request.getUsername().isEmpty()) {
            return ResponseEntity.badRequest().body("Username is required");
        }

        try {
            // Find user globally across all tenants using native query
            java.util.List<Object[]> users = entityManager.createNativeQuery(
                "SELECT u.user_id, u.username, u.password_hash, u.tenant_id, r.role_name, b.branch_id, b.branch_name, o.name as organization_name, u.locked_until, u.failed_login_attempts, u.email, u.mfa_type, u.totp_secret, u.full_name, u.federation_id, f.name as federation_name, " +
                "COALESCE(f.status, org_f.status) as federation_status, o.status as organization_status, b.status as branch_status " +
                "FROM auth_service.users u " +
                "JOIN auth_service.roles r ON u.role_id = r.role_id " +
                "LEFT JOIN auth_service.branches b ON u.branch_id = b.branch_id " +
                "LEFT JOIN auth_service.organizations o ON u.tenant_id = o.organization_id " +
                "LEFT JOIN auth_service.federations f ON u.federation_id = f.federation_id " +
                "LEFT JOIN auth_service.federations org_f ON o.federation_id = org_f.federation_id " +
                "WHERE u.username = :username AND u.status = 'ACTIVE'"
            ).setParameter("username", request.getUsername()).getResultList();

            if (users.isEmpty()) {
                systemAuditLogRepository.save(SystemAuditLog.builder()
                        .eventType("LOGIN_FAILED")
                        .username(request.getUsername())
                        .tenantId(1L)
                        .description("Invalid credentials or inactive user")
                        .build());
                return ResponseEntity.status(401).body("Invalid credentials or inactive user");
            }

            Object[] userRow = users.get(0);
            String dbPassword = (String) userRow[2];
            java.time.LocalDateTime lockedUntil = null;
            if (userRow[8] != null) {
                if (userRow[8] instanceof java.sql.Timestamp) {
                    lockedUntil = ((java.sql.Timestamp) userRow[8]).toLocalDateTime();
                } else if (userRow[8] instanceof java.time.LocalDateTime) {
                    lockedUntil = (java.time.LocalDateTime) userRow[8];
                }
            }
            int failedAttempts = userRow[9] != null ? ((Number) userRow[9]).intValue() : 0;

            if (lockedUntil != null && lockedUntil.isAfter(java.time.LocalDateTime.now())) {
                long remainingSeconds = java.time.Duration.between(java.time.LocalDateTime.now(), lockedUntil).getSeconds();
                systemAuditLogRepository.save(SystemAuditLog.builder()
                        .eventType("LOGIN_FAILED")
                        .username(request.getUsername())
                        .tenantId(userRow[3] != null ? ((Number) userRow[3]).longValue() : 1L)
                        .branchId(userRow[5] != null ? ((Number) userRow[5]).longValue() : null)
                        .description("Account locked. Remaining seconds: " + remainingSeconds)
                        .build());
                return ResponseEntity.status(401).body(java.util.Map.of(
                    "message", "Account is temporarily locked. Please try again later.",
                    "lockoutRemainingSeconds", remainingSeconds
                ));
            }

            boolean passwordMatch = false;
            if (dbPassword.startsWith("$2a$") || dbPassword.startsWith("$2b$") || dbPassword.startsWith("$2y$")) {
                passwordMatch = passwordEncoder.matches(request.getPassword(), dbPassword);
            } else {
                passwordMatch = dbPassword.equals(request.getPassword());
                if (passwordMatch) {
                    String newHash = passwordEncoder.encode(request.getPassword());
                    entityManager.createNativeQuery("UPDATE auth_service.users SET password_hash = :hash WHERE username = :uname")
                                 .setParameter("hash", newHash)
                                 .setParameter("uname", request.getUsername())
                                 .executeUpdate();
                }
            }
            
            if (!passwordMatch) {
                failedAttempts++;
                String updateQuery = "UPDATE auth_service.users SET failed_login_attempts = :attempts";
                if (failedAttempts >= 5) {
                    updateQuery += ", locked_until = :lockTime";
                }
                updateQuery += " WHERE username = :uname";

                var query = entityManager.createNativeQuery(updateQuery)
                             .setParameter("attempts", failedAttempts)
                             .setParameter("uname", request.getUsername());
                if (failedAttempts >= 5) {
                    query.setParameter("lockTime", java.time.LocalDateTime.now().plusMinutes(5));
                }
                query.executeUpdate();


                systemAuditLogRepository.save(SystemAuditLog.builder()
                        .eventType("LOGIN_FAILED")
                        .username(request.getUsername())
                        .tenantId(userRow[3] != null ? ((Number) userRow[3]).longValue() : 1L)
                        .branchId(userRow[5] != null ? ((Number) userRow[5]).longValue() : null)
                        .description("Password mismatch (Attempt " + failedAttempts + ")")
                        .build());
                return ResponseEntity.status(401).body("Invalid credentials");
            }

            // Reset failed attempts on success
            if (failedAttempts > 0 || lockedUntil != null) {
                entityManager.createNativeQuery("UPDATE auth_service.users SET failed_login_attempts = 0, locked_until = NULL WHERE username = :uname")
                             .setParameter("uname", request.getUsername())
                             .executeUpdate();
            }


            String username = (String) userRow[1];
            Integer tenantId = userRow[3] != null ? ((Number) userRow[3]).intValue() : null;
            String roleName = (String) userRow[4];
            Integer branchId = userRow[5] != null ? ((Number) userRow[5]).intValue() : null;
            String branchName = userRow[6] != null ? (String) userRow[6] : "System-wide";
            String orgName = userRow[7] != null ? (String) userRow[7] : "HMCS Platform";
            
            String email = userRow.length > 10 && userRow[10] != null ? (String) userRow[10] : null;
            String mfaType = userRow.length > 11 && userRow[11] != null ? (String) userRow[11] : "NONE";
            String totpSecret = userRow.length > 12 && userRow[12] != null ? (String) userRow[12] : null;
            String fullName = userRow.length > 13 && userRow[13] != null ? (String) userRow[13] : null;
            Integer federationId = userRow.length > 14 && userRow[14] != null ? ((Number) userRow[14]).intValue() : null;
            String federationName = userRow.length > 15 && userRow[15] != null ? (String) userRow[15] : null;
            String federationStatus = userRow.length > 16 && userRow[16] != null ? (String) userRow[16] : null;
            String organizationStatus = userRow.length > 17 && userRow[17] != null ? (String) userRow[17] : null;
            String branchStatus = userRow.length > 18 && userRow[18] != null ? (String) userRow[18] : null;

            ResponseEntity<?> inactiveResponse = checkHierarchyActive(
                roleName, tenantId, branchId, federationStatus, organizationStatus, branchStatus, username
            );
            if (inactiveResponse != null) {
                return inactiveResponse;
            }

            if ("ENABLED".equals(mfaType) || "PENDING_SETUP".equals(mfaType) || "EMAIL".equals(mfaType) || "TOTP".equals(mfaType)) {
                // Issue a short-lived signed MFA challenge token bound to this password-verified user
                LoginResponse res = new LoginResponse();
                res.setRequireOtp(true);
                res.setTempToken(jwtUtil.generateMfaChallengeToken(username));
                res.setMfaType("CHOOSE_METHOD");
                return ResponseEntity.ok(res);
            }
            String token = jwtUtil.generateToken(username, roleName, branchId, tenantId);
            
            // Set active token
            entityManager.createNativeQuery("UPDATE auth_service.users SET active_token = :token WHERE username = :uname")
                         .setParameter("token", token)
                         .setParameter("uname", username)
                         .executeUpdate();

            systemAuditLogRepository.save(SystemAuditLog.builder()
                    .eventType("LOGIN_SUCCESS")
                    .username(username)
                    .tenantId(tenantId != null ? tenantId.longValue() : null)
                    .branchId(branchId != null ? branchId.longValue() : null)
                    .description("User logged in successfully")
                    .build());

            ResponseCookie cookie = buildAuthCookie(httpRequest, token, 24 * 60 * 60);

            LoginResponse res = new LoginResponse();
            res.setUserId(userRow[0] != null ? java.util.UUID.fromString(userRow[0].toString()) : null);
            res.setToken(token);
            res.setUsername(username);
            res.setFullName(fullName);
            res.setRole(roleName);
            res.setBranchId(branchId);
            res.setBranchName(branchName);
            res.setTenantId(tenantId);
            res.setOrganizationName(orgName);
            res.setFederationId(federationId);
            res.setFederationName(federationName);
            
            return ResponseEntity.ok()
                    .header(HttpHeaders.SET_COOKIE, cookie.toString())
                    .body(res);

        } catch (Exception e) {
            logger.error("Internal error during login: {}", e.getMessage());
            return ResponseEntity.status(500).body("Internal server error during login");
        }
    }
    @PostMapping("/setup-mfa")
    @Transactional
    public ResponseEntity<?> requestMfa(@RequestBody java.util.Map<String, String> request) {
        String username;
        try {
            username = jwtUtil.validateMfaChallengeToken(request.get("tempToken"));
        } catch (Exception e) {
            return ResponseEntity.status(401).body("Invalid or expired MFA challenge token");
        }
        String method = request.get("method"); // "TOTP" or "EMAIL"
        
        java.util.List<Object[]> users = entityManager.createNativeQuery(
            "SELECT u.user_id, u.email, u.mfa_type, u.totp_secret FROM auth_service.users u WHERE u.username = :uname AND u.status = 'ACTIVE'")
            .setParameter("uname", username)
            .getResultList();

        if (users.isEmpty()) {
            return ResponseEntity.status(401).body("Invalid token");
        }
        
        Object[] userRow = users.get(0);
        String email = userRow[1] != null ? (String) userRow[1] : null;
        String mfaType = userRow[2] != null ? (String) userRow[2] : "NONE";
        String totpSecret = userRow[3] != null ? (String) userRow[3] : null;

        if ("NONE".equals(mfaType)) {
            return ResponseEntity.badRequest().body("MFA is not enabled for this user.");
        }
        
        // Ensure mfaType is set to ENABLED (upgrade legacy TOTP/EMAIL strings)
        if (!"ENABLED".equals(mfaType)) {
            entityManager.createNativeQuery("UPDATE auth_service.users SET mfa_type = 'ENABLED' WHERE username = :uname")
                .setParameter("uname", username)
                .executeUpdate();
        }
        
        if ("TOTP".equals(method)) {
            if (totpSecret == null) {
                // Needs setup
                dev.samstevens.totp.secret.SecretGenerator secretGenerator = new dev.samstevens.totp.secret.DefaultSecretGenerator();
                String secret = secretGenerator.generate();
                
                entityManager.createNativeQuery("UPDATE auth_service.users SET totp_secret = :secret WHERE username = :uname")
                    .setParameter("secret", secret)
                    .setParameter("uname", username)
                    .executeUpdate();
                



                
                java.util.Map<String, String> res = new java.util.HashMap<>();
                res.put("totpSecret", secret);
                res.put("status", "SETUP_REQUIRED");
                return ResponseEntity.ok(res);
            } else {
                // Already setup, just prompt for code
                return ResponseEntity.ok(java.util.Collections.singletonMap("status", "READY"));
            }
            
        } else if ("EMAIL".equals(method)) {
            // Generate cryptographically random OTP and reset prior attempt counter
            String otp = String.format("%06d", SECURE_RANDOM.nextInt(1_000_000));
            otpStore.put(username, new OtpData(otp, java.time.LocalDateTime.now().plusMinutes(5)));
            mfaAttempts.remove(username);
            if (email == null || email.trim().isEmpty()) {
                return ResponseEntity.status(400).body(java.util.Collections.singletonMap("message", "No registered email address found for this account."));
            }

            if (mailSender != null) {
                try {
                    org.springframework.mail.SimpleMailMessage message = new org.springframework.mail.SimpleMailMessage();
                    message.setTo(email);
                    message.setSubject("Your HMCS Login OTP");
                    message.setText("Your One-Time Password for HMCS login is: " + otp + "\n\nThis OTP will expire in 5 minutes.");
                    mailSender.send(message);
                } catch (Exception e) {
                    System.err.println("Failed to send OTP email: " + e.getMessage());
                    return ResponseEntity.status(500).body(java.util.Collections.singletonMap("message", "Failed to send OTP to your email address."));
                }
            } else {



            }
            
            return ResponseEntity.ok(java.util.Collections.singletonMap("status", "EMAIL_SENT"));
        }
        
        return ResponseEntity.badRequest().body("Invalid MFA method requested.");
    }

    @PostMapping("/forgot-password")
    public ResponseEntity<?> forgotPassword(@RequestBody java.util.Map<String, String> payload) {
        String username = payload.get("username");
        if (username == null || username.isEmpty()) {
            return ResponseEntity.badRequest().body("Username is required");
        }
        
        // Simulate sending a reset link to the registered email
        Optional<User> userOpt = userRepository.findByUsername(username);
        if (userOpt.isPresent()) {
            User user = userOpt.get();
            String token = java.util.UUID.randomUUID().toString();
            // Send email...
            if (mailSender != null) {
                org.springframework.mail.SimpleMailMessage message = new org.springframework.mail.SimpleMailMessage();
                message.setTo(user.getEmail());
                message.setSubject("Password Reset - HMCS");
                message.setText("Click the link to reset your password: http://localhost:5173/reset-password?token=" + token);
                try {
                    mailSender.send(message);
                } catch (Exception e) {}
            }
        }
        // Generic message regardless of whether user exists
        return ResponseEntity.ok("If that account exists, a password reset link has been sent to the registered email.");
    }

    @PostMapping("/verify-otp")
    @Transactional
    public ResponseEntity<?> verifyOtp(@RequestBody com.hmcs.auth.dto.VerifyOtpRequest request, HttpServletRequest httpRequest) {
        String username;
        try {
            username = jwtUtil.validateMfaChallengeToken(request.getTempToken());
        } catch (Exception e) {
            return ResponseEntity.status(401).body("Invalid or expired MFA challenge token");
        }

        MfaAttemptData tracker = mfaAttempts.get(username);
        if (tracker != null && tracker.lockedUntil != null && tracker.lockedUntil.isAfter(java.time.LocalDateTime.now())) {
            return ResponseEntity.status(429).body("Too many failed OTP attempts. Please try again later.");
        }
        
        try {
            java.util.List<Object[]> users = entityManager.createNativeQuery(
                "SELECT u.user_id, u.username, u.password_hash, u.tenant_id, r.role_name, b.branch_id, b.branch_name, o.name as organization_name, u.email, u.mfa_type, u.totp_secret, u.full_name, u.federation_id, f.name as federation_name, " +
                "COALESCE(f.status, org_f.status) as federation_status, o.status as organization_status, b.status as branch_status " +
                "FROM auth_service.users u JOIN auth_service.roles r ON u.role_id = r.role_id LEFT JOIN auth_service.branches b ON u.branch_id = b.branch_id LEFT JOIN auth_service.organizations o ON u.tenant_id = o.organization_id LEFT JOIN auth_service.federations f ON u.federation_id = f.federation_id LEFT JOIN auth_service.federations org_f ON o.federation_id = org_f.federation_id WHERE u.username = :uname AND u.status = 'ACTIVE'")
                .setParameter("uname", username)
                .getResultList();
                
            if (users.isEmpty()) {
                return ResponseEntity.status(401).body("User not found after OTP");
            }
            
            Object[] userRow = users.get(0);
            Integer tenantId = userRow[3] != null ? ((Number) userRow[3]).intValue() : null;
            String roleName = (String) userRow[4];
            Integer branchId = userRow[5] != null ? ((Number) userRow[5]).intValue() : null;
            String federationStatus = userRow.length > 14 && userRow[14] != null ? (String) userRow[14] : null;
            String organizationStatus = userRow.length > 15 && userRow[15] != null ? (String) userRow[15] : null;
            String branchStatus = userRow.length > 16 && userRow[16] != null ? (String) userRow[16] : null;

            ResponseEntity<?> inactiveResponse = checkHierarchyActive(
                roleName, tenantId, branchId, federationStatus, organizationStatus, branchStatus, username
            );
            if (inactiveResponse != null) {
                return inactiveResponse;
            }

            String mfaType = userRow.length > 9 && userRow[9] != null ? (String) userRow[9] : "NONE";
            String totpSecret = userRow.length > 10 && userRow[10] != null ? (String) userRow[10] : null;

            boolean validOtp = false;
            
            if ("EMAIL".equals(mfaType) || "ENABLED".equals(mfaType)) {
                OtpData expectedOtp = otpStore.get(username);
                if (expectedOtp != null && expectedOtp.code.equals(request.getOtp())) {
                    if (expectedOtp.expiryTime.isAfter(java.time.LocalDateTime.now())) {
                        validOtp = true;
                        otpStore.remove(username);
                    } else {
                        otpStore.remove(username); // Expired
                    }
                }
            }
            
            if (!validOtp && ("TOTP".equals(mfaType) || "ENABLED".equals(mfaType))) {
                if (totpSecret != null) {
                    dev.samstevens.totp.code.CodeVerifier verifier = new dev.samstevens.totp.code.DefaultCodeVerifier(new dev.samstevens.totp.code.DefaultCodeGenerator(), new dev.samstevens.totp.time.SystemTimeProvider());
                    if (verifier.isValidCode(totpSecret, request.getOtp())) {
                        validOtp = true;
                    }
                }
            }

            if (!validOtp) {
                MfaAttemptData updatedTracker = mfaAttempts.compute(username, (k, existing) -> {
                    MfaAttemptData d = (existing == null || (existing.lockedUntil != null && existing.lockedUntil.isBefore(java.time.LocalDateTime.now())))
                            ? new MfaAttemptData() : existing;
                    d.attempts++;
                    if (d.attempts >= MAX_MFA_ATTEMPTS) {
                        d.lockedUntil = java.time.LocalDateTime.now().plusMinutes(5);
                        otpStore.remove(username);
                    }
                    return d;
                });
                if (updatedTracker.lockedUntil != null) {
                    return ResponseEntity.status(429).body("Too many invalid OTP attempts. Please log in again later.");
                }
                return ResponseEntity.status(401).body("Invalid or expired code");
            }
            mfaAttempts.remove(username);

            String branchName = userRow[6] != null ? (String) userRow[6] : "System-wide";
            String orgName = userRow[7] != null ? (String) userRow[7] : "HMCS Platform";
            String fullName = userRow.length > 11 && userRow[11] != null ? (String) userRow[11] : null;
            Integer federationId = userRow.length > 12 && userRow[12] != null ? ((Number) userRow[12]).intValue() : null;
            String federationName = userRow.length > 13 && userRow[13] != null ? (String) userRow[13] : null;

            String token = jwtUtil.generateToken(username, roleName, branchId, tenantId);
            
            entityManager.createNativeQuery("UPDATE auth_service.users SET active_token = :token WHERE username = :uname")
                         .setParameter("token", token)
                         .setParameter("uname", username)
                         .executeUpdate();

            LoginResponse res = new LoginResponse();
            res.setToken(token);
            res.setUserId(userRow[0] != null ? java.util.UUID.fromString(userRow[0].toString()) : null);
            res.setUsername(username);
            res.setFullName(fullName);
            res.setRole(roleName);
            res.setBranchId(branchId);
            res.setBranchName(branchName);
            res.setTenantId(tenantId);
            res.setOrganizationName(orgName);
            res.setFederationId(federationId);
            res.setFederationName(federationName);

            ResponseCookie cookie = buildAuthCookie(httpRequest, token, 24 * 60 * 60);

            return ResponseEntity.ok().header(org.springframework.http.HttpHeaders.SET_COOKIE, cookie.toString()).body(res);
        } catch(Exception e) {
            logger.error("Error verifying OTP: {}", e.getMessage());
            return ResponseEntity.status(500).body("Error verifying OTP");
        }
    }

    @PostMapping("/seed-admin")
    public ResponseEntity<?> seedAdmin() {
        if (!allowSeedEndpoints) {
            return ResponseEntity.status(404).body("Not found");
        }
        if(userRepository.findByUsername("Knoweb").isPresent()) {
            return ResponseEntity.ok("Admin user is already seeded!");
        }
        
        // Fetch seed data created by db_setup.sql
        Role role = roleRepository.findByRoleName("SYSTEM_ADMIN").orElseThrow();
        
        User admin = new User();
        admin.setUsername("Knoweb");
        admin.setPasswordHash(passwordEncoder.encode("admin123"));
        admin.setFullName("Platform Admin");
        admin.setBranch(null); 
        admin.setRole(role);
        
        userRepository.save(admin);
        return ResponseEntity.ok("Admin user created successfully! Username: Knoweb, Password: admin123");
    }

    @GetMapping("/validate")
    public ResponseEntity<?> validateToken() {
        // If it reaches here, JwtAuthenticationFilter has already verified the token is the active_token
        return ResponseEntity.ok().build();
    }

    @PostMapping("/seed-all")
    public ResponseEntity<?> seedAllTestUsers() {
        if (!allowSeedEndpoints) {
            return ResponseEntity.status(404).body("Not found");
        }
        Branch mainBranch = branchRepository.findByBranchName("Main Branch - Hikkaduwa").orElseThrow();
        Branch dodBranch  = branchRepository.findByBranchName("Dodanduwa Branch").orElseThrow();


        Role mgrRole     = roleRepository.findByRoleName("BRANCH_MANAGER").orElseThrow();
        Role tellerRole  = roleRepository.findByRoleName("TELLER").orElseThrow();
        Role valuerRole  = roleRepository.findByRoleName("VALUER").orElseThrow();
        Role fieldRole   = roleRepository.findByRoleName("FIELD_OFFICER").orElseThrow();
        Role soRole      = roleRepository.findByRoleName("SENIOR_OFFICER").orElseThrow();
        Role sysAdminRole = roleRepository.findByRoleName("SYSTEM_ADMIN").orElseGet(() -> { Role r = new Role(); r.setRoleName("SYSTEM_ADMIN"); r.setDescription("Super admin"); r.setTenantId(0); return roleRepository.save(r); });
        Role auditorRole = roleRepository.findByRoleName("AUDITOR").orElseGet(() -> { Role r = new Role(); r.setRoleName("AUDITOR"); r.setDescription("Internal Auditor"); r.setTenantId(1); return roleRepository.save(r); });

        createIfNotExists("Knoweb", "knowebsolutions@gmail.com", "Knoweb@099901", sysAdminRole, null);
        createIfNotExists("mgr_hkw",    "R.M. Silva",      "password", mgrRole,    mainBranch);
        createIfNotExists("mgr_dod",    "S.M. Fernando",   "password", mgrRole,    dodBranch);
        createIfNotExists("teller_hkw", "K.D. Jayasinghe", "password", tellerRole, mainBranch);
        createIfNotExists("senior_hkw", "L.M. Silva",      "password", soRole,     mainBranch);
        createIfNotExists("field_hkw",  "P.K. Saman",      "password", fieldRole,  mainBranch);
        createIfNotExists("valuer_hkw", "A.B. Bandara",    "password", valuerRole, mainBranch);

        return ResponseEntity.ok(java.util.Map.of(
            "message", "All test users seeded!",
            "logins", java.util.List.of(
                "SYSTEM_ADMIN   → admin      / password → /dashboard",

                "BRANCH_MANAGER → mgr_hkw    / password → /branch/dashboard  (Hikkaduwa)",
                "BRANCH_MANAGER → mgr_dod    / password → /branch/dashboard  (Dodanduwa)",
                "TELLER         → teller_hkw / password → /teller/dashboard",
                "SENIOR_OFFICER → senior_hkw / password → /cs/dashboard",
                "FIELD_OFFICER  → field_hkw  / password → /field/dashboard",
                "VALUER         → valuer_hkw / password → /valuer/dashboard"
            )
        ));
    }

    @PostMapping("/logout")
    @Transactional
    public ResponseEntity<?> logout(jakarta.servlet.http.HttpServletRequest request) {
        String token = null;
        if (request.getCookies() != null) {
            for (jakarta.servlet.http.Cookie c : request.getCookies()) {
                if ("jwt".equals(c.getName())) {
                    token = c.getValue();
                }
            }
        }
        
        if (token != null) {
            try {
                String username = jwtUtil.extractUsername(token);
                
                Integer extractedTenant = jwtUtil.extractTenantId(token);
                Integer extractedBranch = jwtUtil.extractBranchId(token);
                
                Long tenantId = extractedTenant != null ? extractedTenant.longValue() : null;
                Long branchId = extractedBranch != null ? extractedBranch.longValue() : null;

                entityManager.createNativeQuery("UPDATE auth_service.users SET active_token = NULL WHERE username = :uname")
                             .setParameter("uname", username)
                             .executeUpdate();
                
                systemAuditLogRepository.save(SystemAuditLog.builder()
                        .eventType("LOGOUT")
                        .username(username)
                        .tenantId(tenantId)
                        .branchId(branchId)
                        .description("User logged out explicitly")
                        .build());
            } catch (Exception e) {
                // Ignore invalid token
            }
        }

        ResponseCookie cookie = buildAuthCookie(request, "", 0);

        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, cookie.toString())
                .body(java.util.Map.of("message", "Logged out successfully"));
    }

    @GetMapping("/system-logs")
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'FED_ADMIN', 'ORGANIZATION_ADMIN', 'AUDITOR', 'SYSTEM_ADMIN')")
    public ResponseEntity<?> getSystemLogs(@RequestHeader(value = "X-Tenant-ID", required = false) String tenantIdHeader,
                                           @RequestParam(value = "federationId", required = false) Integer federationId) {
        var auth = org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication();
        boolean isPlatformAdmin = auth != null && auth.getAuthorities().stream()
            .anyMatch(a -> "ROLE_PLATFORM_ADMIN".equals(a.getAuthority()));
        Integer callerFedId = FederationController.resolveCallerFederationScope(entityManager);

        if (federationId != null && callerFedId == null && !isPlatformAdmin) {
            return ResponseEntity.status(403).body("Not authorized to query federation logs");
        }
        if (federationId != null && callerFedId != null && !callerFedId.equals(federationId)) {
            return ResponseEntity.status(403).body("Not authorized to access another federation's logs");
        }

        Integer effectiveFederationId = callerFedId != null ? callerFedId : (isPlatformAdmin ? federationId : null);
        if (effectiveFederationId != null) {
            @SuppressWarnings("unchecked")
            java.util.List<SystemAuditLog> fedLogs = entityManager.createNativeQuery(
                "SELECT l.* FROM audit_service.system_audit_logs l " +
                "WHERE l.tenant_id IN (SELECT o.organization_id FROM auth_service.organizations o WHERE o.federation_id = :fedId AND o.organization_id > 0) " +
                "OR ((l.tenant_id IS NULL OR l.tenant_id = 0) AND l.username IN (SELECT u.username FROM auth_service.users u WHERE u.federation_id = :fedId)) " +
                "ORDER BY l.timestamp DESC",
                SystemAuditLog.class)
                .setParameter("fedId", effectiveFederationId)
                .getResultList();
            return ResponseEntity.ok(fedLogs);
        }

        Integer tokenTenant = com.hmcs.auth.multitenancy.TenantContext.getTenantId();
        Long tenantId;
        if (isPlatformAdmin && tenantIdHeader != null && !tenantIdHeader.isBlank()) {
            try {
                tenantId = Long.parseLong(tenantIdHeader.trim());
            } catch (NumberFormatException e) {
                return ResponseEntity.badRequest().body("Invalid X-Tenant-ID");
            }
        } else {
            if (tokenTenant == null || tokenTenant <= 0) {
                return ResponseEntity.status(403).body("Tenant scope required");
            }
            tenantId = tokenTenant.longValue();
        }

        java.util.List<SystemAuditLog> logs;
        if (tenantId == 0L && isPlatformAdmin) {
            logs = systemAuditLogRepository.findAllByOrderByTimestampDesc();
        } else {
            logs = systemAuditLogRepository.findByTenantIdOrderByTimestampDesc(tenantId);
        }

        return ResponseEntity.ok(logs);
    }

    private ResponseCookie buildAuthCookie(HttpServletRequest request, String tokenValue, long maxAgeSeconds) {
        boolean isHttps = request != null && (request.isSecure()
                || "https".equalsIgnoreCase(request.getHeader("X-Forwarded-Proto")));
        return ResponseCookie.from("jwt", tokenValue)
                .httpOnly(true)
                .secure(isHttps)
                .sameSite("Lax")
                .path("/")
                .maxAge(maxAgeSeconds)
                .build();
    }

    private ResponseEntity<?> checkHierarchyActive(
            String roleName,
            Integer tenantId,
            Integer branchId,
            String federationStatus,
            String organizationStatus,
            String branchStatus,
            String username) {
        if ("PLATFORM_ADMIN".equalsIgnoreCase(roleName)) {
            return null;
        }
        String blockedReason = null;
        if (federationStatus != null && !"ACTIVE".equalsIgnoreCase(federationStatus)) {
            blockedReason = "Federation is currently inactive. Please contact the platform administrator.";
        } else if (tenantId != null && tenantId > 0 && organizationStatus != null && !"ACTIVE".equalsIgnoreCase(organizationStatus)) {
            blockedReason = "Organization is currently inactive. Please contact the administrator.";
        } else if (branchId != null && branchStatus != null && !"ACTIVE".equalsIgnoreCase(branchStatus)) {
            blockedReason = "Branch is currently inactive. Please contact your organization administrator.";
        }
        if (blockedReason == null) {
            return null;
        }
        entityManager.createNativeQuery("UPDATE auth_service.users SET active_token = NULL WHERE username = :uname")
                .setParameter("uname", username)
                .executeUpdate();
        systemAuditLogRepository.save(SystemAuditLog.builder()
                .eventType("LOGIN_BLOCKED_INACTIVE")
                .username(username)
                .tenantId(tenantId != null ? tenantId.longValue() : 0L)
                .branchId(branchId != null ? branchId.longValue() : null)
                .description(blockedReason)
                .build());
        return ResponseEntity.status(403).body(blockedReason);
    }

    private void createIfNotExists(String username, String fullName, String password, Role role, Branch branch) {
        if (userRepository.findByUsername(username).isEmpty()) {
            User u = new User();
            u.setUsername(username);
            u.setPasswordHash(passwordEncoder.encode(password));
            u.setFullName(fullName);
            u.setRole(role);
            u.setBranch(branch);
            userRepository.save(u);
        }
    }
}

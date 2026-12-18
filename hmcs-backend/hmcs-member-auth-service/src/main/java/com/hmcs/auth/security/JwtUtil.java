package com.hmcs.auth.security;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.SignatureAlgorithm;
import io.jsonwebtoken.security.Keys;
import org.springframework.stereotype.Component;
import java.util.Date;
import java.security.Key;

import org.springframework.beans.factory.annotation.Value;

@Component
public class JwtUtil {
    
    private final Key key;

    public JwtUtil(@Value("${jwt.secret}") String secret) {
        this.key = Keys.hmacShaKeyFor(secret.getBytes());
    }
    // branchId and tenantId are embedded in the token
    public String generateToken(String username, String role, Integer branchId, Integer tenantId) {
        return Jwts.builder()
                .setSubject(username)
                .claim("purpose", "ACCESS")
                .claim("role", role)
                .claim("branchId", branchId)
                .claim("tenantId", tenantId)
                .setIssuedAt(new Date())
                .setExpiration(new Date(System.currentTimeMillis() + 86400000))
                .signWith(key)
                .compact();
    }

    /** Short-lived, password-verified challenge token used strictly between /login and /setup-mfa or /verify-otp. */
    public String generateMfaChallengeToken(String username) {
        return Jwts.builder()
                .setSubject(username)
                .claim("purpose", "MFA_CHALLENGE")
                .setIssuedAt(new Date())
                .setExpiration(new Date(System.currentTimeMillis() + 10 * 60 * 1000))
                .signWith(key)
                .compact();
    }

    public String validateMfaChallengeToken(String token) {
        Claims claims = extractAllClaims(token);
        String purpose = claims.get("purpose", String.class);
        if (!"MFA_CHALLENGE".equals(purpose) || claims.getSubject() == null || claims.getSubject().isBlank()) {
            throw new IllegalArgumentException("Invalid MFA challenge token");
        }
        return claims.getSubject();
    }

    public boolean isMfaChallengeToken(String token) {
        return "MFA_CHALLENGE".equals(extractAllClaims(token).get("purpose", String.class));
    }

    public Claims extractAllClaims(String token) {
        return Jwts.parserBuilder().setSigningKey(key).build().parseClaimsJws(token).getBody();
    }

    public Integer extractBranchId(String token) {
        return extractAllClaims(token).get("branchId", Integer.class);
    }

    public String extractRole(String token) {
        return extractAllClaims(token).get("role", String.class);
    }
    public Integer extractTenantId(String token) {
        Object claim = extractAllClaims(token).get("tenantId");
        if (claim instanceof Number) {
            return ((Number) claim).intValue();
        }
        return null;
    }


    public String extractUsername(String token) {
        return extractAllClaims(token).getSubject();
    }
}

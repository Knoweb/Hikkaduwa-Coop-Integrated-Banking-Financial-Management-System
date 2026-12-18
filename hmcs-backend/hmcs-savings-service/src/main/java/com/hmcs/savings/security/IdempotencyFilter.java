package com.hmcs.savings.security;

import jakarta.annotation.PostConstruct;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ReadListener;
import jakarta.servlet.ServletException;
import jakarta.servlet.ServletInputStream;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.util.ContentCachingResponseWrapper;

import java.io.BufferedReader;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Enforces idempotency for mutating API requests when an {@code Idempotency-Key} header is provided.
 * Stores request hashes and serialized JSON/text responses in {@code account_service.idempotency_keys}.
 */
@Component
public class IdempotencyFilter extends OncePerRequestFilter {

    private static final Logger logger = LoggerFactory.getLogger(IdempotencyFilter.class);
    private static final String SCHEMA = "account_service";
    private static final Set<String> MUTATING_METHODS = Set.of("POST", "PUT", "PATCH", "DELETE");
    private static final int MAX_CACHED_RESPONSE_BYTES = 512 * 1024;

    private final JdbcTemplate jdbcTemplate;
    private volatile boolean tableReady = false;

    public IdempotencyFilter(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @PostConstruct
    public void init() {
        ensureTable();
    }

    private void ensureTable() {
        if (tableReady) {
            return;
        }
        synchronized (this) {
            if (tableReady) {
                return;
            }
            try {
                jdbcTemplate.execute(
                    "CREATE TABLE IF NOT EXISTS " + SCHEMA + ".idempotency_keys (" +
                    "scoped_key VARCHAR(64) PRIMARY KEY, " +
                    "request_hash VARCHAR(64) NOT NULL, " +
                    "status VARCHAR(20) NOT NULL, " +
                    "response_status INT, " +
                    "response_content_type VARCHAR(255), " +
                    "response_body TEXT, " +
                    "created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, " +
                    "expires_at TIMESTAMP NOT NULL)"
                );
                tableReady = true;
            } catch (Exception e) {
                logger.warn("Could not initialize idempotency table in {}: {}", SCHEMA, e.getMessage());
            }
        }
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String method = request.getMethod();
        if (method == null || !MUTATING_METHODS.contains(method.toUpperCase())) {
            return true;
        }
        String rawKey = request.getHeader("Idempotency-Key");
        if (rawKey == null || rawKey.isBlank()) {
            return true;
        }
        String contentType = request.getContentType();
        if (contentType != null && contentType.toLowerCase().startsWith("multipart/")) {
            return true;
        }
        String uri = request.getRequestURI();
        return uri != null && (uri.startsWith("/v3/api-docs") || uri.startsWith("/swagger-ui"));
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {

        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated() || "anonymousUser".equals(auth.getPrincipal())) {
            filterChain.doFilter(request, response);
            return;
        }

        ensureTable();
        if (!tableReady) {
            filterChain.doFilter(request, response);
            return;
        }

        String rawKey = request.getHeader("Idempotency-Key").trim();
        if (rawKey.length() > 255) {
            rawKey = rawKey.substring(0, 255);
        }

        CachedBodyHttpServletRequest wrappedRequest = new CachedBodyHttpServletRequest(request);
        String tenantHeader = request.getHeader("X-Tenant-ID");
        String scopeInput = (tenantHeader != null ? tenantHeader : "") + "|" + auth.getName() + "|"
                + request.getMethod().toUpperCase() + "|" + request.getRequestURI() + "|" + rawKey;
        String scopedKey = sha256Hex(scopeInput.getBytes(StandardCharsets.UTF_8));
        String requestHash = computeRequestHash(wrappedRequest);

        int inserted = tryAcquire(scopedKey, requestHash);
        if (inserted == 0) {
            List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT request_hash, status, response_status, response_content_type, response_body, created_at, expires_at " +
                "FROM " + SCHEMA + ".idempotency_keys WHERE scoped_key = ?",
                scopedKey
            );
            if (!rows.isEmpty()) {
                Map<String, Object> existing = rows.get(0);
                Timestamp expiresAt = (Timestamp) existing.get("expires_at");
                Timestamp createdAt = (Timestamp) existing.get("created_at");
                String status = String.valueOf(existing.get("status"));
                boolean expired = expiresAt != null && expiresAt.toInstant().isBefore(Instant.now());
                boolean staleInProgress = "IN_PROGRESS".equals(status) && createdAt != null
                        && createdAt.toInstant().plusSeconds(120).isBefore(Instant.now());

                if (expired || staleInProgress) {
                    jdbcTemplate.update("DELETE FROM " + SCHEMA + ".idempotency_keys WHERE scoped_key = ?", scopedKey);
                    inserted = tryAcquire(scopedKey, requestHash);
                } else {
                    String existingHash = String.valueOf(existing.get("request_hash"));
                    if (!existingHash.equals(requestHash)) {
                        writeJsonError(response, 422, "Idempotency-Key reused with a different request payload.");
                        return;
                    }
                    if ("IN_PROGRESS".equals(status)) {
                        writeJsonError(response, 409, "Request is already in progress. Please wait.");
                        return;
                    }
                    int cachedStatus = existing.get("response_status") instanceof Number n ? n.intValue() : 200;
                    String cachedContentType = existing.get("response_content_type") != null
                            ? String.valueOf(existing.get("response_content_type"))
                            : MediaType.APPLICATION_JSON_VALUE;
                    String cachedBody = existing.get("response_body") != null
                            ? String.valueOf(existing.get("response_body"))
                            : "";
                    response.setStatus(cachedStatus);
                    response.setContentType(cachedContentType);
                    response.setHeader("X-Idempotency-Replayed", "true");
                    response.getWriter().write(cachedBody);
                    return;
                }
            } else {
                inserted = tryAcquire(scopedKey, requestHash);
            }
        }

        if (inserted == 0) {
            writeJsonError(response, 409, "Request is already in progress. Please wait.");
            return;
        }

        ContentCachingResponseWrapper wrappedResponse = new ContentCachingResponseWrapper(response);
        try {
            filterChain.doFilter(wrappedRequest, wrappedResponse);
        } catch (Throwable ex) {
            safeDelete(scopedKey);
            throw ex;
        }

        int status = wrappedResponse.getStatus();
        byte[] responseBytes = wrappedResponse.getContentAsByteArray();
        String contentType = wrappedResponse.getContentType();
        wrappedResponse.copyBodyToResponse();

        if (status >= 500 || status == 401 || status == 403 || !isCacheableContent(contentType, responseBytes)) {
            safeDelete(scopedKey);
            return;
        }

        try {
            jdbcTemplate.update(
                "UPDATE " + SCHEMA + ".idempotency_keys " +
                "SET status = 'COMPLETED', response_status = ?, response_content_type = ?, response_body = ? " +
                "WHERE scoped_key = ?",
                status,
                contentType != null ? contentType : MediaType.APPLICATION_JSON_VALUE,
                new String(responseBytes, StandardCharsets.UTF_8),
                scopedKey
            );
        } catch (Exception e) {
            logger.warn("Failed to persist idempotency response for key {}: {}", scopedKey, e.getMessage());
            safeDelete(scopedKey);
        }
    }

    private int tryAcquire(String scopedKey, String requestHash) {
        return jdbcTemplate.update(
            "INSERT INTO " + SCHEMA + ".idempotency_keys (scoped_key, request_hash, status, created_at, expires_at) " +
            "VALUES (?, ?, 'IN_PROGRESS', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP + INTERVAL '24 hours') " +
            "ON CONFLICT (scoped_key) DO NOTHING",
            scopedKey, requestHash
        );
    }

    private void safeDelete(String scopedKey) {
        try {
            jdbcTemplate.update("DELETE FROM " + SCHEMA + ".idempotency_keys WHERE scoped_key = ?", scopedKey);
        } catch (Exception ignored) {
        }
    }

    private boolean isCacheableContent(String contentType, byte[] body) {
        if (body.length > MAX_CACHED_RESPONSE_BYTES) {
            return false;
        }
        if (contentType == null || contentType.isBlank()) {
            return true;
        }
        String lower = contentType.toLowerCase();
        return lower.contains("json") || lower.startsWith("text/");
    }

    private void writeJsonError(HttpServletResponse response, int status, String message) throws IOException {
        response.setStatus(status);
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.getWriter().write("{\"error\":\"" + message + "\"}");
    }

    private String computeRequestHash(CachedBodyHttpServletRequest req) {
        String prefix = (req.getMethod() + "\n" + req.getRequestURI() + "\n"
                + (req.getQueryString() != null ? req.getQueryString() : "") + "\n");
        byte[] prefixBytes = prefix.getBytes(StandardCharsets.UTF_8);
        byte[] body = req.getCachedBody();
        byte[] combined = new byte[prefixBytes.length + body.length];
        System.arraycopy(prefixBytes, 0, combined, 0, prefixBytes.length);
        System.arraycopy(body, 0, combined, prefixBytes.length, body.length);
        return sha256Hex(combined);
    }

    private String sha256Hex(byte[] input) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(input));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 algorithm unavailable", e);
        }
    }

    private static final class CachedBodyHttpServletRequest extends HttpServletRequestWrapper {
        private final byte[] cachedBody;

        private CachedBodyHttpServletRequest(HttpServletRequest request) throws IOException {
            super(request);
            this.cachedBody = request.getInputStream().readAllBytes();
        }

        private byte[] getCachedBody() {
            return cachedBody;
        }

        @Override
        public ServletInputStream getInputStream() {
            ByteArrayInputStream bais = new ByteArrayInputStream(cachedBody);
            return new ServletInputStream() {
                @Override
                public boolean isFinished() {
                    return bais.available() == 0;
                }

                @Override
                public boolean isReady() {
                    return true;
                }

                @Override
                public void setReadListener(ReadListener readListener) {
                }

                @Override
                public int read() {
                    return bais.read();
                }
            };
        }

        @Override
        public BufferedReader getReader() {
            return new BufferedReader(new InputStreamReader(getInputStream(), StandardCharsets.UTF_8));
        }
    }
}

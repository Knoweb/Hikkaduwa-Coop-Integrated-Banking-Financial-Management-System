package com.hmcs.auth.multitenancy;

import com.hmcs.auth.security.JwtUtil;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

@Component
public class TenantInterceptor implements HandlerInterceptor {

    private final JwtUtil jwtUtil;

    public TenantInterceptor(JwtUtil jwtUtil) {
        this.jwtUtil = jwtUtil;
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        String token = extractToken(request);
        if (token == null) {
            return true;
        }

        try {
            if (jwtUtil.isMfaChallengeToken(token)) {
                return true;
            }
            Integer tokenTenantId = jwtUtil.extractTenantId(token);
            String role = jwtUtil.extractRole(token);

            boolean canOverride = (tokenTenantId == null || tokenTenantId == 0)
                    && ("PLATFORM_ADMIN".equalsIgnoreCase(role) || "FED_ADMIN".equalsIgnoreCase(role));

            Integer resolvedTenant = tokenTenantId;
            if (canOverride) {
                String tenantHeader = request.getHeader("X-Tenant-ID");
                if (tenantHeader != null && !tenantHeader.isBlank()) {
                    try {
                        resolvedTenant = Integer.parseInt(tenantHeader.trim());
                    } catch (NumberFormatException ignored) {
                    }
                }
            }

            if (resolvedTenant == null) {
                response.setStatus(HttpServletResponse.SC_FORBIDDEN);
                return false;
            }
            TenantContext.setTenantId(resolvedTenant);
            return true;
        } catch (Exception e) {
            response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
            return false;
        }
    }

    private String extractToken(HttpServletRequest request) {
        if (request.getCookies() != null) {
            for (jakarta.servlet.http.Cookie cookie : request.getCookies()) {
                if ("jwt".equals(cookie.getName()) && cookie.getValue() != null && !cookie.getValue().isBlank()) {
                    return cookie.getValue();
                }
            }
        }
        String authHeader = request.getHeader("Authorization");
        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            return authHeader.substring(7);
        }
        return null;
    }

    @Override
    public void afterCompletion(HttpServletRequest request, HttpServletResponse response, Object handler, Exception ex) {
        TenantContext.clear();
    }
}

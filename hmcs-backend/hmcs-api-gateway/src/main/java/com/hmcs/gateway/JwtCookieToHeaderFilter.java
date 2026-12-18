package com.hmcs.gateway;

import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.http.HttpCookie;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;
import org.springframework.web.reactive.function.client.WebClient;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.util.HexFormat;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class JwtCookieToHeaderFilter implements GlobalFilter, Ordered {

    private static final long VALIDATION_CACHE_TTL_MS = 20_000L;
    private static final int MAX_CACHE_ENTRIES = 10_000;

    private final WebClient webClient;
    private final ConcurrentHashMap<String, Long> validatedTokenCache = new ConcurrentHashMap<>();

    public JwtCookieToHeaderFilter(WebClient.Builder webClientBuilder) {
        this.webClient = webClientBuilder.baseUrl("http://hmcs-member-auth-service:8081").build();
    }

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        ServerHttpRequest request = exchange.getRequest();
        String path = request.getURI().getPath();

        // Skip validation for auth bootstrap endpoints and OpenAPI/Swagger static assets
        boolean skipValidation = path.startsWith("/api/v1/auth/")
                || path.startsWith("/v3/api-docs")
                || path.startsWith("/swagger-ui")
                || path.startsWith("/webjars/");

        String token = null;
        boolean fromCookie = false;
        String authHeader = request.getHeaders().getFirst("Authorization");
        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            token = authHeader.substring(7);
        } else {
            HttpCookie jwtCookie = request.getCookies().getFirst("jwt");
            if (jwtCookie != null && jwtCookie.getValue() != null && !jwtCookie.getValue().isEmpty()) {
                token = jwtCookie.getValue();
                fromCookie = true;
            }
        }

        if (token != null) {
            String tokenHash = sha256Hex(token);
            if ("/api/v1/auth/logout".equals(path)) {
                validatedTokenCache.remove(tokenHash);
            }

            if (skipValidation) {
                return forwardWithOptionalHeader(exchange, chain, request, token, fromCookie);
            }

            long now = System.currentTimeMillis();
            Long cachedUntil = validatedTokenCache.get(tokenHash);
            if (cachedUntil != null && cachedUntil > now) {
                return forwardWithOptionalHeader(exchange, chain, request, token, fromCookie);
            }

            if (validatedTokenCache.size() > MAX_CACHE_ENTRIES) {
                validatedTokenCache.entrySet().removeIf(entry -> entry.getValue() <= now);
            }

            final String bearerToken = token;
            final boolean shouldSetHeader = fromCookie;
            return webClient.get()
                    .uri("/api/v1/auth/validate")
                    .header("Authorization", "Bearer " + bearerToken)
                    .retrieve()
                    .toBodilessEntity()
                    .timeout(Duration.ofSeconds(3))
                    .flatMap(response -> {
                        if (response.getStatusCode().is2xxSuccessful()) {
                            validatedTokenCache.put(tokenHash, System.currentTimeMillis() + VALIDATION_CACHE_TTL_MS);
                            return forwardWithOptionalHeader(exchange, chain, request, bearerToken, shouldSetHeader);
                        }
                        validatedTokenCache.remove(tokenHash);
                        return Mono.error(new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid or expired session"));
                    })
                    .onErrorResume(e -> {
                        validatedTokenCache.remove(tokenHash);
                        return Mono.error(new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Session validation failed"));
                    });
        }
        
        return chain.filter(exchange);
    }

    private Mono<Void> forwardWithOptionalHeader(
            ServerWebExchange exchange,
            GatewayFilterChain chain,
            ServerHttpRequest request,
            String token,
            boolean shouldSetHeader) {
        if (shouldSetHeader) {
            ServerHttpRequest mutatedRequest = request.mutate()
                    .header("Authorization", "Bearer " + token)
                    .build();
            return chain.filter(exchange.mutate().request(mutatedRequest).build());
        }
        return chain.filter(exchange);
    }

    private String sha256Hex(String input) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(input.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (Exception e) {
            return String.valueOf(input.hashCode());
        }
    }

    @Override
    public int getOrder() {
        return -1; // Run early in the chain
    }
}

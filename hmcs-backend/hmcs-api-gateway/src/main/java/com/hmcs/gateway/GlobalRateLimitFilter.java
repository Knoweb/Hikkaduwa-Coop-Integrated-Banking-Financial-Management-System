package com.hmcs.gateway;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.core.io.buffer.DataBuffer;
import org.springframework.http.HttpCookie;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Token Bucket rate limiter at the API Gateway.
 * Uses per-session buckets for authenticated traffic (preventing shared NAT/load-test false 429s)
 * and per-IP buckets for unauthenticated requests.
 */
@Component
public class GlobalRateLimitFilter implements GlobalFilter, Ordered {

    private static final int MAX_TRACKED_BUCKETS = 20_000;
    private static final long STALE_BUCKET_NANOS = 5L * 60 * 1_000_000_000L;

    private final long ipCapacity;
    private final double ipRefillPerNano;
    private final long userCapacity;
    private final double userRefillPerNano;
    private final ConcurrentHashMap<String, TokenBucket> buckets = new ConcurrentHashMap<>();

    public GlobalRateLimitFilter(
            @Value("${hmcs.gateway.rate-limit.capacity:200}") long ipCapacity,
            @Value("${hmcs.gateway.rate-limit.refill-per-second:25}") double ipRefillPerSecond,
            @Value("${hmcs.gateway.rate-limit.user-capacity:300}") long userCapacity,
            @Value("${hmcs.gateway.rate-limit.user-refill-per-second:50}") double userRefillPerSecond) {
        this.ipCapacity = Math.max(20, ipCapacity);
        this.ipRefillPerNano = Math.max(1.0, ipRefillPerSecond) / 1_000_000_000.0;
        this.userCapacity = Math.max(50, userCapacity);
        this.userRefillPerNano = Math.max(5.0, userRefillPerSecond) / 1_000_000_000.0;
    }

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        ServerHttpRequest request = exchange.getRequest();
        if (request.getMethod() == HttpMethod.OPTIONS) {
            return chain.filter(exchange);
        }

        String path = request.getURI().getPath();
        if (path != null && (path.startsWith("/swagger-ui") || path.startsWith("/v3/api-docs") || path.startsWith("/webjars/"))) {
            return chain.filter(exchange);
        }

        if (buckets.size() > MAX_TRACKED_BUCKETS) {
            long cutoff = System.nanoTime() - STALE_BUCKET_NANOS;
            buckets.entrySet().removeIf(entry -> entry.getValue().lastAccessNanos < cutoff);
        }

        String sessionToken = extractSessionToken(request);
        boolean isAuthenticated = sessionToken != null;
        String bucketKey = isAuthenticated
                ? "tok:" + shortHash(sessionToken)
                : "ip:" + resolveClientIp(request);
        long cap = isAuthenticated ? userCapacity : ipCapacity;
        double refill = isAuthenticated ? userRefillPerNano : ipRefillPerNano;

        TokenBucket bucket = buckets.computeIfAbsent(bucketKey, k -> new TokenBucket(cap));
        long remaining = bucket.tryConsume(cap, refill);

        if (remaining < 0) {
            exchange.getResponse().setStatusCode(HttpStatus.TOO_MANY_REQUESTS);
            exchange.getResponse().getHeaders().setContentType(MediaType.APPLICATION_JSON);
            exchange.getResponse().getHeaders().set("Retry-After", "1");
            exchange.getResponse().getHeaders().set("X-RateLimit-Remaining", "0");
            byte[] body = "{\"error\":\"Too many requests. Please slow down and try again shortly.\"}"
                    .getBytes(StandardCharsets.UTF_8);
            DataBuffer buffer = exchange.getResponse().bufferFactory().wrap(body);
            return exchange.getResponse().writeWith(Mono.just(buffer));
        }

        exchange.getResponse().getHeaders().set("X-RateLimit-Remaining", String.valueOf(remaining));
        return chain.filter(exchange);
    }

    private String resolveClientIp(ServerHttpRequest request) {
        String realIp = request.getHeaders().getFirst("X-Real-IP");
        if (realIp != null && !realIp.isBlank()) {
            return realIp.trim();
        }
        String xff = request.getHeaders().getFirst("X-Forwarded-For");
        if (xff != null && !xff.isBlank()) {
            int lastComma = xff.lastIndexOf(',');
            return (lastComma >= 0 ? xff.substring(lastComma + 1) : xff).trim();
        }
        InetSocketAddress remote = request.getRemoteAddress();
        if (remote != null && remote.getAddress() != null) {
            return remote.getAddress().getHostAddress();
        }
        return "unknown";
    }

    private String extractSessionToken(ServerHttpRequest request) {
        String auth = request.getHeaders().getFirst("Authorization");
        if (auth != null && auth.startsWith("Bearer ") && auth.length() > 16) {
            return auth.substring(7);
        }
        HttpCookie jwtCookie = request.getCookies().getFirst("jwt");
        if (jwtCookie != null && jwtCookie.getValue() != null && jwtCookie.getValue().length() > 10) {
            return jwtCookie.getValue();
        }
        return null;
    }

    private String shortHash(String input) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(input.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest, 0, 16);
        } catch (Exception e) {
            return String.valueOf(input.hashCode());
        }
    }

    @Override
    public int getOrder() {
        return Ordered.HIGHEST_PRECEDENCE + 1;
    }

    private static final class TokenBucket {
        private double tokens;
        private long lastRefillNanos;
        private volatile long lastAccessNanos;

        private TokenBucket(long initialCapacity) {
            this.tokens = initialCapacity;
            long now = System.nanoTime();
            this.lastRefillNanos = now;
            this.lastAccessNanos = now;
        }

        private synchronized long tryConsume(long capacity, double refillPerNano) {
            long now = System.nanoTime();
            this.lastAccessNanos = now;
            long elapsed = Math.max(0L, now - lastRefillNanos);
            if (elapsed > 0) {
                tokens = Math.min(capacity, tokens + (elapsed * refillPerNano));
                lastRefillNanos = now;
            }
            if (tokens >= 1.0) {
                tokens -= 1.0;
                return (long) Math.floor(tokens);
            }
            return -1L;
        }
    }
}

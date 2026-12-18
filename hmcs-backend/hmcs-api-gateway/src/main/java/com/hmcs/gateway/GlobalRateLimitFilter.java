package com.hmcs.gateway;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.core.io.buffer.DataBuffer;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Per-client-IP Token Bucket rate limiter at the API Gateway to protect downstream
 * banking microservices from traffic spikes, brute-force attacks, and runaway client loops.
 */
@Component
public class GlobalRateLimitFilter implements GlobalFilter, Ordered {

    private static final int MAX_TRACKED_IPS = 10_000;
    private static final long STALE_BUCKET_NANOS = 5L * 60 * 1_000_000_000L;

    private final long capacity;
    private final double refillPerNano;
    private final ConcurrentHashMap<String, TokenBucket> buckets = new ConcurrentHashMap<>();

    public GlobalRateLimitFilter(
            @Value("${hmcs.gateway.rate-limit.capacity:150}") long capacity,
            @Value("${hmcs.gateway.rate-limit.refill-per-second:10}") double refillPerSecond) {
        this.capacity = Math.max(10, capacity);
        this.refillPerNano = Math.max(1.0, refillPerSecond) / 1_000_000_000.0;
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

        if (buckets.size() > MAX_TRACKED_IPS) {
            long cutoff = System.nanoTime() - STALE_BUCKET_NANOS;
            buckets.entrySet().removeIf(entry -> entry.getValue().lastAccessNanos < cutoff);
        }

        String clientIp = resolveClientIp(request);
        TokenBucket bucket = buckets.computeIfAbsent(clientIp, k -> new TokenBucket(capacity));
        long remaining = bucket.tryConsume(capacity, refillPerNano);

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

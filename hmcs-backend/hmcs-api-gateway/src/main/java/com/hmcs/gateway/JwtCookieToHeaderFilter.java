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

@Component
public class JwtCookieToHeaderFilter implements GlobalFilter, Ordered {

    private final WebClient webClient;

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
            if (skipValidation) {
                if (fromCookie) {
                    ServerHttpRequest mutatedRequest = request.mutate()
                            .header("Authorization", "Bearer " + token)
                            .build();
                    return chain.filter(exchange.mutate().request(mutatedRequest).build());
                }
                return chain.filter(exchange);
            }

            final String bearerToken = token;
            final boolean shouldSetHeader = fromCookie;
            return webClient.get()
                    .uri("/api/v1/auth/validate")
                    .header("Authorization", "Bearer " + bearerToken)
                    .retrieve()
                    .toBodilessEntity()
                    .flatMap(response -> {
                        if (response.getStatusCode().is2xxSuccessful()) {
                            if (shouldSetHeader) {
                                ServerHttpRequest mutatedRequest = request.mutate()
                                        .header("Authorization", "Bearer " + bearerToken)
                                        .build();
                                return chain.filter(exchange.mutate().request(mutatedRequest).build());
                            }
                            return chain.filter(exchange);
                        }
                        return Mono.error(new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid or expired session"));
                    })
                    .onErrorResume(e -> Mono.error(new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Session validation failed")));
        }
        
        return chain.filter(exchange);
    }

    @Override
    public int getOrder() {
        return -1; // Run early in the chain
    }
}

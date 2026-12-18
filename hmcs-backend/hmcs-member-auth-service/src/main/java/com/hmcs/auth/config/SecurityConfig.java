package com.hmcs.auth.config;

import com.hmcs.auth.security.JwtAuthenticationFilter;
import com.hmcs.auth.security.RateLimitingFilter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.http.HttpMethod;

@Configuration
@EnableMethodSecurity
public class SecurityConfig {

    private final JwtAuthenticationFilter jwtAuthFilter;
    private final RateLimitingFilter rateLimitingFilter;

    public SecurityConfig(JwtAuthenticationFilter jwtAuthFilter, RateLimitingFilter rateLimitingFilter) {
        this.jwtAuthFilter = jwtAuthFilter;
        this.rateLimitingFilter = rateLimitingFilter;
    }

    @Bean
    public org.springframework.security.crypto.password.PasswordEncoder passwordEncoder() {
        return new org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder();
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        org.springframework.security.web.csrf.CookieCsrfTokenRepository tokenRepository = org.springframework.security.web.csrf.CookieCsrfTokenRepository.withHttpOnlyFalse();
        tokenRepository.setCookiePath("/");
        
        org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler requestHandler = new org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler();
        requestHandler.setCsrfRequestAttributeName(null);

        http.csrf(csrf -> csrf.csrfTokenRepository(tokenRepository)
                              .csrfTokenRequestHandler(requestHandler)
                              .ignoringRequestMatchers("/api/v1/auth/login", "/api/v1/auth/setup-mfa", "/api/v1/auth/verify-otp"))
            .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(auth -> auth
                .requestMatchers("/v3/api-docs/**", "/swagger-ui/**", "/swagger-ui.html").permitAll()
                .requestMatchers("/api/v1/auth/login", "/api/v1/auth/setup-mfa", "/api/v1/auth/verify-otp").permitAll()
                // Allow branch staff to view users for assignment purposes
                .requestMatchers(HttpMethod.GET, "/api/v1/auth/users", "/api/v1/auth/users/").hasAnyAuthority("ROLE_ORGANIZATION_ADMIN", "ROLE_BRANCH_MANAGER", "ROLE_SENIOR_OFFICER", "ROLE_PLATFORM_ADMIN", "ROLE_FED_ADMIN", "ROLE_AUDITOR")
                
                // Strictly lock the user management APIs to ORGANIZATION_ADMIN, PLATFORM_ADMIN, and FED_ADMIN
                .requestMatchers("/api/v1/auth/users/**").hasAnyAuthority("ROLE_ORGANIZATION_ADMIN", "ROLE_PLATFORM_ADMIN", "ROLE_FED_ADMIN")
                .requestMatchers(HttpMethod.GET, "/api/v1/auth/branches", "/api/v1/auth/branches/**").authenticated()
                .requestMatchers("/api/v1/auth/branches", "/api/v1/auth/branches/**").hasAnyAuthority("ROLE_ORGANIZATION_ADMIN", "ROLE_PLATFORM_ADMIN", "ROLE_FED_ADMIN")
                .requestMatchers(HttpMethod.GET, "/api/v1/auth/federations", "/api/v1/auth/federations/**").authenticated()
                .requestMatchers("/api/v1/auth/federations", "/api/v1/auth/federations/**").hasAuthority("ROLE_PLATFORM_ADMIN")
                .anyRequest().authenticated()
            )
            .addFilterAfter(new org.springframework.web.filter.OncePerRequestFilter() {
                @Override
                protected void doFilterInternal(jakarta.servlet.http.HttpServletRequest request, jakarta.servlet.http.HttpServletResponse response, jakarta.servlet.FilterChain filterChain) throws jakarta.servlet.ServletException, java.io.IOException {
                    org.springframework.security.web.csrf.CsrfToken csrfToken = (org.springframework.security.web.csrf.CsrfToken) request.getAttribute(org.springframework.security.web.csrf.CsrfToken.class.getName());
                    if (csrfToken != null) {
                        csrfToken.getToken(); // forces the token to be rendered in the cookie
                    }
                    filterChain.doFilter(request, response);
                }
            }, org.springframework.security.web.csrf.CsrfFilter.class)
            .addFilterBefore(rateLimitingFilter, UsernamePasswordAuthenticationFilter.class)
            .addFilterBefore(jwtAuthFilter, UsernamePasswordAuthenticationFilter.class);
            
        return http.build();
    }
}

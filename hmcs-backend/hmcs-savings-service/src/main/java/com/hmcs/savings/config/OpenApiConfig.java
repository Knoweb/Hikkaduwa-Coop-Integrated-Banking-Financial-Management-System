package com.hmcs.savings.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import io.swagger.v3.oas.models.servers.Server;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI hmcsSavingsOpenAPI() {
        final String bearerScheme = "bearerAuth";
        final String tenantScheme = "tenantHeader";
        return new OpenAPI()
                .addServersItem(new Server().url("/").description("API Gateway"))
                .info(new Info()
                        .title("HMCS Savings & Fixed Deposits API")
                        .description("Savings accounts, deposits/withdrawals, approvals, fixed deposits, and branch activities. Supports Idempotency-Key header on mutations.")
                        .version("v1"))
                .addSecurityItem(new SecurityRequirement().addList(bearerScheme).addList(tenantScheme))
                .components(new Components()
                        .addSecuritySchemes(bearerScheme, new SecurityScheme()
                                .name(bearerScheme)
                                .type(SecurityScheme.Type.HTTP)
                                .scheme("bearer")
                                .bearerFormat("JWT"))
                        .addSecuritySchemes(tenantScheme, new SecurityScheme()
                                .name("X-Tenant-ID")
                                .type(SecurityScheme.Type.APIKEY)
                                .in(SecurityScheme.In.HEADER)));
    }
}

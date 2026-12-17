package com.hmcs.auth.controller;

import jakarta.persistence.EntityManager;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.lang.management.ManagementFactory;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.net.UnknownHostException;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;

/**
 * Exposes live system health, database/JVM uptime, microservice reachability,
 * and latest recorded daily backup status for administrative dashboards.
 */
@RestController
@RequestMapping("/api/v1/auth")
public class SystemStatusController {

    private record ServiceEndpoint(String name, String host, int port) {}

    private static final List<ServiceEndpoint> CORE_SERVICES = List.of(
        new ServiceEndpoint("savings", "hmcs-savings-service", 8082),
        new ServiceEndpoint("loan", "hmcs-loan-service", 8084),
        new ServiceEndpoint("pawning", "hmcs-pawning-service", 8085),
        new ServiceEndpoint("reporting", "hmcs-reporting-service", 8087),
        new ServiceEndpoint("audit", "hmcs-audit-service", 8089)
    );

    private final EntityManager entityManager;

    public SystemStatusController(EntityManager entityManager) {
        this.entityManager = entityManager;
    }

    @GetMapping("/system-status")
    public ResponseEntity<Map<String, Object>> getSystemStatus() {
        long dbUptimeSeconds = 0L;
        boolean dbConnected = false;

        try {
            Object rawEpoch = entityManager
                .createNativeQuery("SELECT EXTRACT(EPOCH FROM (now() - pg_postmaster_start_time()))::bigint")
                .getSingleResult();
            if (rawEpoch instanceof Number num) {
                dbUptimeSeconds = Math.max(0L, num.longValue());
                dbConnected = true;
            }
        } catch (Exception ignored) {
            dbConnected = false;
        }

        long authUptimeSeconds = Math.max(0L, ManagementFactory.getRuntimeMXBean().getUptime() / 1000L);

        List<CompletableFuture<Map.Entry<String, Boolean>>> checks = CORE_SERVICES.stream()
            .map(svc -> CompletableFuture.supplyAsync(() -> Map.entry(svc.name(), isTcpReachable(svc.host(), svc.port()))))
            .toList();

        Map<String, Boolean> services = new LinkedHashMap<>();
        services.put("auth", true);
        int servicesUp = 1;
        for (CompletableFuture<Map.Entry<String, Boolean>> future : checks) {
            Map.Entry<String, Boolean> result = future.join();
            services.put(result.getKey(), result.getValue());
            if (Boolean.TRUE.equals(result.getValue())) {
                servicesUp++;
            }
        }

        Map<String, Object> dailyBackup = fetchLatestBackupLog();

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("dbConnected", dbConnected);
        response.put("dbUptimeSeconds", dbUptimeSeconds);
        response.put("authUptimeSeconds", authUptimeSeconds);
        response.put("servicesUp", servicesUp);
        response.put("servicesTotal", CORE_SERVICES.size() + 1);
        response.put("services", services);
        response.put("dailyBackup", dailyBackup);
        response.put("checkedAt", Instant.now().toString());
        return ResponseEntity.ok(response);
    }

    private Map<String, Object> fetchLatestBackupLog() {
        try {
            @SuppressWarnings("unchecked")
            List<Object[]> rows = entityManager.createNativeQuery(
                "SELECT status, execution_time, details " +
                "FROM account_service.scheduler_logs " +
                "WHERE task_name = 'DAILY_BACKUP' " +
                "ORDER BY execution_time DESC LIMIT 1"
            ).getResultList();

            if (rows.isEmpty()) {
                return null;
            }

            Object[] row = rows.get(0);
            Map<String, Object> backup = new LinkedHashMap<>();
            backup.put("status", row[0] != null ? row[0].toString() : "UNKNOWN");
            backup.put("executionTime", row[1] != null ? formatTimestamp(row[1]) : null);
            backup.put("details", row[2] != null ? row[2].toString() : null);
            return backup;
        } catch (Exception ignored) {
            return null;
        }
    }

    private static String formatTimestamp(Object ts) {
        if (ts instanceof java.sql.Timestamp sqlTs) {
            return sqlTs.toLocalDateTime().toString();
        }
        return ts.toString().replace(' ', 'T');
    }

    private static boolean isTcpReachable(String host, int port) {
        if (tryConnect(host, port, 300)) {
            return true;
        }
        // Fallback for non-Docker local development where services bind on localhost
        try {
            java.net.InetAddress.getByName(host);
            return false;
        } catch (UnknownHostException e) {
            return tryConnect("127.0.0.1", port, 150);
        }
    }

    private static boolean tryConnect(String host, int port, int timeoutMs) {
        try (Socket socket = new Socket()) {
            socket.connect(new InetSocketAddress(host, port), timeoutMs);
            return true;
        } catch (Exception e) {
            return false;
        }
    }
}

package com.hmcs.auth.controller;

import com.hmcs.auth.dto.LoginRequest;
import com.hmcs.auth.repository.BranchRepository;
import com.hmcs.auth.repository.RoleRepository;
import com.hmcs.auth.repository.SystemAuditLogRepository;
import com.hmcs.auth.repository.UserRepository;
import com.hmcs.auth.security.JwtUtil;
import jakarta.persistence.EntityManager;
import jakarta.persistence.Query;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Collections;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
public class AuthControllerTest {

    @Mock
    private UserRepository userRepository;
    @Mock
    private RoleRepository roleRepository;
    @Mock
    private BranchRepository branchRepository;
    @Mock
    private JwtUtil jwtUtil;
    @Mock
    private EntityManager entityManager;
    @Mock
    private PasswordEncoder passwordEncoder;
    @Mock
    private SystemAuditLogRepository systemAuditLogRepository;
    
    @Mock
    private Query mockQuery;

    @InjectMocks
    private AuthController authController;

    private MockHttpServletRequest httpRequest;
    private LoginRequest loginRequest;

    @BeforeEach
    public void setup() {
        httpRequest = new MockHttpServletRequest();
        httpRequest.setRemoteAddr("192.168.1." + java.util.UUID.randomUUID().toString().substring(0,2));

        loginRequest = new LoginRequest();
        loginRequest.setUsername("testuser");
        loginRequest.setPassword("password");
    }

    @Test
    public void testLogin_UserNotFound_ReturnsUnauthorized() {
        // Arrange
        when(entityManager.createNativeQuery(anyString())).thenReturn(mockQuery);
        when(mockQuery.setParameter(anyString(), any())).thenReturn(mockQuery);
        when(mockQuery.getResultList()).thenReturn(Collections.emptyList());

        // Act
        ResponseEntity<?> response = authController.login(loginRequest, httpRequest);

        // Assert
        assertEquals(401, response.getStatusCode().value());
        assertEquals("Invalid credentials or inactive user", response.getBody());
        verify(systemAuditLogRepository, times(1)).save(any());
    }
    
    @Test
    public void testLogin_EmptyUsername_ReturnsBadRequest() {
        // Arrange
        loginRequest.setUsername("");

        // Act
        ResponseEntity<?> response = authController.login(loginRequest, httpRequest);

        // Assert
        assertEquals(400, response.getStatusCode().value());
        assertEquals("Username is required", response.getBody());
    }

    @Test
    public void testLogin_RateLimiter_ExceedsLimit() {
        // Arrange
        // Simulate hitting the rate limit (MAX_LOGIN_ATTEMPTS_PER_MINUTE is 15 in the controller)
        for (int i = 0; i < 15; i++) {
            when(entityManager.createNativeQuery(anyString())).thenReturn(mockQuery);
            when(mockQuery.setParameter(anyString(), any())).thenReturn(mockQuery);
            when(mockQuery.getResultList()).thenReturn(Collections.emptyList());
            authController.login(loginRequest, httpRequest);
        }

        // Act - The 16th attempt should be blocked
        ResponseEntity<?> response = authController.login(loginRequest, httpRequest);

        // Assert
        assertEquals(429, response.getStatusCode().value());
        verify(systemAuditLogRepository, atLeast(1)).save(argThat(log -> 
            "LOGIN_RATE_LIMIT_EXCEEDED".equals(log.getEventType())
        ));
    }

    @Test
    public void testLogin_InactiveFederation_ReturnsForbidden() {
        Object[] row = new Object[] {
            java.util.UUID.randomUUID(), "coop_admin", "$2a$10$hash", 0, "FED_ADMIN",
            null, null, null, null, 0, "coop@hmcs.lk", "NONE", null, "Coop Admin",
            2, "Main Cooperative Federation", "INACTIVE", null, null
        };
        when(entityManager.createNativeQuery(anyString())).thenReturn(mockQuery);
        when(mockQuery.setParameter(anyString(), any())).thenReturn(mockQuery);
        when(mockQuery.getResultList()).thenReturn(java.util.Collections.singletonList(row));
        when(passwordEncoder.matches("password", "$2a$10$hash")).thenReturn(true);

        ResponseEntity<?> response = authController.login(loginRequest, httpRequest);

        assertEquals(403, response.getStatusCode().value());
        assertEquals("Federation is currently inactive. Please contact the platform administrator.", response.getBody());
        verify(systemAuditLogRepository, times(1)).save(argThat(log ->
            "LOGIN_BLOCKED_INACTIVE".equals(log.getEventType())
        ));
    }

    @Test
    public void testLogin_InactiveOrganization_ReturnsForbidden() {
        Object[] row = new Object[] {
            java.util.UUID.randomUUID(), "admin_hikka", "$2a$10$hash", 11, "ORGANIZATION_ADMIN",
            15, "Main", "Hikkaduwa Society", null, 0, "hikka@hmcs.lk", "NONE", null, "Hikka Admin",
            null, null, "ACTIVE", "INACTIVE", "ACTIVE"
        };
        when(entityManager.createNativeQuery(anyString())).thenReturn(mockQuery);
        when(mockQuery.setParameter(anyString(), any())).thenReturn(mockQuery);
        when(mockQuery.getResultList()).thenReturn(java.util.Collections.singletonList(row));
        when(passwordEncoder.matches("password", "$2a$10$hash")).thenReturn(true);

        ResponseEntity<?> response = authController.login(loginRequest, httpRequest);

        assertEquals(403, response.getStatusCode().value());
        assertEquals("Organization is currently inactive. Please contact the administrator.", response.getBody());
    }
}

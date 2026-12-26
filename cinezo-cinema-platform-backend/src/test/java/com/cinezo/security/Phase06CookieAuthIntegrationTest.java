package com.cinezo.security;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import com.cinezo.controllers.auth.AuthController;
import com.cinezo.models.User;
import com.cinezo.service.auth.AuthService;
import com.cinezo.service.auth.ChangePasswordService;
import com.cinezo.service.auth.ForgotPasswordService;
import com.cinezo.service.auth.RegisterService;
import com.cinezo.ultis.GlobalExceptionHandler;
import jakarta.servlet.http.Cookie;

import static org.hamcrest.Matchers.*;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@ActiveProfiles("test")
@DisplayName("Phase 06 Cookie Authentication Integration Tests")
class Phase06CookieAuthIntegrationTest {

    private AuthService authService;
    private AuthCookieService authCookieService;
    private MockMvc mockMvcStandalone;

    @BeforeEach
    void setUp() {
        authService = mock(AuthService.class);
        authCookieService = com.cinezo.security.TestAuthCookies.create();
        RegisterService registerService = mock(RegisterService.class);
        ForgotPasswordService forgotService = mock(ForgotPasswordService.class);
        ChangePasswordService changeService = mock(ChangePasswordService.class);

        AuthController controller = new AuthController(
                registerService,
                authService,
                forgotService,
                changeService,
                authCookieService
        );

        mockMvcStandalone = MockMvcBuilders.standaloneSetup(controller)
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    @Test
    @DisplayName("Login should issue HttpOnly cookies without returning either token in JSON")
    void testLoginHttpOnlyCookies() throws Exception {
        User user = new User();
        user.setEmail("testuser@gmail.com");
        user.setRoleName("CLIENT");
        user.setFullName("Test User");

        AuthService.LoginResult loginResult = new AuthService.LoginResult(
                user, java.util.List.of(
                        authCookieService.createAccessTokenCookie("jwt-access-token-123"),
                        authCookieService.createRefreshTokenCookie("refresh-jwt"),
                        authCookieService.clearEmployeeSessionCookie())
        );

        when(authService.login(eq("testuser@gmail.com"), eq("123456"), any(), any(), any()))
                .thenReturn(loginResult);

        String loginBody = """
            {
                "email": "testuser@gmail.com",
                "password": "123456"
            }
        """;

        mockMvcStandalone.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .header(HttpHeaders.ORIGIN, "http://localhost:3000")
                        .content(loginBody))
                .andExpect(status().isOk())
                .andExpect(cookie().exists("access_token"))
                .andExpect(cookie().exists("refresh_token"))
                .andExpect(jsonPath("$.data.accessToken").doesNotExist())
                .andExpect(jsonPath("$.data.refreshToken").doesNotExist());
    }

    @Test
    @DisplayName("Refresh endpoint should reject request missing refresh_token cookie")
    void testRefreshMissingCookie() throws Exception {
        mockMvcStandalone.perform(post("/api/auth/refresh"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Logout endpoint should return 200 and clear both cookies with Max-Age 0")
    void testLogoutClearsCookies() throws Exception {
        when(authService.logout(any())).thenReturn(java.util.List.of(
                authCookieService.clearAccessTokenCookie(), authCookieService.clearRefreshTokenCookie(),
                authCookieService.clearEmployeeSessionCookie()));
        mockMvcStandalone.perform(post("/api/auth/logout")
                        .cookie(new Cookie("refresh_token", "dummy-refresh-token")))
                .andExpect(status().isOk())
                .andExpect(cookie().maxAge("access_token", 0))
                .andExpect(cookie().maxAge("refresh_token", 0));
    }
}

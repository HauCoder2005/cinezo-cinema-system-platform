package com.cinezo.security;

import java.time.Duration;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.ResponseCookie;

import static org.junit.jupiter.api.Assertions.*;

@DisplayName("Phase 06 AuthCookieService Unit Tests")
class AuthCookieServiceTest {

    @Test
    @DisplayName("Should create access_token cookie with HttpOnly, Path=/, and correct Max-Age")
    void testCreateAccessTokenCookie() {
        AuthCookieService cookieService = com.cinezo.security.TestAuthCookies.create();
        ResponseCookie cookie = cookieService.createAccessTokenCookie("jwt-test-token");

        assertNotNull(cookie);
        assertEquals("access_token", cookie.getName());
        assertEquals("jwt-test-token", cookie.getValue());
        assertTrue(cookie.isHttpOnly());
        assertEquals("/", cookie.getPath());
        assertEquals(Duration.ofMillis(900000).getSeconds(), cookie.getMaxAge().getSeconds());
    }

    @Test
    @DisplayName("Should create refresh_token cookie with HttpOnly, Path=/api/auth, and correct Max-Age")
    void testCreateRefreshTokenCookie() {
        AuthCookieService cookieService = com.cinezo.security.TestAuthCookies.create();
        ResponseCookie cookie = cookieService.createRefreshTokenCookie("raw-refresh-token");

        assertNotNull(cookie);
        assertEquals("refresh_token", cookie.getName());
        assertEquals("raw-refresh-token", cookie.getValue());
        assertTrue(cookie.isHttpOnly());
        assertEquals("/api/auth", cookie.getPath());
        assertEquals(Duration.ofMillis(604800000).getSeconds(), cookie.getMaxAge().getSeconds());
    }

    @Test
    @DisplayName("Should clear access_token cookie with Max-Age=0")
    void testClearAccessTokenCookie() {
        AuthCookieService cookieService = com.cinezo.security.TestAuthCookies.create();
        ResponseCookie cookie = cookieService.clearAccessTokenCookie();

        assertEquals("access_token", cookie.getName());
        assertEquals("", cookie.getValue());
        assertEquals(0, cookie.getMaxAge().getSeconds());
        assertEquals("/", cookie.getPath());
    }

    @Test
    @DisplayName("Should clear refresh_token cookie with Max-Age=0 and Path=/api/auth")
    void testClearRefreshTokenCookie() {
        AuthCookieService cookieService = com.cinezo.security.TestAuthCookies.create();
        ResponseCookie cookie = cookieService.clearRefreshTokenCookie();

        assertEquals("refresh_token", cookie.getName());
        assertEquals("", cookie.getValue());
        assertEquals(0, cookie.getMaxAge().getSeconds());
        assertEquals("/api/auth", cookie.getPath());
    }

    @Test
    void oauthStateCookieIsShortLivedAndScopedToCallback() {
        AuthCookieService cookieService = com.cinezo.security.TestAuthCookies.create();
        ResponseCookie cookie = cookieService.createOAuthStateCookie("google", "random-state");

        assertEquals("oauth_state_google", cookie.getName());
        assertEquals("/api/auth/oauth2", cookie.getPath());
        assertEquals(Duration.ofMinutes(5), cookie.getMaxAge());
        assertTrue(cookie.isHttpOnly());
        assertEquals("Lax", cookie.getSameSite());
    }
}

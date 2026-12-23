package com.cinezo.security;

import java.time.Duration;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Service;

import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;

@Service
public class AuthCookieService {
    public static final String EMPLOYEE_SESSION_COOKIE = "employee_session";
    private final AuthCookieProperties properties;
    private final long accessExpirationMs;
    private final long refreshExpirationMs;
    private final Duration employeeSessionMax;

    public AuthCookieService(AuthCookieProperties properties,
            @Value("${jwt.access.expiration:900000}") long accessExpirationMs,
            @Value("${jwt.refresh.expiration:604800000}") long refreshExpirationMs,
            @Value("${app.employee-session.max:PT8H}") Duration employeeSessionMax) {
        this.properties = properties;
        this.accessExpirationMs = accessExpirationMs;
        this.refreshExpirationMs = refreshExpirationMs;
        this.employeeSessionMax = employeeSessionMax;
    }

    public ResponseCookie createEmployeeSessionCookie(String token) {
        return buildCookie(EMPLOYEE_SESSION_COOKIE, token, "/", employeeSessionMax);
    }

    public ResponseCookie clearEmployeeSessionCookie() {
        return buildCookie(EMPLOYEE_SESSION_COOKIE, "", "/", Duration.ZERO);
    }

    public boolean hasCookie(HttpServletRequest request, String name) {
        if (request.getCookies() == null) return false;
        for (Cookie cookie : request.getCookies()) {
            if (name.equals(cookie.getName())) return true;
        }
        return false;
    }

    public ResponseCookie createAccessTokenCookie(String token) {
        return buildCookie(properties.getAccessName(), token, properties.getAccessPath(), Duration.ofMillis(accessExpirationMs));
    }

    public ResponseCookie createRefreshTokenCookie(String token) {
        return buildCookie(properties.getRefreshName(), token, properties.getRefreshPath(), Duration.ofMillis(refreshExpirationMs));
    }

    public ResponseCookie clearAccessTokenCookie() {
        return buildCookie(properties.getAccessName(), "", properties.getAccessPath(), Duration.ZERO);
    }

    public ResponseCookie clearRefreshTokenCookie() {
        return buildCookie(properties.getRefreshName(), "", properties.getRefreshPath(), Duration.ZERO);
    }

    public ResponseCookie createOAuthStateCookie(String provider, String state) {
        return buildCookie(oauthStateCookieName(provider), state, "/api/auth/oauth2", Duration.ofMinutes(5));
    }

    public ResponseCookie clearOAuthStateCookie(String provider) {
        return buildCookie(oauthStateCookieName(provider), "", "/api/auth/oauth2", Duration.ZERO);
    }

    public String extractOAuthState(HttpServletRequest request, String provider) {
        return extractCookieValue(request, oauthStateCookieName(provider));
    }

    private String oauthStateCookieName(String provider) {
        return "oauth_state_" + provider;
    }

    public String extractCookieValue(HttpServletRequest request, String cookieName) {
        if (request == null || request.getCookies() == null) return null;
        for (Cookie cookie : request.getCookies()) {
            if (cookieName.equals(cookie.getName())) return cookie.getValue();
        }
        return null;
    }

    public String getAccessCookieName() { return properties.getAccessName(); }
    public String getRefreshCookieName() { return properties.getRefreshName(); }

    private ResponseCookie buildCookie(String name, String value, String path, Duration maxAge) {
        ResponseCookie.ResponseCookieBuilder builder = ResponseCookie.from(name, value).httpOnly(true)
                .secure(properties.isSecure()).path(path).maxAge(maxAge).sameSite(properties.getSameSite());
        if (properties.getDomain() != null && !properties.getDomain().isBlank()) {
            builder.domain(properties.getDomain().trim());
        }
        return builder.build();
    }
}

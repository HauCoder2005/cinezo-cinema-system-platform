package com.cinezo.security;

import java.time.Duration;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Service;

import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;

@Service
public class AuthCookieService {

    @Value("${jwt.access.expiration:900000}")
    private long accessExpirationMs = 900000;

    @Value("${jwt.refresh.expiration:604800000}")
    private long refreshExpirationMs = 604800000;

    @Value("${app.auth.cookie.access-name:access_token}")
    private String accessCookieName = "access_token";

    @Value("${app.auth.cookie.refresh-name:refresh_token}")
    private String refreshCookieName = "refresh_token";

    @Value("${app.auth.cookie.access-path:/}")
    private String accessCookiePath = "/";

    @Value("${app.auth.cookie.refresh-path:/api/auth}")
    private String refreshCookiePath = "/api/auth";

    @Value("${app.auth.cookie.secure:false}")
    private boolean cookieSecure = false;

    @Value("${app.auth.cookie.same-site:Lax}")
    private String cookieSameSite = "Lax";

    @Value("${app.auth.cookie.domain:}")
    private String cookieDomain = "";

    public ResponseCookie createAccessTokenCookie(String token) {
        return buildCookie(accessCookieName, token, accessCookiePath, Duration.ofMillis(accessExpirationMs));
    }

    public ResponseCookie createRefreshTokenCookie(String rawToken) {
        return buildCookie(refreshCookieName, rawToken, refreshCookiePath, Duration.ofMillis(refreshExpirationMs));
    }

    public ResponseCookie clearAccessTokenCookie() {
        return buildCookie(accessCookieName, "", accessCookiePath, Duration.ZERO);
    }

    public ResponseCookie clearRefreshTokenCookie() {
        return buildCookie(refreshCookieName, "", refreshCookiePath, Duration.ZERO);
    }

    public ResponseCookie createOAuthStateCookie(String provider, String state) {
        return buildCookie(oauthStateCookieName(provider), state, "/api/auth/oauth2",
                Duration.ofMinutes(5));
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
        if (request == null || request.getCookies() == null) {
            return null;
        }
        for (Cookie cookie : request.getCookies()) {
            if (cookieName.equals(cookie.getName())) {
                return cookie.getValue();
            }
        }
        return null;
    }

    public String getAccessCookieName() {
        return accessCookieName;
    }

    public String getRefreshCookieName() {
        return refreshCookieName;
    }

    private ResponseCookie buildCookie(String name, String value, String path, Duration maxAge) {
        ResponseCookie.ResponseCookieBuilder builder = ResponseCookie.from(name, value)
                .httpOnly(true)
                .secure(cookieSecure)
                .path(path)
                .maxAge(maxAge)
                .sameSite(cookieSameSite);

        if (cookieDomain != null && !cookieDomain.isBlank()) {
            builder.domain(cookieDomain.trim());
        }

        return builder.build();
    }
}

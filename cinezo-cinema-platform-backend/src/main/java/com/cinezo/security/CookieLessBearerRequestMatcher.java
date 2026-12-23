package com.cinezo.security;

import org.springframework.http.HttpHeaders;
import org.springframework.security.web.util.matcher.RequestMatcher;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;

public final class CookieLessBearerRequestMatcher implements RequestMatcher {
    private final AuthCookieService cookies;

    public CookieLessBearerRequestMatcher(AuthCookieService cookies) {
        this.cookies = cookies;
    }

    @Override
    public boolean matches(HttpServletRequest request) {
        String authorization = request.getHeader(HttpHeaders.AUTHORIZATION);
        if (authorization == null || !authorization.startsWith("Bearer ")) {
            return false;
        }
        if (request.getCookies() != null) {
            for (Cookie cookie : request.getCookies()) {
                if (cookies.getAccessCookieName().equals(cookie.getName())
                        || AuthCookieService.EMPLOYEE_SESSION_COOKIE.equals(cookie.getName())) {
                    return false;
                }
            }
        }
        // CSRF exploits automatically sent cookies; a browser cannot forge a Bearer-only request.
        return true;
    }
}

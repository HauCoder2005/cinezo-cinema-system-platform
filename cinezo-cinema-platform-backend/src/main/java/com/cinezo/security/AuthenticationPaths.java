package com.cinezo.security;

import java.util.List;

import jakarta.servlet.http.HttpServletRequest;

/** The same public-path policy is used by both credential filters. */
public final class AuthenticationPaths {
    private static final List<String> PUBLIC_PATHS = List.of(
            "/api/auth/login", "/api/auth/logout", "/api/auth/register", "/api/auth/forgot",
            "/api/auth/refresh", "/api/auth/csrf", "/api/auth/oauth2", "/api/showtimes/public",
            "/api/showtimes-seat", "/swagger-ui", "/swagger-ui.html", "/v3/api-docs",
            "/api/v2/cinezo/swagger", "/api/v2/cinezo/swagger-ui", "/api/v2/cinezo/openapi",
            "/media", "/uploads", "/static", "/favicon.ico", "/actuator");
    private static final List<String> PAYMENT_CALLBACKS = List.of(
            "/api/payment/vnpay/return", "/api/payment/momo/return",
            "/api/payment/ipn", "/api/payment/momo/ipn");

    private AuthenticationPaths() {}

    public static String path(HttpServletRequest request) {
        String path = request.getServletPath();
        return path == null || path.isEmpty()
                ? request.getRequestURI().substring(request.getContextPath().length()) : path;
    }

    public static boolean shouldSkip(HttpServletRequest request) {
        // Even on public endpoints, a delegated Bearer credential must obey its method restriction.
        String authorization = request.getHeader("Authorization");
        if (authorization != null && authorization.startsWith("Bearer ")) return false;

        String path = path(request);
        return "OPTIONS".equalsIgnoreCase(request.getMethod()) || PAYMENT_CALLBACKS.contains(path)
                || PUBLIC_PATHS.stream().anyMatch(p -> path.equals(p) || path.startsWith(p + "/"));
    }
}

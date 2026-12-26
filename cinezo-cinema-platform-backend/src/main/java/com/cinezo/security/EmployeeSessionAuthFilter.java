package com.cinezo.security;

import java.io.IOException;

import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import com.cinezo.service.auth.EmployeeSessionService;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

@Component
public class EmployeeSessionAuthFilter extends OncePerRequestFilter {
    private final EmployeeSessionService sessions;
    private final AuthCookieService cookies;

    public EmployeeSessionAuthFilter(EmployeeSessionService sessions, AuthCookieService cookies) {
        this.sessions = sessions;
        this.cookies = cookies;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return AuthenticationPaths.shouldSkip(request);
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        if (cookies.hasCookie(request, AuthCookieService.EMPLOYEE_SESSION_COOKIE)) {
            SecurityContextHolder.clearContext();
            sessions.authenticate(cookies.extractCookieValue(request, AuthCookieService.EMPLOYEE_SESSION_COOKIE))
                    .ifPresent(user -> RequestAuthentication.authenticate(user, request));
        }
        chain.doFilter(request, response);
    }
}

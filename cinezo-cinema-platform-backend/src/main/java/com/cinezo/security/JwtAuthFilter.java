package com.cinezo.security;

import java.io.IOException;

import org.springframework.http.HttpHeaders;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import com.cinezo.models.User;
import com.cinezo.repositories.users.UserRepository;
import com.cinezo.security.JwtService.TokenType;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

@Component
public class JwtAuthFilter extends OncePerRequestFilter {
    private final JwtService jwtService;
    private final AuthCookieService cookies;
    private final UserRepository users;

    public JwtAuthFilter(JwtService jwtService, AuthCookieService cookies, UserRepository users) {
        this.jwtService = jwtService;
        this.cookies = cookies;
        this.users = users;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return AuthenticationPaths.shouldSkip(request);
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        if (cookies.hasCookie(request, AuthCookieService.EMPLOYEE_SESSION_COOKIE)
                || SecurityContextHolder.getContext().getAuthentication() != null) {
            chain.doFilter(request, response);
            return;
        }
        String token = cookies.extractCookieValue(request, cookies.getAccessCookieName());
        boolean bearer = token == null || token.isBlank();
        if (bearer) {
            String header = request.getHeader(HttpHeaders.AUTHORIZATION);
            token = header != null && header.startsWith("Bearer ") ? header.substring(7) : null;
        }
        if (token != null && !token.isBlank()) {
            try {
                Claims claims;
                boolean assistant = false;
                try {
                    claims = jwtService.parseClaims(token, TokenType.ACCESS);
                } catch (JwtException | IllegalArgumentException ex) {
                    if (!bearer) throw ex;
                    claims = jwtService.parseClaims(token, TokenType.ASSISTANT);
                    assistant = true;
                }
                User user = users.findByEmail(claims.getSubject());
                if (user != null && user.getIsActive() == 1
                        && Integer.valueOf(user.getAuthVersion()).equals(claims.get("ver", Integer.class))
                        && (AccountRoles.isCustomer(user.getRoleName())
                            || (assistant && AccountRoles.isEmployee(user.getRoleName())))) {
                    if (assistant && !assistantMethodAllowed(request)) {
                        response.sendError(HttpServletResponse.SC_FORBIDDEN);
                        return;
                    }
                    RequestAuthentication.authenticate(user, request);
                }
            } catch (JwtException | IllegalArgumentException ex) {
                SecurityContextHolder.clearContext();
            }
        }
        chain.doFilter(request, response);
    }

    private boolean assistantMethodAllowed(HttpServletRequest request) {
        return "GET".equals(request.getMethod()) || ("POST".equals(request.getMethod())
                && ("/api/bookings/calculate".equals(AuthenticationPaths.path(request))
                    || "/api/admin/marketing/drafts".equals(AuthenticationPaths.path(request))));
    }
}

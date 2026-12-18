package com.cinezo.security;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;

import org.springframework.http.HttpHeaders;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import com.cinezo.models.User;
import com.cinezo.repositories.users.UserRepository;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

@Component
public class JwtAuthFilter extends OncePerRequestFilter {

    private static final Set<String> ROLES = Set.of("ADMIN", "MANAGER", "STAFF", "CLIENT");

    private final JwtService jwtService;
    private final AuthCookieService authCookieService;
    private final UserRepository userRepository;

    public JwtAuthFilter(JwtService jwtService, AuthCookieService authCookieService, UserRepository userRepository) {
        this.jwtService = jwtService;
        this.authCookieService = authCookieService;
        this.userRepository = userRepository;
    }

    private static final List<String> PUBLIC_PATHS = List.of(
            "/api/auth/login",
            "/api/auth/logout",
            "/api/auth/register",
            "/api/auth/forgot",
            "/api/auth/refresh",
            "/api/auth/csrf",
            "/api/auth/oauth2",
            "/api/showtimes/public",
            "/api/showtimes-seat",
            "/swagger-ui",
            "/swagger-ui.html",
            "/v3/api-docs",
            "/api/v2/cinezo/swagger",
            "/api/v2/cinezo/swagger-ui",
            "/api/v2/cinezo/openapi",
            "/media",
            "/uploads",
            "/static",
            "/favicon.ico",
            "/actuator"
    );

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getServletPath();

        if ("OPTIONS".equalsIgnoreCase(request.getMethod())) {
            return true;
        }

        if (path.equals("/api/payment/vnpay/return")
                || path.equals("/api/payment/momo/return")
                || path.equals("/api/payment/ipn")
                || path.equals("/api/payment/momo/ipn")) {
            return true;
        }

        return PUBLIC_PATHS.stream().anyMatch(publicPath ->
                path.equals(publicPath) || path.startsWith(publicPath + "/")
        );
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {

        try {
            String token = authCookieService.extractCookieValue(request, authCookieService.getAccessCookieName());

            if (token == null || token.isBlank()) {
                String authHeader = request.getHeader(HttpHeaders.AUTHORIZATION);
                if (authHeader != null && authHeader.startsWith("Bearer ")) {
                    token = authHeader.substring(7);
                }
            }

            if (token != null && !token.isBlank() && jwtService.validateToken(token)) {
                if (SecurityContextHolder.getContext().getAuthentication() == null) {
                    String email = jwtService.getEmail(token);
                    User user = userRepository.findByEmail(email);
                    if (user != null && user.getIsActive() == 1 && user.getRoleName() != null) {
                        String normalized = user.getRoleName().trim().toUpperCase(Locale.ROOT);
                        if (normalized.startsWith("ROLE_")) {
                            normalized = normalized.substring(5);
                        }
                        if (ROLES.contains(normalized)) {
                            AuthUserPrincipal principal = new AuthUserPrincipal(
                                    user.getEmail(), normalized, user.getCinemaId() > 0 ? user.getCinemaId() : null,
                                    user.getFullName());
                            List<GrantedAuthority> authorities = new ArrayList<>();
                            authorities.add(new SimpleGrantedAuthority(normalized));
                            authorities.add(new SimpleGrantedAuthority("ROLE_" + normalized));
                            UsernamePasswordAuthenticationToken authentication =
                                    new UsernamePasswordAuthenticationToken(principal, null, authorities);
                            authentication.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                            SecurityContextHolder.getContext().setAuthentication(authentication);
                        }
                    }
                }
            }
        } catch (Exception e) {
            SecurityContextHolder.clearContext();
        }

        filterChain.doFilter(request, response);
    }
}

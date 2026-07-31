package CinemaBooking.Group2.security;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;

import org.springframework.http.HttpHeaders;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

@Component
public class JwtAuthFilter extends OncePerRequestFilter {

    private final JwtService jwtService;
    private final AuthCookieService authCookieService;

    public JwtAuthFilter(JwtService jwtService, AuthCookieService authCookieService) {
        this.jwtService = jwtService;
        this.authCookieService = authCookieService;
    }

    private static final List<String> PUBLIC_PATHS = List.of(
            "/api/auth/login",
            "/api/auth/logout",
            "/api/auth/register",
            "/api/auth/forgot",
            "/api/auth/refresh",
            "/api/public",
            "/api/client/reviews",
            "/api/showtimes/public",
            "/api/showtimes-seat",
            "/api/payment",
            "/swagger-ui",
            "/swagger-ui.html",
            "/v3/api-docs",
            "/media",
            "/uploads",
            "/static",
            "/favicon.ico"
    );

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getServletPath();

        if ("OPTIONS".equalsIgnoreCase(request.getMethod())) {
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
                    String role = jwtService.getRole(token);
                    Integer cinemaId = jwtService.getCinemaId(token);

                    AuthUserPrincipal principal = new AuthUserPrincipal(email, role, cinemaId);

                    List<GrantedAuthority> authorities = new ArrayList<>();

                    if (role != null && !role.isBlank()) {
                        String normalized = role.trim().toUpperCase();
                        if (normalized.startsWith("ROLE_")) {
                            normalized = normalized.substring(5);
                        }

                        authorities.add(new SimpleGrantedAuthority(normalized));
                        authorities.add(new SimpleGrantedAuthority("ROLE_" + normalized));
                    }

                    UsernamePasswordAuthenticationToken authentication =
                            new UsernamePasswordAuthenticationToken(principal, null, authorities);

                    authentication.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                    SecurityContextHolder.getContext().setAuthentication(authentication);
                }
            }
        } catch (Exception e) {
            SecurityContextHolder.clearContext();
        }

        filterChain.doFilter(request, response);
    }
}
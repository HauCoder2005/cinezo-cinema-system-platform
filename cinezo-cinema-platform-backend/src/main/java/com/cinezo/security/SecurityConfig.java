package com.cinezo.security;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler;
import org.springframework.web.cors.CorsConfigurationSource;

import jakarta.servlet.http.HttpServletResponse;

@Configuration
@EnableMethodSecurity(prePostEnabled = true)
public class SecurityConfig {

    private final JwtAuthFilter jwtAuthFilter;
    private final CorsConfigurationSource corsConfigurationSource;

    @Value("${app.auth.cookie.secure:false}")
    private boolean cookieSecure;

    @Value("${app.auth.cookie.same-site:Lax}")
    private String cookieSameSite;

    @Value("${app.auth.cookie.domain:}")
    private String cookieDomain;

    public SecurityConfig(
            JwtAuthFilter jwtAuthFilter,
            CorsConfigurationSource corsConfigurationSource
    ) {
        this.jwtAuthFilter = jwtAuthFilter;
        this.corsConfigurationSource = corsConfigurationSource;
    }

    @Bean
    public BCryptPasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public SecurityFilterChain filterChain(
            HttpSecurity http, AuthCookieService authCookies
    ) throws Exception {

        CookieCsrfTokenRepository csrfTokens = CookieCsrfTokenRepository.withHttpOnlyFalse();
        csrfTokens.setCookieCustomizer(cookie -> {
            cookie.secure(cookieSecure).sameSite(cookieSameSite);
            if (cookieDomain != null && !cookieDomain.isBlank()) {
                cookie.domain(cookieDomain.trim());
            }
        });

        http
                .cors(cors -> cors.configurationSource(
                        corsConfigurationSource
                ))

                .csrf(csrf -> csrf
                        .csrfTokenRepository(csrfTokens)
                        .csrfTokenRequestHandler(new CsrfTokenRequestAttributeHandler())
                        .ignoringRequestMatchers(
                                "/api/payment/ipn",
                                "/api/payment/momo/ipn")
                        .ignoringRequestMatchers(new CookieLessBearerRequestMatcher(authCookies)))

                .sessionManagement(session -> session
                        .sessionCreationPolicy(SessionCreationPolicy.STATELESS)
                )

                .exceptionHandling(exceptions -> exceptions
                        .authenticationEntryPoint((request, response, error) ->
                                response.sendError(HttpServletResponse.SC_UNAUTHORIZED))
                        .accessDeniedHandler((request, response, error) ->
                                response.sendError(HttpServletResponse.SC_FORBIDDEN)))

                .authorizeHttpRequests(auth -> auth

                        .requestMatchers(
                                "/actuator/health/**",
                                "/actuator/prometheus"
                        ).permitAll()

                        .requestMatchers(
                                HttpMethod.OPTIONS,
                                "/**"
                        ).permitAll()

                        .requestMatchers(
                                "/error",
                                "/swagger-ui/**",
                                "/v3/api-docs/**",
                                "/swagger-ui.html",
                                "/api/v2/cinezo/swagger",
                                "/api/v2/cinezo/swagger-ui/**",
                                "/api/v2/cinezo/openapi/**"
                        ).permitAll()

                        .requestMatchers(
                                "/api/auth/login",
                                "/api/auth/logout",
                                "/api/auth/refresh",
                                "/api/auth/csrf",
                                "/api/auth/oauth2/**",
                                "/api/auth/register/**",
                                "/api/auth/forgot/**",
                                "/api/vouchers/check",
                                "/api/vouchers/offers",
                                "/media/**",
                                "/uploads/**"
                        ).permitAll()

                        .requestMatchers(HttpMethod.GET, "/api/public/**").permitAll()

                        .requestMatchers(
                                "/api/payment/vnpay/return",
                                "/api/payment/momo/return",
                                "/api/payment/ipn",
                                "/api/payment/momo/ipn"
                        ).permitAll()

                        .requestMatchers(
                                HttpMethod.GET,
                                "/api/client/reviews",
                                "/api/client/reviews/"
                        ).permitAll()

                        .requestMatchers(
                                HttpMethod.GET,
                                "/api/client/reviews/*/comment",
                                "/api/client/reviews/*/rating"
                        ).permitAll()

                        .requestMatchers(
                                HttpMethod.GET,
                                "/api/client/reviews/*/can-review"
                        ).authenticated()

                        .requestMatchers(
                                HttpMethod.POST,
                                "/api/client/reviews/create-comment"
                        ).authenticated()

                        .requestMatchers(
                                HttpMethod.GET,
                                "/api/concessions"
                        ).permitAll()

                        .requestMatchers(
                                "/api/showtimes-seat/**"
                        ).permitAll()

                        .requestMatchers(
                                "/api/showtimes/public/**"
                        ).permitAll()

                        .requestMatchers(
                                HttpMethod.GET,
                                "/api/showtimes/*/seats"
                        ).permitAll()

                        .requestMatchers(
                                "/api/assistant/**",
                                "/api/auth/password/**",
                                "/api/users/me",
                                "/api/users/me/**",
                                "/api/users/position",
                                "/api/booking/**",
                                "/api/bookings/**",
                                "/api/payment/create-url",
                                "/api/payment/retry",
                                "/api/notifications",
                                "/api/notifications/**"
                        ).authenticated()

                        .requestMatchers("/api/debug/**").hasAuthority("ADMIN")

                        .requestMatchers(
                                HttpMethod.POST,
                                "/api/admin/bookings/walk-in"
                        ).hasAnyAuthority(
                                "ADMIN",
                                "MANAGER",
                                "STAFF"
                        )

                        .requestMatchers(
                                HttpMethod.GET,
                                "/api/admin/invoices/*",
                                "/api/admin/bookings/assistant/*"
                        ).hasAnyAuthority(
                                "ADMIN",
                                "MANAGER",
                                "STAFF"
                        )

                        .requestMatchers(
                                "/api/admin/dashboard/**"
                        ).hasAnyAuthority(
                                "ADMIN",
                                "MANAGER"
                        )

                        .requestMatchers(
                                "/api/admin/**"
                        ).hasAnyAuthority(
                                "ADMIN",
                                "MANAGER"
                        )

                        .requestMatchers(
                                "/api/manager/**"
                        ).hasAnyAuthority(
                                "ADMIN",
                                "MANAGER"
                        )

                        .requestMatchers(
                                "/api/movies/**"
                        ).hasAnyAuthority(
                                "ADMIN",
                                "MANAGER",
                                "STAFF"
                        )

                        .requestMatchers(
                                "/api/users/**"
                        ).hasAnyAuthority(
                                "ADMIN",
                                "MANAGER"
                        )

                        .requestMatchers(
                                "/api/staff/**"
                        ).hasAnyAuthority(
                                "ADMIN",
                                "MANAGER",
                                "STAFF"
                        )

                        .requestMatchers(
                                "/api/cinemas/**"
                        ).hasAnyAuthority(
                                "ADMIN",
                                "MANAGER",
                                "STAFF"
                        )

                        .requestMatchers(
                                "/api/room/**",
                                "/api/rooms/**"
                        ).hasAnyAuthority(
                                "ADMIN",
                                "MANAGER",
                                "STAFF"
                        )

                        .requestMatchers(
                                "/api/combos/**",
                                "/api/products/**"
                        ).hasAnyAuthority(
                                "ADMIN",
                                "MANAGER",
                                "STAFF"
                        )

                        .requestMatchers(
                                "/api/vouchers/**"
                        ).hasAnyAuthority(
                                "ADMIN",
                                "MANAGER"
                        )

                        .requestMatchers(
                                "/api/tickets/**"
                        ).hasAnyAuthority(
                                "ADMIN",
                                "STAFF",
                                "MANAGER"
                        )

                        .anyRequest().authenticated()
                )

                .addFilterBefore(
                        jwtAuthFilter,
                        UsernamePasswordAuthenticationFilter.class
                )

                .httpBasic(httpBasic ->
                        httpBasic.disable()
                );

        return http.build();
    }

    @Bean
    public AuthenticationManager authenticationManager(
            AuthenticationConfiguration configuration
    ) throws Exception {
        return configuration.getAuthenticationManager();
    }
}

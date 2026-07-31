package CinemaBooking.Group2.security;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfigurationSource;

@Configuration
@EnableMethodSecurity(prePostEnabled = true)
public class SecurityConfig {

    private final JwtAuthFilter jwtAuthFilter;
    private final CorsConfigurationSource corsConfigurationSource;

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
            HttpSecurity http
    ) throws Exception {

        http
                .cors(cors -> cors.configurationSource(
                        corsConfigurationSource
                ))

                .csrf(csrf -> csrf.disable())

                .sessionManagement(session -> session
                        .sessionCreationPolicy(SessionCreationPolicy.STATELESS)
                )

                .authorizeHttpRequests(auth -> auth

                        .requestMatchers(
                                HttpMethod.OPTIONS,
                                "/**"
                        ).permitAll()

                        .requestMatchers(
                                "/error",
                                "/swagger-ui/**",
                                "/v3/api-docs/**",
                                "/swagger-ui.html"
                        ).permitAll()

                        .requestMatchers(
                                "/api/auth/login",
                                "/api/auth/logout",
                                "/api/auth/refresh",
                                "/api/auth/register/**",
                                "/api/auth/forgot/**",
                                "/api/public/**",
                                "/api/payment/**",
                                "/api/vouchers/check",
                                "/media/**",
                                "/uploads/**"
                        ).permitAll()

                        .requestMatchers(
                                "/api/client/reviews/*/comment",
                                "/api/client/reviews/*/rating"
                        ).permitAll()

                        .requestMatchers(
                                HttpMethod.POST,
                                "/api/client/reviews/create-comment"
                        ).permitAll()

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
                                "/api/auth/password/**",
                                "/api/users/me",
                                "/api/users/me/**",
                                "/api/booking/**",
                                "/api/bookings/**",
                                "/api/notifications",
                                "/api/notifications/**",
                                "/api/debug/**"
                        ).authenticated()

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
                                "/api/admin/invoices/*"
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
                                "MANAGER",
                                "STAFF"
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

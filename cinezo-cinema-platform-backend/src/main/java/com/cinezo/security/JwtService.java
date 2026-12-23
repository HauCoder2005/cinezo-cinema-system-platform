package com.cinezo.security;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.util.Date;
import javax.crypto.SecretKey;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import com.cinezo.models.User;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;

@Component
public class JwtService {
    public enum TokenType {
        ACCESS("access"), REFRESH("refresh"), ASSISTANT("assistant");
        private final String claim;
        TokenType(String claim) { this.claim = claim; }
    }

    private final SecretKey key;
    private final Clock clock;
    private final Duration accessExpiration;
    private final Duration refreshExpiration;
    private final Duration assistantExpiration;

    public JwtService(@Value("${jwt.secret}") String secret,
            @Value("${jwt.access.expiration:900000}") long accessExpiration,
            @Value("${jwt.refresh.expiration:604800000}") long refreshExpiration,
            @Value("${jwt.assistant.expiration:300000}") long assistantExpiration, Clock clock) {
        if (accessExpiration <= 0 || refreshExpiration <= 0 || assistantExpiration <= 0) {
            throw new IllegalArgumentException("JWT durations must be positive");
        }
        this.key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        this.clock = clock;
        this.accessExpiration = Duration.ofMillis(accessExpiration);
        this.refreshExpiration = Duration.ofMillis(refreshExpiration);
        this.assistantExpiration = Duration.ofMillis(assistantExpiration);
    }

    public String generateAccessToken(User user) {
        requireCustomer(user);
        return generate(user, TokenType.ACCESS, accessExpiration);
    }

    public String generateRefreshToken(User user) {
        requireCustomer(user);
        return generate(user, TokenType.REFRESH, refreshExpiration);
    }

    public String generateAssistantToken(User user) {
        if (user == null || (!AccountRoles.isEmployee(user.getRoleName())
                && !AccountRoles.isCustomer(user.getRoleName()))) {
            throw new IllegalArgumentException("Unknown account role");
        }
        return generate(user, TokenType.ASSISTANT, assistantExpiration);
    }

    private void requireCustomer(User user) {
        if (user == null || !AccountRoles.isCustomer(user.getRoleName())) {
            throw new IllegalArgumentException("Customer account required");
        }
    }

    private String generate(User user, TokenType type, Duration lifetime) {
        var now = clock.instant();
        return Jwts.builder().subject(user.getEmail())
                .claim("typ", type.claim).claim("ver", user.getAuthVersion())
                .claim("role", user.getRoleName()).claim("cinemaId", user.getCinemaId())
                .issuedAt(Date.from(now)).expiration(Date.from(now.plus(lifetime)))
                .signWith(key).compact();
    }

    public Claims parseClaims(String token, TokenType expectedType) {
        Claims claims = Jwts.parser().verifyWith(key).clock(() -> Date.from(clock.instant()))
                .build().parseSignedClaims(token).getPayload();
        Integer version = claims.get("ver", Integer.class);
        if (expectedType == null || !expectedType.claim.equals(claims.get("typ", String.class))
                || version == null || version < 0 || claims.getExpiration() == null
                || !claims.getExpiration().toInstant().isAfter(clock.instant())
                || claims.getSubject() == null || claims.getSubject().isBlank()) {
            throw new JwtException("Invalid token claims");
        }
        return claims;
    }
}

package com.cinezo.service.auth;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Optional;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import com.cinezo.models.User;
import com.cinezo.repositories.auth.EmployeeSessionRepository;
import com.cinezo.security.AccountRoles;
import com.cinezo.service.auth.exceptions.AuthException;

@Service
public class EmployeeSessionService {
    private static final Duration TOUCH_INTERVAL = Duration.ofMinutes(5);
    private final EmployeeSessionRepository sessions;
    private final Clock clock;
    private final Duration idle;
    private final Duration maximum;
    private final SecureRandom random = new SecureRandom();

    public EmployeeSessionService(EmployeeSessionRepository sessions, Clock clock,
            @Value("${app.employee-session.idle:PT30M}") Duration idle,
            @Value("${app.employee-session.max:PT8H}") Duration maximum) {
        if (idle.isNegative() || idle.isZero() || maximum.isNegative() || maximum.isZero()) {
            throw new IllegalArgumentException("Session durations must be positive");
        }
        this.sessions = sessions;
        this.clock = clock;
        this.idle = idle;
        this.maximum = maximum;
    }

    public String create(User user, String userAgent, String ip) {
        if (user == null || user.getIsActive() != 1 || !AccountRoles.isEmployee(user.getRoleName())) {
            throw new AuthException("Tài khoản không khả dụng");
        }
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        var now = clock.instant();
        sessions.insert(user, hash(token), now, now.plus(maximum), bounded(userAgent, 500), bounded(ip, 50));
        return token;
    }

    public Optional<User> authenticate(String token) {
        if (token == null || token.isBlank()) return Optional.empty();
        var now = clock.instant();
        return sessions.findValid(hash(token), now, now.minus(idle))
                .filter(session -> AccountRoles.isEmployee(session.user().getRoleName()))
                .map(session -> {
                    var olderThan = now.minus(TOUCH_INTERVAL);
                    if (session.lastSeenAt().isBefore(olderThan)) sessions.touch(session.id(), now, olderThan);
                    return session.user();
                });
    }

    public void revoke(String token) {
        if (token != null && !token.isBlank()) sessions.delete(hash(token));
    }

    @Scheduled(fixedDelay = 3_600_000, initialDelay = 3_600_000)
    public void deleteExpired() {
        var now = clock.instant();
        sessions.deleteExpired(now, now.minus(idle));
    }

    private static String hash(String token) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(token.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 unavailable", ex);
        }
    }

    private static String bounded(String value, int maximum) {
        return value == null ? null : value.substring(0, Math.min(value.length(), maximum));
    }
}

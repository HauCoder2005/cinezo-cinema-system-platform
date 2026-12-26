package com.cinezo.repositories.auth;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Optional;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import com.cinezo.mappers.UserMapper;
import com.cinezo.models.User;

@Repository
public class EmployeeSessionRepository {
    private final JdbcTemplate jdbc;

    public EmployeeSessionRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public record SessionAccount(long id, User user, Instant lastSeenAt) {}

    public void insert(User user, String hash, Instant now, Instant expiresAt, String userAgent, String ip) {
        jdbc.update("""
                INSERT INTO employee_sessions
                    (user_id, token_hash, auth_version, created_at, last_seen_at, expires_at, user_agent, ip_address)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """, user.getId(), hash, user.getAuthVersion(), utc(now), utc(now), utc(expiresAt), userAgent, ip);
    }

    public Optional<SessionAccount> findValid(String hash, Instant now, Instant idleCutoff) {
        return jdbc.query("""
                SELECT u.*, r.name AS role_name, s.id AS session_id, s.last_seen_at
                FROM employee_sessions s
                JOIN "user" u ON u.id = s.user_id
                JOIN role r ON r.id = u.role_id
                WHERE s.token_hash = ? AND s.expires_at > ? AND s.last_seen_at > ?
                  AND u.is_active = 1 AND s.auth_version = u.auth_version
                """, (rs, row) -> new SessionAccount(rs.getLong("session_id"),
                new UserMapper().mapRow(rs, row), rs.getObject("last_seen_at", OffsetDateTime.class).toInstant()),
                hash, utc(now), utc(idleCutoff)).stream().findFirst();
    }

    public void touch(long id, Instant now, Instant olderThan) {
        jdbc.update("UPDATE employee_sessions SET last_seen_at = ? WHERE id = ? AND last_seen_at < ?",
                utc(now), id, utc(olderThan));
    }

    public void delete(String hash) {
        jdbc.update("DELETE FROM employee_sessions WHERE token_hash = ?", hash);
    }

    public int deleteExpired(Instant now, Instant idleCutoff) {
        return jdbc.update("DELETE FROM employee_sessions WHERE expires_at <= ? OR last_seen_at <= ?",
                utc(now), utc(idleCutoff));
    }

    private static OffsetDateTime utc(Instant instant) {
        return instant.atOffset(ZoneOffset.UTC);
    }
}

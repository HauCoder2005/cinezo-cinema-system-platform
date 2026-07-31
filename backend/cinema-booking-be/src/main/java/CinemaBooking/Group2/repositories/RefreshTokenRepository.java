package CinemaBooking.Group2.repositories;

import java.sql.PreparedStatement;
import java.sql.Statement;
import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.Optional;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Repository;

import CinemaBooking.Group2.mappers.RefreshTokenMapper;
import CinemaBooking.Group2.models.RefreshToken;

@Repository
public class RefreshTokenRepository {

    private static final Logger log = LoggerFactory.getLogger(RefreshTokenRepository.class);

    private final JdbcTemplate jdbc;
    private final RefreshTokenMapper mapper = new RefreshTokenMapper();

    public RefreshTokenRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public int saveTokenHash(int userId, String tokenHash, LocalDateTime expiresAt, String userAgent, String ipAddress) {
        String sql = """
            INSERT INTO refresh_tokens (user_id, token_hash, expires_at, created_at, user_agent, ip_address)
            VALUES (?, ?, ?, NOW(), ?, ?)
        """;

        KeyHolder kh = new GeneratedKeyHolder();
        try {
            jdbc.update(connection -> {
                PreparedStatement ps = connection.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS);
                ps.setInt(1, userId);
                ps.setString(2, tokenHash);
                ps.setTimestamp(3, Timestamp.valueOf(expiresAt));
                ps.setString(4, userAgent);
                ps.setString(5, ipAddress);
                return ps;
            }, kh);
            Number key = kh.getKey();
            return key != null ? key.intValue() : 1;
        } catch (Exception ex) {
            log.error("Lỗi khi lưu refresh token vào DB: {}", ex.getMessage(), ex);
            return -1;
        }
    }

    public Optional<RefreshToken> findByTokenHash(String tokenHash) {
        String sql = "SELECT * FROM refresh_tokens WHERE token_hash = ?";
        try {
            var list = jdbc.query(sql, mapper, tokenHash);
            return list.stream().findFirst();
        } catch (Exception ex) {
            return Optional.empty();
        }
    }

    public boolean isValidByHash(String tokenHash) {
        String sql = """
            SELECT COUNT(*) FROM refresh_tokens
            WHERE token_hash = ? AND revoked_at IS NULL AND expires_at > NOW()
        """;
        try {
            Integer count = jdbc.queryForObject(sql, Integer.class, tokenHash);
            return count != null && count > 0;
        } catch (Exception ex) {
            return false;
        }
    }

    public void revokeByHash(String tokenHash) {
        String sql = "UPDATE refresh_tokens SET revoked_at = NOW() WHERE token_hash = ? AND revoked_at IS NULL";
        try {
            jdbc.update(sql, tokenHash);
        } catch (Exception ex) {
            // Bỏ qua ngoại lệ để tránh ngắt luồng thu hồi token
        }
    }

    public void revokeByHashAndSetReplacedBy(String oldHash, String newHash) {
        String sql = "UPDATE refresh_tokens SET revoked_at = NOW(), replaced_by_token_hash = ? WHERE token_hash = ?";
        try {
            jdbc.update(sql, newHash, oldHash);
        } catch (Exception ex) {
            // Bỏ qua ngoại lệ để tránh ngắt luồng thu hồi token
        }
    }

    public void revokeAllForUser(int userId) {
        String sql = "UPDATE refresh_tokens SET revoked_at = NOW() WHERE user_id = ? AND revoked_at IS NULL";
        try {
            jdbc.update(sql, userId);
        } catch (Exception ex) {
            // Bỏ qua ngoại lệ để tránh ngắt luồng thu hồi token
        }
    }

    public int deleteExpiredTokens() {
        String sql = "DELETE FROM refresh_tokens WHERE expires_at <= NOW() OR (revoked_at IS NOT NULL AND revoked_at < DATE_SUB(NOW(), INTERVAL 7 DAY))";
        try {
            return jdbc.update(sql);
        } catch (Exception ex) {
            return 0;
        }
    }
}

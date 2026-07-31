package CinemaBooking.Group2.mappers;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import org.springframework.jdbc.core.RowMapper;
import CinemaBooking.Group2.models.RefreshToken;

public class RefreshTokenMapper implements RowMapper<RefreshToken> {

    @Override
    public RefreshToken mapRow(ResultSet rs, int rowNum) throws SQLException {
        RefreshToken r = new RefreshToken();

        r.setId(rs.getInt("id"));
        r.setUserId(rs.getInt("user_id"));
        r.setTokenHash(rs.getString("token_hash"));

        Timestamp createdAt = rs.getTimestamp("created_at");
        if (createdAt != null) {
            r.setCreatedAt(createdAt.toLocalDateTime());
        }

        Timestamp expiresAt = rs.getTimestamp("expires_at");
        if (expiresAt != null) {
            r.setExpiresAt(expiresAt.toLocalDateTime());
        }

        Timestamp revokedAt = rs.getTimestamp("revoked_at");
        if (revokedAt != null) {
            r.setRevokedAt(revokedAt.toLocalDateTime());
        }

        r.setReplacedByTokenHash(rs.getString("replaced_by_token_hash"));
        r.setUserAgent(rs.getString("user_agent"));
        r.setIpAddress(rs.getString("ip_address"));

        return r;
    }
}

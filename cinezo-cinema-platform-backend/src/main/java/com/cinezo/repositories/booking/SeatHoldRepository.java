package com.cinezo.repositories.booking;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.springframework.dao.EmptyResultDataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;


@Repository
public class SeatHoldRepository {

    private final JdbcTemplate jdbc;

    public SeatHoldRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /**
     * Find active (non-expired) seat holds for a showtime
     */
    public List<Integer> findActiveSeatIdsByShowtime(int showtimeId) {
        String sql = """
            SELECT seat_id 
            FROM seat_hold 
            WHERE showtime_id = ? 
            AND hold_expires_at > NOW()
        """;
        try {
            return jdbc.queryForList(sql, Integer.class, showtimeId);
        } catch (Exception e) {
            throw new RuntimeException("Failed to fetch active seat holds", e);
        }
    }

    public List<Integer> findActiveSeatIdsByShowtimeAndUser(int showtimeId, int userId) {
        return jdbc.queryForList("""
            SELECT seat_id FROM seat_hold
            WHERE showtime_id = ? AND user_id = ? AND hold_expires_at > NOW()
            """, Integer.class, showtimeId, userId);
    }

    /**
     * Check if a specific seat is held by a specific user
     */
    public boolean isSeatHeldByUser(int showtimeId, int seatId, int userId) {
        String sql = """
            SELECT COUNT(*) 
            FROM seat_hold 
            WHERE showtime_id = ? 
            AND seat_id = ? 
            AND user_id = ?
            AND hold_expires_at > NOW()
        """;
        try {
            Integer count = jdbc.queryForObject(sql, Integer.class, showtimeId, seatId, userId);
            return count != null && count > 0;
        } catch (Exception e) {
            return false;
        }
    }

    /**
     * Claim an unheld seat or replace an expired hold atomically.
     */
    public boolean holdSeat(int showtimeId, int seatId, int userId, String holdToken, LocalDateTime expiresAt) {
        String sql = """
            INSERT INTO seat_hold (showtime_id, seat_id, user_id, hold_token, hold_expires_at, created_at)
            VALUES (?, ?, ?, ?, ?, NOW())
            ON CONFLICT (showtime_id, seat_id) DO UPDATE
            SET user_id = EXCLUDED.user_id,
                hold_token = EXCLUDED.hold_token,
                hold_expires_at = EXCLUDED.hold_expires_at,
                created_at = NOW()
            WHERE seat_hold.hold_expires_at <= NOW()
        """;
        return jdbc.update(sql, showtimeId, seatId, userId, holdToken, expiresAt) > 0;
    }

    /**
     * Release a seat hold by user
     */
    public boolean releaseSeat(int showtimeId, int seatId, int userId) {
        String sql = """
            DELETE FROM seat_hold 
            WHERE showtime_id = ? 
            AND seat_id = ? 
            AND user_id = ?
            AND hold_expires_at > NOW()
        """;
        try {
            int rowsAffected = jdbc.update(sql, showtimeId, seatId, userId);
            return rowsAffected > 0;
        } catch (Exception e) {
            return false;
        }
    }

    /**
     * Clean up expired holds (can be called by a scheduled job)
     */
    public int cleanupExpiredHolds() {
        String sql = "DELETE FROM seat_hold WHERE hold_expires_at <= NOW()";
        try {
            return jdbc.update(sql);
        } catch (Exception e) {
            return 0;
        }
    }

    /**
     * Thời điểm hết hạn hold muộn nhất của từng ghế trong một query (tránh N+1 theo ghế).
     * Ghế không có hold sẽ không có mặt trong map.
     */
    public Map<Integer, LocalDateTime> findHoldExpirations(int showtimeId, Collection<Integer> seatIds) {
        Map<Integer, LocalDateTime> expirations = new HashMap<>();
        if (seatIds == null || seatIds.isEmpty()) {
            return expirations;
        }
        String placeholders = String.join(",", Collections.nCopies(seatIds.size(), "?"));
        String sql = "SELECT seat_id, MAX(hold_expires_at) AS expires_at FROM seat_hold "
                + "WHERE showtime_id = ? AND seat_id IN (" + placeholders + ") GROUP BY seat_id";
        Object[] params = new Object[seatIds.size() + 1];
        params[0] = showtimeId;
        int index = 1;
        for (Integer seatId : seatIds) {
            params[index++] = seatId;
        }
        jdbc.query(sql, rs -> {
            expirations.put(rs.getInt("seat_id"), rs.getTimestamp("expires_at").toLocalDateTime());
        }, params);
        return expirations;
    }

    public void deleteSeatHolds(int showtimeId, Collection<Integer> seatIds) {
        if (seatIds == null || seatIds.isEmpty()) {
            return;
        }
        String placeholders = String.join(",", Collections.nCopies(seatIds.size(), "?"));
        Object[] params = new Object[seatIds.size() + 1];
        params[0] = showtimeId;
        int index = 1;
        for (Integer seatId : seatIds) {
            params[index++] = seatId;
        }
        jdbc.update("DELETE FROM seat_hold WHERE showtime_id = ? AND seat_id IN (" + placeholders + ")", params);
    }
}

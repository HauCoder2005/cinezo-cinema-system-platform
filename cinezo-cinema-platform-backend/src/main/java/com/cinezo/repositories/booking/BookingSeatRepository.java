package com.cinezo.repositories.booking;


import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class BookingSeatRepository {

    private final JdbcTemplate jdbc;

    public BookingSeatRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public boolean isSeatSold(int showtimeId, int seatId) {
        String sql = """
            SELECT COUNT(*) 
            FROM booking_seat bs
            JOIN booking b ON bs.booking_id = b.id
            WHERE b.showtime_id = ? 
            AND bs.seat_id = ?
            AND b.payment_status = 'PAID'
        """;
        try {
            Integer count = jdbc.queryForObject(sql, Integer.class, showtimeId, seatId);
            return count != null && count > 0;
        } catch (Exception e) {
            return false;
        }
    }
}
package com.cinezo.repositories.booking;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import com.cinezo.dtos.booking.BookingAssistantResponse.Concession;

@Repository
public class BookingAssistantRepository {
    private final JdbcTemplate db;

    public BookingAssistantRepository(JdbcTemplate db) { this.db = db; }

    public record Header(int bookingId, String bookingCode, String paymentStatus, String movieTitle,
            int cinemaId, String cinemaName, String roomName, LocalDateTime startTime,
            BigDecimal totalPrice, LocalDateTime createdAt, String customerName) {}

    public Header findByCode(String code, Integer cinemaId) {
        String sql = """
                SELECT b.id, b.booking_code, b.payment_status, b.total_price, b.created_at,
                       m.title, c.id AS cinema_id, c.name AS cinema_name, r.name AS room_name,
                       s.start_time, u.full_name AS customer_name
                FROM booking b
                JOIN showtime s ON s.id = b.showtime_id
                JOIN movie m ON m.id = s.movie_id
                JOIN room r ON r.id = s.room_id
                JOIN cinema c ON c.id = r.cinema_id
                LEFT JOIN "user" u ON u.id = b.user_id
                WHERE b.booking_code = ?
                """;
        List<Object> params = new ArrayList<>(List.of(code));
        if (cinemaId != null) {
            sql += " AND c.id = ?";
            params.add(cinemaId);
        }
        var rows = db.query(sql, (rs, n) -> new Header(rs.getInt("id"), rs.getString("booking_code"),
                rs.getString("payment_status"), rs.getString("title"), rs.getInt("cinema_id"),
                rs.getString("cinema_name"), rs.getString("room_name"),
                rs.getObject("start_time", LocalDateTime.class), rs.getBigDecimal("total_price"),
                rs.getObject("created_at", LocalDateTime.class), rs.getString("customer_name")), params.toArray());
        return rows.isEmpty() ? null : rows.get(0);
    }

    public List<String> findSeats(int bookingId) {
        return db.query("""
                SELECT s.seat_code FROM booking_seat bs JOIN seat s ON s.id = bs.seat_id
                WHERE bs.booking_id = ? ORDER BY s.seat_code
                """, (rs, n) -> rs.getString("seat_code"), bookingId);
    }

    public List<Concession> findConcessions(int bookingId) {
        return db.query("""
                SELECT COALESCE(c.name, p.name, 'Bắp nước') AS name, bc.quantity, bc.price
                FROM booking_concession bc
                LEFT JOIN combo c ON c.id = bc.combo_id
                LEFT JOIN product p ON p.id = bc.product_id
                WHERE bc.booking_id = ? ORDER BY bc.id
                """, (rs, n) -> new Concession(rs.getString("name"), rs.getInt("quantity"),
                        rs.getBigDecimal("price")), bookingId);
    }
}

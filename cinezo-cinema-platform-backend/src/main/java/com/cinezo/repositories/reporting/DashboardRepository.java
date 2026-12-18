package com.cinezo.repositories.reporting;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.Date;
import java.sql.Timestamp;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

import org.springframework.dao.EmptyResultDataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import com.cinezo.models.AuditLog;

@Repository
public class DashboardRepository {

    private final JdbcTemplate db;

    public DashboardRepository(JdbcTemplate db) {
        this.db = db;
    }

    public record OccupancyRow(int movieId, String title, long totalShowtimes,
            long totalCapacity, long soldSeats) {}

    public String findCinemaName(int cinemaId) {
        try {
            return db.queryForObject("SELECT name FROM cinema WHERE id = ?", String.class, cinemaId);
        } catch (EmptyResultDataAccessException ex) {
            return null;
        }
    }

    public List<OccupancyRow> findOccupancy(LocalDate startDate, LocalDate endDate, Integer cinemaId) {
        String sql = """
            WITH room_capacity AS (
                SELECT room_id, COUNT(*) AS capacity FROM seat GROUP BY room_id
            ), paid_seats AS (
                SELECT b.showtime_id, COUNT(bs.id) AS sold_seats
                FROM booking b JOIN booking_seat bs ON bs.booking_id = b.id
                WHERE b.payment_status = 'PAID' AND b.paid_at IS NOT NULL
                GROUP BY b.showtime_id
            )
            SELECT m.id AS movie_id, m.title, COUNT(s.id) AS total_showtimes,
                   COALESCE(SUM(rc.capacity), 0) AS total_capacity,
                   COALESCE(SUM(ps.sold_seats), 0) AS sold_seats
            FROM showtime s
            JOIN room r ON r.id = s.room_id
            JOIN movie m ON m.id = s.movie_id
            LEFT JOIN room_capacity rc ON rc.room_id = r.id
            LEFT JOIN paid_seats ps ON ps.showtime_id = s.id
            WHERE s.start_time >= ? AND s.start_time < ?
              AND (s.status IS NULL OR s.status <> 'CANCELLED')
            """;
        List<Object> params = new ArrayList<>(List.of(startDate.atStartOfDay(), endDate.plusDays(1).atStartOfDay()));
        if (cinemaId != null) {
            sql += " AND r.cinema_id = ?";
            params.add(cinemaId);
        }
        sql += " GROUP BY m.id, m.title";
        return db.query(sql, (rs, n) -> new OccupancyRow(rs.getInt("movie_id"), rs.getString("title"),
                rs.getLong("total_showtimes"), rs.getLong("total_capacity"), rs.getLong("sold_seats")),
                params.toArray());
    }

    public boolean insertAuditLog(AuditLog item) {
        String sql = """
            INSERT INTO audit_log
            (user_id, action, resource_id, resource_type, details, ip_address, user_agent, created_at)
            VALUES (?, ?, ?, ?, CAST(? AS jsonb), ?, ?, ?)
            """;

        LocalDateTime createdAt = item.getCreatedAt() == null
            ? LocalDateTime.now()
            : item.getCreatedAt();

        int rows = db.update(
            sql,
            item.getUserId(),
            item.getAction(),
            (item.getResourceId() == null || item.getResourceId().isBlank()) ? null : item.getResourceId(),
            item.getResourceType(),
            item.getDetails(),
            item.getIpAddress(),
            item.getUserAgent(),
            Timestamp.valueOf(createdAt)
        );

        return rows > 0;
    }

    public Integer findCinemaIdByEmail(String email) {
        String sql = """
            SELECT cinema_id
            FROM "user"
            WHERE email = ?
            LIMIT 1
            """;

        try {
            return db.queryForObject(sql, Integer.class, email);
        } catch (EmptyResultDataAccessException e) {
            return null;
        }
    }

    public RevenueSummaryRow findRevenueSummary(
        LocalDate startDate,
        LocalDate endDate,
        Integer cinemaId,
        Integer movieId
    ) {
        RevenueFilter paidFilter = buildRevenueFilter(startDate, endDate, cinemaId, movieId);

        String paidSql = """
            SELECT
                COALESCE(SUM(bs.seat_price), 0) AS total_revenue,
                COUNT(bs.id) AS total_tickets_sold,
                COUNT(DISTINCT b.id) AS total_paid_bookings
            FROM booking b
            JOIN booking_seat bs ON bs.booking_id = b.id
            JOIN showtime s ON s.id = b.showtime_id
            JOIN room r ON r.id = s.room_id
            JOIN cinema c ON c.id = r.cinema_id
            JOIN movie m ON m.id = s.movie_id
            WHERE b.payment_status = 'PAID'
              AND b.paid_at IS NOT NULL
              AND (s.status IS NULL OR s.status <> 'CANCELLED')
            """ + paidFilter.getSql();

        RevenueSummaryRow summary = db.queryForObject(paidSql, (rs, rowNum) -> new RevenueSummaryRow(
            safe(rs.getBigDecimal("total_revenue")),
            rs.getLong("total_tickets_sold"),
            rs.getLong("total_paid_bookings"),
            0,
            0
        ), paidFilter.getParams().toArray());

        long totalMovies = countMoviesInScope(cinemaId, movieId);
        long totalCinemas = countCinemasInScope(cinemaId, movieId);

        if (summary == null) {
            return new RevenueSummaryRow(BigDecimal.ZERO, 0, 0, totalMovies, totalCinemas);
        }

        return new RevenueSummaryRow(
            summary.getTotalRevenue(),
            summary.getTotalTicketsSold(),
            summary.getTotalPaidBookings(),
            totalMovies,
            totalCinemas
        );
    }

    public List<DailyRevenueRow> findDailyRevenue(
        LocalDate startDate,
        LocalDate endDate,
        Integer cinemaId,
        Integer movieId
    ) {
        RevenueFilter filter = buildRevenueFilter(startDate, endDate, cinemaId, movieId);

        String sql = """
            SELECT
                CAST(b.paid_at AS DATE) AS revenue_date,
                COALESCE(SUM(bs.seat_price), 0) AS total_revenue,
                COUNT(bs.id) AS total_tickets_sold,
                COUNT(DISTINCT b.id) AS total_paid_bookings
            FROM booking b
            JOIN booking_seat bs ON bs.booking_id = b.id
            JOIN showtime s ON s.id = b.showtime_id
            JOIN room r ON r.id = s.room_id
            JOIN cinema c ON c.id = r.cinema_id
            JOIN movie m ON m.id = s.movie_id
            WHERE b.payment_status = 'PAID'
              AND b.paid_at IS NOT NULL
              AND (s.status IS NULL OR s.status <> 'CANCELLED')
            """ + filter.getSql() + """
            GROUP BY CAST(b.paid_at AS DATE)
            ORDER BY revenue_date ASC
            """;

        return db.query(sql, (rs, rowNum) -> {
            Date revenueDate = rs.getDate("revenue_date");
            return new DailyRevenueRow(
                revenueDate != null ? revenueDate.toLocalDate() : null,
                safe(rs.getBigDecimal("total_revenue")),
                rs.getLong("total_tickets_sold"),
                rs.getLong("total_paid_bookings")
            );
        }, filter.getParams().toArray());
    }

    public List<MovieRevenueRankingRow> findMovieRevenueRanking(
        LocalDate startDate,
        LocalDate endDate,
        Integer cinemaId,
        Integer movieId
    ) {
        StringBuilder sql = new StringBuilder("""
            SELECT
                m.id AS movie_id,
                m.title AS movie_title,
                m.poster_url AS poster_url,
                COALESCE(SUM(bs.seat_price), 0) AS total_revenue,
                COUNT(bs.id) AS total_tickets_sold,
                COUNT(DISTINCT b.id) AS total_paid_bookings
            FROM movie m
            JOIN showtime s
                ON s.movie_id = m.id
               AND (s.status IS NULL OR s.status <> 'CANCELLED')
            JOIN room r
                ON r.id = s.room_id
            JOIN cinema c
                ON c.id = r.cinema_id
            LEFT JOIN booking b
                ON b.showtime_id = s.id
               AND b.payment_status = 'PAID'
               AND b.paid_at IS NOT NULL
            LEFT JOIN booking_seat bs
                ON bs.booking_id = b.id
            WHERE 1=1
            """);

        List<Object> params = new ArrayList<>();

        if (startDate != null) {
            sql.append(" AND (b.id IS NULL OR CAST(b.paid_at AS DATE) >= ?) ");
            params.add(startDate);
        }

        if (endDate != null) {
            sql.append(" AND (b.id IS NULL OR CAST(b.paid_at AS DATE) <= ?) ");
            params.add(endDate);
        }

        if (cinemaId != null) {
            sql.append(" AND c.id = ? ");
            params.add(cinemaId);
        }

        if (movieId != null) {
            sql.append(" AND m.id = ? ");
            params.add(movieId);
        }

        sql.append("""
            GROUP BY m.id, m.title, m.poster_url
            ORDER BY total_revenue ASC, total_tickets_sold ASC, m.title ASC
            """);

        return db.query(sql.toString(), (rs, rowNum) -> new MovieRevenueRankingRow(
            rs.getInt("movie_id"),
            rs.getString("movie_title"),
            rs.getString("poster_url"),
            safe(rs.getBigDecimal("total_revenue")),
            rs.getLong("total_tickets_sold"),
            rs.getLong("total_paid_bookings")
        ), params.toArray());
    }

    public List<CinemaRevenueRankingRow> findCinemaRevenueRanking(
        LocalDate startDate,
        LocalDate endDate,
        Integer cinemaId,
        Integer movieId
    ) {
        StringBuilder sql = new StringBuilder("""
            SELECT
                c.id AS cinema_id,
                c.name AS cinema_name,
                c.image_url AS cinema_image_url,
                COALESCE(SUM(bs.seat_price), 0) AS total_revenue,
                COUNT(bs.id) AS total_tickets_sold,
                COUNT(DISTINCT b.id) AS total_paid_bookings
            FROM cinema c
            LEFT JOIN room r
                ON r.cinema_id = c.id
            LEFT JOIN showtime s
                ON s.room_id = r.id
               AND (s.status IS NULL OR s.status <> 'CANCELLED')
            """);

        List<Object> params = new ArrayList<>();

        if (movieId != null) {
            sql.append(" AND s.movie_id = ? ");
            params.add(movieId);
        }

        sql.append("""
            LEFT JOIN booking b
                ON b.showtime_id = s.id
               AND b.payment_status = 'PAID'
               AND b.paid_at IS NOT NULL
            """);

        if (startDate != null) {
            sql.append(" AND CAST(b.paid_at AS DATE) >= ? ");
            params.add(startDate);
        }

        if (endDate != null) {
            sql.append(" AND CAST(b.paid_at AS DATE) <= ? ");
            params.add(endDate);
        }

        sql.append("""
            LEFT JOIN booking_seat bs
                ON bs.booking_id = b.id
            WHERE 1=1
            """);

        if (cinemaId != null) {
            sql.append(" AND c.id = ? ");
            params.add(cinemaId);
        }

        sql.append("""
            GROUP BY c.id, c.name, c.image_url
            ORDER BY total_revenue ASC, total_tickets_sold ASC, c.name ASC
            """);

        return db.query(sql.toString(), (rs, rowNum) -> new CinemaRevenueRankingRow(
            rs.getInt("cinema_id"),
            rs.getString("cinema_name"),
            rs.getString("cinema_image_url"),
            safe(rs.getBigDecimal("total_revenue")),
            rs.getLong("total_tickets_sold"),
            rs.getLong("total_paid_bookings")
        ), params.toArray());
    }

    public List<MovieOptionRow> findReportMovieOptions(Integer cinemaId) {
        StringBuilder sql = new StringBuilder();
        List<Object> params = new ArrayList<>();

        if (cinemaId == null) {
            sql.append("""
                SELECT
                    m.id AS movie_id,
                    m.title AS movie_title,
                    m.poster_url AS poster_url
                FROM movie m
                ORDER BY m.title ASC
            """);
        } else {
            sql.append("""
                SELECT DISTINCT
                    m.id AS movie_id,
                    m.title AS movie_title,
                    m.poster_url AS poster_url
                FROM movie m
                JOIN showtime s
                    ON s.movie_id = m.id
                   AND (s.status IS NULL OR s.status <> 'CANCELLED')
                JOIN room r ON r.id = s.room_id
                WHERE r.cinema_id = ?
                ORDER BY m.title ASC
            """);
            params.add(cinemaId);
        }

        return db.query(sql.toString(), (rs, rowNum) -> new MovieOptionRow(
            rs.getInt("movie_id"),
            rs.getString("movie_title"),
            rs.getString("poster_url")
        ), params.toArray());
    }

    private long countMoviesInScope(Integer cinemaId, Integer movieId) {
        StringBuilder sql = new StringBuilder("""
            SELECT COUNT(DISTINCT m.id) AS total_movies
            FROM movie m
            JOIN showtime s
                ON s.movie_id = m.id
               AND (s.status IS NULL OR s.status <> 'CANCELLED')
            JOIN room r
                ON r.id = s.room_id
            JOIN cinema c
                ON c.id = r.cinema_id
            WHERE 1=1
            """);

        List<Object> params = new ArrayList<>();

        if (cinemaId != null) {
            sql.append(" AND c.id = ? ");
            params.add(cinemaId);
        }

        if (movieId != null) {
            sql.append(" AND m.id = ? ");
            params.add(movieId);
        }

        Long count = db.queryForObject(sql.toString(), Long.class, params.toArray());
        return count != null ? count : 0L;
    }

    private long countCinemasInScope(Integer cinemaId, Integer movieId) {
        StringBuilder sql = new StringBuilder("""
            SELECT COUNT(DISTINCT c.id) AS total_cinemas
            FROM cinema c
            JOIN room r
                ON r.cinema_id = c.id
            JOIN showtime s
                ON s.room_id = r.id
               AND (s.status IS NULL OR s.status <> 'CANCELLED')
            JOIN movie m
                ON m.id = s.movie_id
            WHERE 1=1
            """);

        List<Object> params = new ArrayList<>();

        if (cinemaId != null) {
            sql.append(" AND c.id = ? ");
            params.add(cinemaId);
        }

        if (movieId != null) {
            sql.append(" AND m.id = ? ");
            params.add(movieId);
        }

        Long count = db.queryForObject(sql.toString(), Long.class, params.toArray());
        return count != null ? count : 0L;
    }

    private RevenueFilter buildRevenueFilter(
        LocalDate startDate,
        LocalDate endDate,
        Integer cinemaId,
        Integer movieId
    ) {
        StringBuilder sql = new StringBuilder();
        List<Object> params = new ArrayList<>();

        if (startDate != null) {
            sql.append(" AND CAST(b.paid_at AS DATE) >= ? ");
            params.add(startDate);
        }

        if (endDate != null) {
            sql.append(" AND CAST(b.paid_at AS DATE) <= ? ");
            params.add(endDate);
        }

        if (cinemaId != null) {
            sql.append(" AND c.id = ? ");
            params.add(cinemaId);
        }

        if (movieId != null) {
            sql.append(" AND m.id = ? ");
            params.add(movieId);
        }

        return new RevenueFilter(sql.toString(), params);
    }

    private BigDecimal safe(BigDecimal value) {
        return value == null ? BigDecimal.ZERO : value;
    }

    public static BigDecimal calcPercent(BigDecimal part, BigDecimal total) {
        if (part == null || total == null || total.compareTo(BigDecimal.ZERO) <= 0) {
            return BigDecimal.ZERO;
        }

        return part.multiply(BigDecimal.valueOf(100))
            .divide(total, 2, RoundingMode.HALF_UP);
    }

    public static class RevenueSummaryRow {
        private final BigDecimal totalRevenue;
        private final long totalTicketsSold;
        private final long totalPaidBookings;
        private final long totalMovies;
        private final long totalCinemas;

        public RevenueSummaryRow(
            BigDecimal totalRevenue,
            long totalTicketsSold,
            long totalPaidBookings,
            long totalMovies,
            long totalCinemas
        ) {
            this.totalRevenue = totalRevenue;
            this.totalTicketsSold = totalTicketsSold;
            this.totalPaidBookings = totalPaidBookings;
            this.totalMovies = totalMovies;
            this.totalCinemas = totalCinemas;
        }

        public BigDecimal getTotalRevenue() {
            return totalRevenue;
        }

        public long getTotalTicketsSold() {
            return totalTicketsSold;
        }

        public long getTotalPaidBookings() {
            return totalPaidBookings;
        }

        public long getTotalMovies() {
            return totalMovies;
        }

        public long getTotalCinemas() {
            return totalCinemas;
        }
    }

    public static class DailyRevenueRow {
        private final LocalDate date;
        private final BigDecimal totalRevenue;
        private final long totalTicketsSold;
        private final long totalPaidBookings;

        public DailyRevenueRow(
            LocalDate date,
            BigDecimal totalRevenue,
            long totalTicketsSold,
            long totalPaidBookings
        ) {
            this.date = date;
            this.totalRevenue = totalRevenue;
            this.totalTicketsSold = totalTicketsSold;
            this.totalPaidBookings = totalPaidBookings;
        }

        public LocalDate getDate() {
            return date;
        }

        public BigDecimal getTotalRevenue() {
            return totalRevenue;
        }

        public long getTotalTicketsSold() {
            return totalTicketsSold;
        }

        public long getTotalPaidBookings() {
            return totalPaidBookings;
        }
    }

    public static class MovieRevenueRankingRow {
        private final Integer movieId;
        private final String movieTitle;
        private final String posterUrl;
        private final BigDecimal totalRevenue;
        private final long totalTicketsSold;
        private final long totalPaidBookings;

        public MovieRevenueRankingRow(
            Integer movieId,
            String movieTitle,
            String posterUrl,
            BigDecimal totalRevenue,
            long totalTicketsSold,
            long totalPaidBookings
        ) {
            this.movieId = movieId;
            this.movieTitle = movieTitle;
            this.posterUrl = posterUrl;
            this.totalRevenue = totalRevenue;
            this.totalTicketsSold = totalTicketsSold;
            this.totalPaidBookings = totalPaidBookings;
        }

        public Integer getMovieId() {
            return movieId;
        }

        public String getMovieTitle() {
            return movieTitle;
        }

        public String getPosterUrl() {
            return posterUrl;
        }

        public BigDecimal getTotalRevenue() {
            return totalRevenue;
        }

        public long getTotalTicketsSold() {
            return totalTicketsSold;
        }

        public long getTotalPaidBookings() {
            return totalPaidBookings;
        }
    }

    public static class CinemaRevenueRankingRow {
        private final Integer cinemaId;
        private final String cinemaName;
        private final String cinemaImageUrl;
        private final BigDecimal totalRevenue;
        private final long totalTicketsSold;
        private final long totalPaidBookings;

        public CinemaRevenueRankingRow(
            Integer cinemaId,
            String cinemaName,
            String cinemaImageUrl,
            BigDecimal totalRevenue,
            long totalTicketsSold,
            long totalPaidBookings
        ) {
            this.cinemaId = cinemaId;
            this.cinemaName = cinemaName;
            this.cinemaImageUrl = cinemaImageUrl;
            this.totalRevenue = totalRevenue;
            this.totalTicketsSold = totalTicketsSold;
            this.totalPaidBookings = totalPaidBookings;
        }

        public Integer getCinemaId() {
            return cinemaId;
        }

        public String getCinemaName() {
            return cinemaName;
        }

        public String getCinemaImageUrl() {
            return cinemaImageUrl;
        }

        public BigDecimal getTotalRevenue() {
            return totalRevenue;
        }

        public long getTotalTicketsSold() {
            return totalTicketsSold;
        }

        public long getTotalPaidBookings() {
            return totalPaidBookings;
        }
    }

    public static class MovieOptionRow {
        private final Integer movieId;
        private final String movieTitle;
        private final String posterUrl;

        public MovieOptionRow(Integer movieId, String movieTitle, String posterUrl) {
            this.movieId = movieId;
            this.movieTitle = movieTitle;
            this.posterUrl = posterUrl;
        }

        public Integer getMovieId() {
            return movieId;
        }

        public String getMovieTitle() {
            return movieTitle;
        }

        public String getPosterUrl() {
            return posterUrl;
        }
    }

    private static class RevenueFilter {
        private final String sql;
        private final List<Object> params;

        public RevenueFilter(String sql, List<Object> params) {
            this.sql = sql;
            this.params = params;
        }

        public String getSql() {
            return sql;
        }

        public List<Object> getParams() {
            return params;
        }
    }
}
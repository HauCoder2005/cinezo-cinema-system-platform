package com.cinezo.repositories.reporting;

import com.cinezo.dtos.reporting.BusinessReports.*;
import com.cinezo.helpers.WeekdayBaselineForecaster.Observation;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Repository
public class BusinessReportRepository {
    private final JdbcTemplate db;

    public BusinessReportRepository(JdbcTemplate db) {
        this.db = db;
    }

    private static final String PAID =
            """
            FROM booking b JOIN showtime s ON s.id=b.showtime_id JOIN room r ON r.id=s.room_id
            WHERE b.payment_status='PAID' AND b.paid_at IS NOT NULL
            AND (s.status IS NULL OR s.status<>'CANCELLED') AND b.paid_at>=? AND b.paid_at<?
            """;

    private record Filter(String sql, Object[] args) {}

    private Filter filter(
            String sql, LocalDate start, LocalDate end, Integer cinema, Integer movie) {
        var args =
                new ArrayList<Object>(
                        List.of(start.atStartOfDay(), end.plusDays(1).atStartOfDay()));
        if (cinema != null) {
            sql += " AND r.cinema_id=?";
            args.add(cinema);
        }
        if (movie != null) {
            sql += " AND s.movie_id=?";
            args.add(movie);
        }
        return new Filter(sql, args.toArray());
    }

    public record PaidTotals(
            long bookings, long promoted, BigDecimal discount, BigDecimal gross, BigDecimal net) {}

    public PaidTotals totals(LocalDate start, LocalDate end, Integer cinema, Integer movie) {
        var f = filter(PAID, start, end, cinema, movie);
        return db.queryForObject(
                """
                SELECT COUNT(*) AS bookings, COALESCE(SUM(CASE WHEN b.voucher_id IS NOT NULL THEN 1 ELSE 0 END),0) AS promoted,
                COALESCE(SUM(b.discount_amount),0) AS discount,
                COALESCE(SUM(b.total_price+COALESCE(b.discount_amount,0)),0) AS gross,
                COALESCE(SUM(b.total_price),0) AS net
                """
                        + f.sql(),
                (rs, n) ->
                        new PaidTotals(
                                rs.getLong("bookings"),
                                rs.getLong("promoted"),
                                rs.getBigDecimal("discount"),
                                rs.getBigDecimal("gross"),
                                rs.getBigDecimal("net")),
                f.args());
    }

    public List<Promotion> promotions(LocalDate start, LocalDate end, Integer cinema, String code) {
        var f = filter(PAID, start, end, cinema, null);
        var args = new ArrayList<Object>(List.of(f.args()));
        String sql =
                """
                SELECT v.code, COUNT(*) AS uses, COALESCE(SUM(b.discount_amount),0) AS discount,
                SUM(b.total_price+COALESCE(b.discount_amount,0)) AS gross, SUM(b.total_price) AS net
                """
                        + f.sql()
                                .replace(
                                        "WHERE b.payment_status",
                                        "JOIN voucher v ON v.id=b.voucher_id WHERE"
                                            + " b.payment_status");
        if (code != null) {
            sql += " AND v.code=?";
            args.add(code);
        }
        return db.query(
                sql + " GROUP BY v.code ORDER BY uses DESC, v.code",
                (rs, n) ->
                        new Promotion(
                                rs.getString("code"),
                                rs.getLong("uses"),
                                rs.getBigDecimal("discount"),
                                rs.getBigDecimal("gross"),
                                rs.getBigDecimal("net")),
                args.toArray());
    }

    public List<Observation> dailyNet(LocalDate start, LocalDate end, Integer cinema) {
        var f = filter(PAID, start, end, cinema, null);
        return db.query(
                "SELECT CAST(b.paid_at AS date) AS report_day, SUM(b.total_price) AS amount "
                        + f.sql()
                        + " GROUP BY CAST(b.paid_at AS date) ORDER BY report_day",
                (rs, n) ->
                        new Observation(
                                rs.getObject("report_day", LocalDate.class),
                                rs.getBigDecimal("amount")),
                f.args());
    }

    public record ShowSample(
            int movieId, String title, LocalDateTime start, long capacity, long tickets) {}

    public List<ShowSample> samples(LocalDate start, LocalDate end, Integer cinema, Integer movie) {
        var f =
                filter(
                        """
                        FROM showtime s JOIN room r ON r.id=s.room_id JOIN movie m ON m.id=s.movie_id
                        LEFT JOIN (SELECT room_id,COUNT(*) AS capacity FROM seat GROUP BY room_id) cap ON cap.room_id=r.id
                        LEFT JOIN (SELECT b.showtime_id,COUNT(bs.id) AS tickets FROM booking b
                            JOIN booking_seat bs ON bs.booking_id=b.id WHERE b.payment_status='PAID' AND b.paid_at IS NOT NULL
                            GROUP BY b.showtime_id) sold ON sold.showtime_id=s.id
                        WHERE (s.status IS NULL OR s.status<>'CANCELLED') AND s.start_time>=? AND s.start_time<?
                        """,
                        start,
                        end,
                        cinema,
                        movie);
        return db.query(
                "SELECT m.id,m.title,s.start_time,COALESCE(cap.capacity,0) AS"
                    + " capacity,COALESCE(sold.tickets,0) AS tickets "
                        + f.sql(),
                (rs, n) ->
                        new ShowSample(
                                rs.getInt("id"),
                                rs.getString("title"),
                                rs.getObject("start_time", LocalDateTime.class),
                                rs.getLong("capacity"),
                                rs.getLong("tickets")),
                f.args());
    }

    public List<Item> concessions(LocalDate start, LocalDate end, Integer cinema) {
        var f = filter(PAID, start, end, cinema, null);
        String sql =
                """
                SELECT CASE WHEN bc.combo_id IS NOT NULL THEN 'COMBO' ELSE 'PRODUCT' END AS kind,
                COALESCE(bc.combo_id,bc.product_id) AS item_id,COALESCE(c.name,p.name,'Bắp nước') AS name,
                SUM(bc.quantity) AS quantity,SUM(bc.price) AS revenue
                """
                        + f.sql()
                                .replace(
                                        "WHERE b.payment_status",
                                        """
                                        JOIN booking_concession bc ON bc.booking_id=b.id LEFT JOIN combo c ON c.id=bc.combo_id
                                        LEFT JOIN product p ON p.id=bc.product_id WHERE b.payment_status
                                        """);
        return db.query(
                sql
                        + " GROUP BY"
                        + " kind,COALESCE(bc.combo_id,bc.product_id),COALESCE(c.name,p.name,'Bắp"
                        + " nước') ORDER BY revenue DESC,item_id",
                (rs, n) ->
                        new Item(
                                rs.getString("kind"),
                                rs.getInt("item_id"),
                                rs.getString("name"),
                                rs.getLong("quantity"),
                                rs.getBigDecimal("revenue")),
                f.args());
    }

    public record Orders(long tickets, long concessions) {}

    public Orders orders(LocalDate start, LocalDate end, Integer cinema) {
        var f = filter(PAID, start, end, cinema, null);
        return db.queryForObject(
                """
                SELECT COUNT(*) AS tickets,COALESCE(SUM(CASE WHEN EXISTS
                (SELECT 1 FROM booking_concession bc WHERE bc.booking_id=b.id) THEN 1 ELSE 0 END),0) AS concessions
                """
                        + f.sql()
                        + " AND EXISTS (SELECT 1 FROM booking_seat bs WHERE bs.booking_id=b.id)",
                (rs, n) -> new Orders(rs.getLong("tickets"), rs.getLong("concessions")),
                f.args());
    }

    public List<Trending> trending(LocalDate today, int limit) {
        var f = filter(PAID, today.minusDays(6), today, null, null);
        return db.query(
                "SELECT m.id,m.title,m.poster_url,m.status,COUNT(bs.id) AS sold "
                        + f.sql()
                                .replace(
                                        "WHERE b.payment_status",
                                        "JOIN movie m ON m.id=s.movie_id JOIN booking_seat bs ON"
                                            + " bs.booking_id=b.id WHERE b.payment_status")
                        + " GROUP BY m.id,m.title,m.poster_url,m.status ORDER BY sold DESC,m.id"
                        + " LIMIT ?",
                (rs, n) ->
                        new Trending(
                                n + 1,
                                rs.getInt("id"),
                                rs.getString("title"),
                                rs.getString("poster_url"),
                                rs.getString("status")),
                f.args()[0],
                f.args()[1],
                limit);
    }

    public MovieFacts movie(int id) {
        var rows =
                db.query(
                        "SELECT"
                            + " id,title,genre,duration_minutes,agerating,description,release_date,status"
                            + " FROM movie WHERE id=?",
                        (rs, n) ->
                                new MovieFacts(
                                        rs.getInt("id"),
                                        rs.getString("title"),
                                        rs.getString("genre"),
                                        rs.getInt("duration_minutes"),
                                        rs.getString("agerating"),
                                        rs.getString("description"),
                                        rs.getObject("release_date", LocalDate.class),
                                        rs.getString("status")),
                        id);
        return rows.isEmpty() ? null : rows.getFirst();
    }

    public List<ActivePromotion> activePromotions(LocalDateTime now) {
        return db.query(
                """
                SELECT code,description,discount_type,discount_value FROM voucher
                WHERE (start_at IS NULL OR start_at<=?) AND (end_at IS NULL OR end_at>=?)
                AND (usage_limit=0 OR usage_limit IS NULL OR used_count<usage_limit) ORDER BY code
                """,
                (rs, n) ->
                        new ActivePromotion(
                                rs.getString("code"),
                                rs.getString("description"),
                                rs.getString("discount_type"),
                                rs.getBigDecimal("discount_value")),
                now,
                now);
    }

    public long tickets(LocalDate start, LocalDate end, Integer cinema, int movie) {
        var f = filter(PAID, start, end, cinema, movie);
        return db.queryForObject(
                "SELECT COUNT(bs.id) "
                        + f.sql()
                                .replace(
                                        "WHERE b.payment_status",
                                        "JOIN booking_seat bs ON bs.booking_id=b.id WHERE"
                                            + " b.payment_status"),
                Long.class,
                f.args());
    }

    public long upcoming(Integer cinema, int movie, LocalDateTime now) {
        String sql =
                "SELECT COUNT(*) FROM showtime s JOIN room r ON r.id=s.room_id WHERE s.movie_id=?"
                    + " AND s.start_time>=? AND (s.status IS NULL OR s.status<>'CANCELLED')";
        return cinema == null
                ? db.queryForObject(sql, Long.class, movie, now)
                : db.queryForObject(sql + " AND r.cinema_id=?", Long.class, movie, now, cinema);
    }
}

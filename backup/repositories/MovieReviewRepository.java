package CinemaBooking.Group2.repositories;

import java.sql.PreparedStatement;
import java.sql.Statement;
import java.util.List;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Repository;

import CinemaBooking.Group2.dtos.movie_review.admin.MovieReviewDtos;
import CinemaBooking.Group2.dtos.movie_review.client.MovieReviewClientDtos;

@Repository
public class MovieReviewRepository {

    private final JdbcTemplate db;

    public MovieReviewRepository(JdbcTemplate db) {
        this.db = db;
    }

    /**
     * Điều kiện đủ để user được review:
     * - booking thuộc user
     * - booking gắn với showtime của đúng movie
     * - booking đã thanh toán thành công
     * - booking có thời điểm paid_at
     * - có ghế trong booking_seat
     * - showtime đã kết thúc
     */
    private static final String ELIGIBLE_REVIEW_SUBQUERY =
        "SELECT 1 " +
        "FROM booking b " +
        "JOIN showtime st ON st.id = b.showtime_id " +
        "WHERE b.user_id = ? " +
        "  AND st.movie_id = ? " +
        "  AND b.payment_status = 'PAID' " +
        "  AND b.paid_at IS NOT NULL " +
        "  AND EXISTS ( " +
        "    SELECT 1 " +
        "    FROM booking_seat bs " +
        "    WHERE bs.booking_id = b.id " +
        "  ) " +
        "  AND st.end_time IS NOT NULL " +
        "  AND st.end_time <= NOW() " +
        "LIMIT 1";

    public List<MovieReviewDtos> getAllReview() {
        String sql =
            "SELECT " +
            "  u.email, u.full_name, " +
            "  m.title, m.short_description, m.duration_minutes, m.genre, " +
            "  mr.id AS review_id, mr.rating, mr.comment, mr.created_at " +
            "FROM movie_review AS mr " +
            "JOIN movie AS m ON m.id = mr.movie_id " +
            "JOIN `user` AS u ON u.id = mr.user_id " +
            "ORDER BY mr.created_at DESC, mr.id DESC";

        return db.query(sql, (rs, rowNum) -> {
            MovieReviewDtos dto = new MovieReviewDtos();
            dto.setEmail(rs.getString("email"));
            dto.setFull_name(rs.getString("full_name"));
            dto.setTitle(rs.getString("title"));
            dto.setShort_description(rs.getString("short_description"));
            dto.setDuration_minutes(rs.getInt("duration_minutes"));
            dto.setGenre(rs.getString("genre"));
            dto.setId(rs.getInt("review_id"));
            dto.setRating(rs.getString("rating"));
            dto.setComment(rs.getString("comment"));
            dto.setCreated_at(rs.getTimestamp("created_at"));
            return dto;
        });
    }

    public long countByRoleId() {
        String sql =
            "SELECT COUNT(*) " +
            "FROM movie_review mr " +
            "JOIN `user` u ON u.id = mr.user_id " +
            "WHERE u.role_id = 2";

        Long count = db.queryForObject(sql, Long.class);
        return count != null ? count : 0L;
    }

    public List<MovieReviewClientDtos> getAllRating(int limit, int offset) {
        String sql =
            "SELECT mr.*, u.full_name, u.role_id " +
            "FROM movie_review AS mr " +
            "JOIN `user` AS u ON u.id = mr.user_id " +
            "WHERE u.role_id = 2 " +
            "  AND mr.is_hidden = 0 " +
            "ORDER BY mr.created_at DESC, mr.id DESC " +
            "LIMIT ? OFFSET ?";

        return db.query(sql, (rs, rowNum) -> {
            MovieReviewClientDtos dto = new MovieReviewClientDtos();
            dto.setId(rs.getInt("id"));
            dto.setUserId(rs.getInt("user_id"));
            dto.setMovieId(rs.getInt("movie_id"));
            dto.setRating(rs.getInt("rating"));
            dto.setComment(rs.getString("comment"));
            dto.setCreatedAt(rs.getTimestamp("created_at"));
            dto.setFull_name(rs.getString("full_name"));
            dto.setRole_id(rs.getInt("role_id"));
            return dto;
        }, limit, offset);
    }

    public float countRatingAverage(int movieId) {
        String sql =
            "SELECT COALESCE(ROUND(AVG(rating), 1), 0) AS avg_rating " +
            "FROM movie_review " +
            "WHERE movie_id = ? AND is_hidden = 0";

        Float avg = db.queryForObject(sql, Float.class, movieId);
        return avg != null ? avg : 0f;
    }

    public boolean existsByUserAndMovie(int userId, int movieId) {
        String sql =
            "SELECT EXISTS ( " +
            "  SELECT 1 " +
            "  FROM movie_review " +
            "  WHERE user_id = ? " +
            "    AND movie_id = ? " +
            "  LIMIT 1 " +
            ") AS existed";

        Boolean existed = db.queryForObject(sql, Boolean.class, userId, movieId);
        return Boolean.TRUE.equals(existed);
    }

    public boolean canReview(int userId, int movieId) {
        String sql =
            "SELECT CASE " +
            "  WHEN EXISTS ( " + ELIGIBLE_REVIEW_SUBQUERY + " ) " +
            "   AND NOT EXISTS ( " +
            "     SELECT 1 " +
            "     FROM movie_review mr " +
            "     WHERE mr.user_id = ? " +
            "       AND mr.movie_id = ? " +
            "     LIMIT 1 " +
            "   ) " +
            "  THEN 1 ELSE 0 " +
            "END AS eligible";

        Integer eligible = db.queryForObject(sql, Integer.class, userId, movieId, userId, movieId);
        return eligible != null && eligible == 1;
    }

    public Integer createReviewAtomic(int userId, int movieId, int rating, String comment) {
        String sql =
            "INSERT INTO movie_review (user_id, movie_id, rating, comment) " +
            "SELECT ?, ?, ?, ? " +
            "FROM DUAL " +
            "WHERE ? BETWEEN 1 AND 5 " +
            "  AND NOT EXISTS ( " +
            "    SELECT 1 " +
            "    FROM movie_review mr " +
            "    WHERE mr.user_id = ? " +
            "      AND mr.movie_id = ? " +
            "    LIMIT 1 " +
            "  ) " +
            "  AND EXISTS ( " + ELIGIBLE_REVIEW_SUBQUERY + " )";

        try {
            KeyHolder keyHolder = new GeneratedKeyHolder();
            int rows = db.update(con -> {
                PreparedStatement ps = con.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS);
                int i = 1;
                ps.setInt(i++, userId);
                ps.setInt(i++, movieId);
                ps.setInt(i++, rating);
                ps.setString(i++, comment);
                ps.setInt(i++, rating);
                ps.setInt(i++, userId);
                ps.setInt(i++, movieId);
                ps.setInt(i++, userId);
                ps.setInt(i++, movieId);
                return ps;
            }, keyHolder);

            if (rows != 1) {
                return null;
            }

            Number key = keyHolder.getKey();
            return key != null ? key.intValue() : null;
        } catch (DataIntegrityViolationException e) {
            return null;
        }
    }

    public MovieReviewDtos findAdminDtoByReviewId(int reviewId) {
        String sql =
            "SELECT " +
            "  u.email, u.full_name, " +
            "  m.title, m.short_description, m.duration_minutes, m.genre, " +
            "  mr.id AS review_id, mr.rating, mr.comment, mr.created_at " +
            "FROM movie_review AS mr " +
            "JOIN movie AS m ON m.id = mr.movie_id " +
            "JOIN `user` AS u ON u.id = mr.user_id " +
            "WHERE mr.id = ? " +
            "LIMIT 1";

        List<MovieReviewDtos> results = db.query(sql, (rs, rowNum) -> {
            MovieReviewDtos dto = new MovieReviewDtos();
            dto.setEmail(rs.getString("email"));
            dto.setFull_name(rs.getString("full_name"));
            dto.setTitle(rs.getString("title"));
            dto.setShort_description(rs.getString("short_description"));
            dto.setDuration_minutes(rs.getInt("duration_minutes"));
            dto.setGenre(rs.getString("genre"));
            dto.setId(rs.getInt("review_id"));
            dto.setRating(rs.getString("rating"));
            dto.setComment(rs.getString("comment"));
            dto.setCreated_at(rs.getTimestamp("created_at"));
            return dto;
        }, reviewId);

        return results.isEmpty() ? null : results.get(0);
    }

    public List<MovieReviewClientDtos> getAllCommnetByMovieId(int movieId, int limit, int offset) {
        if (limit < 1) limit = 20;
        if (offset < 0) offset = 0;

        String sql =
            "SELECT mr.id, mr.user_id, mr.movie_id, u.full_name, mr.rating, mr.comment, mr.created_at " +
            "FROM movie_review mr " +
            "JOIN `user` u ON mr.user_id = u.id " +
            "WHERE mr.movie_id = ? " +
            "  AND mr.is_hidden = 0 " +
            "ORDER BY mr.created_at DESC, mr.id DESC " +
            "LIMIT ? OFFSET ?";

        return db.query(sql, (rs, rowNum) -> {
            MovieReviewClientDtos dto = new MovieReviewClientDtos();
            dto.setId(rs.getInt("id"));
            dto.setUserId(rs.getInt("user_id"));
            dto.setMovieId(rs.getInt("movie_id"));
            dto.setFull_name(rs.getString("full_name"));
            dto.setRating(rs.getInt("rating"));
            dto.setComment(rs.getString("comment"));
            dto.setCreatedAt(rs.getTimestamp("created_at"));
            return dto;
        }, movieId, limit, offset);
    }

    public long countAllCommentByMovieId(int movieId) {
        String sql =
            "SELECT COUNT(*) AS total " +
            "FROM movie_review " +
            "WHERE movie_id = ? " +
            "  AND is_hidden = 0";

        Long total = db.queryForObject(sql, Long.class, movieId);
        return total != null ? total : 0L;
    }
}
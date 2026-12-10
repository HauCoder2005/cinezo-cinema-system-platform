package com.cinezo.repositories.movies;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.util.ArrayList;
import java.util.List;

import org.springframework.dao.EmptyResultDataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import com.cinezo.dtos.movies.movie_review.admin.AdminReviewFilterDto;
import com.cinezo.dtos.movies.movie_review.admin.AdminReviewMovieOptionDto;
import com.cinezo.dtos.movies.movie_review.admin.AdminReviewRowDto;

@Repository
public class MovieReviewAdminRepository {

    private final JdbcTemplate db;

    public MovieReviewAdminRepository(JdbcTemplate db) {
        this.db = db;
    }

    public List<AdminReviewRowDto> findAllReviews(AdminReviewFilterDto filter, int page, int size) {
        if (page < 1) page = 1;
        if (size <= 0) size = 10;

        int offset = (page - 1) * size;

        Integer movieId = filter != null ? filter.getMovieId() : null;
        Integer rating = filter != null ? filter.getRating() : null;
        Boolean hidden = filter != null ? filter.getHidden() : null;
        String keyword = filter != null ? normalize(filter.getKeyword()) : null;

        StringBuilder sql = new StringBuilder();
        sql.append("SELECT ")
           .append("  r.id AS id, ")
           .append("  r.user_id AS user_id, ")
           .append("  u.full_name AS full_name, ")
           .append("  u.email AS email, ")
           .append("  r.movie_id AS movie_id, ")
           .append("  m.title AS movie_title, ")
           .append("  r.rating AS rating, ")
           .append("  r.comment AS comment, ")
           .append("  r.is_hidden AS is_hidden, ")
           .append("  r.created_at AS created_at ")
           .append("FROM movie_review AS r ")
           .append("JOIN movie AS m ON m.id = r.movie_id ")
           .append("JOIN \"user\" AS u ON u.id = r.user_id ")
           .append("WHERE 1=1 ");

        List<Object> params = new ArrayList<>();

        if (movieId != null) {
            sql.append("AND r.movie_id = ? ");
            params.add(movieId);
        }

        if (rating != null) {
            sql.append("AND r.rating = ? ");
            params.add(rating);
        }

        if (hidden != null) {
            sql.append("AND r.is_hidden = ? ");
            params.add(hidden ? 1 : 0);
        }

        if (keyword != null) {
            sql.append("AND (")
               .append("LOWER(COALESCE(u.full_name, '')) LIKE ? ")
               .append("OR LOWER(COALESCE(u.email, '')) LIKE ? ")
               .append("OR LOWER(COALESCE(m.title, '')) LIKE ? ")
               .append("OR LOWER(COALESCE(r.comment, '')) LIKE ?")
               .append(") ");
            String likeValue = "%" + keyword.toLowerCase() + "%";
            params.add(likeValue);
            params.add(likeValue);
            params.add(likeValue);
            params.add(likeValue);
        }

        sql.append("ORDER BY r.created_at DESC, r.id DESC ")
           .append("LIMIT ? OFFSET ?");

        params.add(size);
        params.add(offset);

        return db.query(sql.toString(), (rs, rowNum) -> mapRowSetterStyle(rs), params.toArray());
    }

    public long countAllReviews(AdminReviewFilterDto filter) {
        Integer movieId = filter != null ? filter.getMovieId() : null;
        Integer rating = filter != null ? filter.getRating() : null;
        Boolean hidden = filter != null ? filter.getHidden() : null;
        String keyword = filter != null ? normalize(filter.getKeyword()) : null;

        StringBuilder sql = new StringBuilder();
        sql.append("SELECT COUNT(*) AS total ")
           .append("FROM movie_review r ")
           .append("JOIN \"user\" u ON u.id = r.user_id ")
           .append("JOIN movie m ON m.id = r.movie_id ")
           .append("WHERE 1=1 ");

        List<Object> params = new ArrayList<>();

        if (movieId != null) {
            sql.append("AND r.movie_id = ? ");
            params.add(movieId);
        }

        if (rating != null) {
            sql.append("AND r.rating = ? ");
            params.add(rating);
        }

        if (hidden != null) {
            sql.append("AND r.is_hidden = ? ");
            params.add(hidden ? 1 : 0);
        }

        if (keyword != null) {
            sql.append("AND (")
               .append("LOWER(COALESCE(u.full_name, '')) LIKE ? ")
               .append("OR LOWER(COALESCE(u.email, '')) LIKE ? ")
               .append("OR LOWER(COALESCE(m.title, '')) LIKE ? ")
               .append("OR LOWER(COALESCE(r.comment, '')) LIKE ?")
               .append(") ");
            String likeValue = "%" + keyword.toLowerCase() + "%";
            params.add(likeValue);
            params.add(likeValue);
            params.add(likeValue);
            params.add(likeValue);
        }

        Long total = db.queryForObject(sql.toString(), Long.class, params.toArray());
        return total != null ? total : 0L;
    }

    public List<AdminReviewMovieOptionDto> findMoviesHaveReviews() {
        final String sql =
                "SELECT " +
                " m.id AS movie_id, " +
                " m.title AS movie_title, " +
                " COUNT(r.id) AS review_count, " +
                " COALESCE(AVG(r.rating), 0) AS avg_rating " +
                "FROM movie_review r " +
                "JOIN movie m ON m.id = r.movie_id " +
                "GROUP BY m.id, m.title " +
                "ORDER BY m.title ASC";

        return db.query(sql, (rs, rowNum) -> new AdminReviewMovieOptionDto(
                rs.getInt("movie_id"),
                rs.getString("movie_title"),
                rs.getLong("review_count"),
                rs.getDouble("avg_rating")
        ));
    }

    public Boolean toggleHidden(int reviewId) {
        Boolean current = getHidden(reviewId);
        if (current == null) {
            return null;
        }

        boolean next = !current;
        boolean updated = setHidden(reviewId, next);
        return updated ? next : null;
    }

    public boolean setHidden(int reviewId, boolean hidden) {
        String sql = "UPDATE movie_review SET is_hidden = ? WHERE id = ?";
        return db.update(sql, hidden ? 1 : 0, reviewId) == 1;
    }

    public Boolean getHidden(int reviewId) {
        String sql = "SELECT is_hidden FROM movie_review WHERE id = ?";
        try {
            Integer val = db.queryForObject(sql, Integer.class, reviewId);
            return val != null ? val != 0 : null;
        } catch (EmptyResultDataAccessException e) {
            return null;
        }
    }

    private AdminReviewRowDto mapRowSetterStyle(ResultSet rs) throws SQLException {
        AdminReviewRowDto dto = new AdminReviewRowDto();

        dto.setId(rs.getInt("id"));
        dto.setUserId(rs.getInt("user_id"));
        dto.setUserFullName(rs.getString("full_name"));
        dto.setUserEmail(rs.getString("email"));
        dto.setMovieId(rs.getInt("movie_id"));
        dto.setMovieTitle(rs.getString("movie_title"));
        dto.setRating(rs.getInt("rating"));
        dto.setComment(rs.getString("comment"));

        Timestamp ts = rs.getTimestamp("created_at");
        dto.setCreatedAt(ts == null ? null : ts.toLocalDateTime());

        dto.setHidden(rs.getInt("is_hidden") != 0);
        return dto;
    }

    private String normalize(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
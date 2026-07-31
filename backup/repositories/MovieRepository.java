package CinemaBooking.Group2.repositories;

import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.sql.Types;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

import org.springframework.dao.EmptyResultDataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Repository;

import CinemaBooking.Group2.dtos.movie.MovieMediaDtos;
import CinemaBooking.Group2.dtos.movie.RelatedMovieItemDtos;
import CinemaBooking.Group2.models.Movie;
import CinemaBooking.Group2.models.Movie.MovieGenre;

@Repository
public class MovieRepository {

    private final JdbcTemplate db;

    public MovieRepository(JdbcTemplate db) {
        this.db = db;
    }

    private String effectiveStatusExpr(String alias) {
        String p = (alias == null || alias.isBlank()) ? "" : alias + ".";
        return "CASE " +
               " WHEN " + p + "status = 'ENDED' THEN 'ENDED' " +
               " WHEN " + p + "status = 'HIDDEN' THEN 'HIDDEN' " +
               " WHEN " + p + "end_date IS NOT NULL AND DATE(" + p + "end_date) < CURDATE() THEN 'ENDED' " +
               " WHEN " + p + "release_date IS NOT NULL AND DATE(" + p + "release_date) > CURDATE() THEN 'COMING_SOON' " +
               " WHEN " + p + "release_date IS NOT NULL AND DATE(" + p + "release_date) <= CURDATE() " +
               "      AND (" + p + "end_date IS NULL OR DATE(" + p + "end_date) >= CURDATE()) THEN 'NOW_SHOWING' " +
               " WHEN " + p + "status IS NOT NULL THEN " + p + "status " +
               " ELSE 'COMING_SOON' " +
               "END";
    }

    public List<Movie> getAllMovie(int page, int perPage) {
        if (page < 1) page = 1;
        if (perPage < 1) perPage = 10;

        int offset = (page - 1) * perPage;
        String effectiveStatus = effectiveStatusExpr("m");

        String sql =
            "SELECT " +
            "  m.id, m.title, m.short_description, m.description, m.duration_minutes, " +
            "  m.genre, m.language, m.format, m.director, m.`cast` AS cast, " +
            "  m.poster_url, m.banner_url, m.trailer_url, m.agerating, " +
            "  m.release_date, m.end_date, " +
            "  " + effectiveStatus + " AS status, " +
            "  m.created_at " +
            "FROM movie m " +
            "WHERE (" + effectiveStatus + ") IN ('COMING_SOON', 'NOW_SHOWING') " +
            "ORDER BY " +
            "  CASE (" + effectiveStatus + ") " +
            "    WHEN 'NOW_SHOWING' THEN 0 " +
            "    WHEN 'COMING_SOON' THEN 1 " +
            "    ELSE 2 " +
            "  END, " +
            "  m.created_at DESC, " +
            "  m.id DESC " +
            "LIMIT ? OFFSET ?";

        return db.query(sql, (rs, rowNum) -> mapFullMovie(rs), perPage, offset);
    }

    public long countMoviesAdmin(String keyword, Movie.MovieGenre genre) {
        String q = (keyword == null) ? null : keyword.trim();
        if (q != null && q.isBlank()) q = null;

        boolean hasKeyword = (q != null && !q.isEmpty());

        String sql =
            "SELECT COUNT(*) AS total " +
            "FROM movie " +
            "WHERE 1=1 " +
            (hasKeyword
                ? "  AND ( " +
                  "    title LIKE CONCAT(?, '%') COLLATE utf8mb4_0900_ai_ci " +
                  "  ) "
                : "") +
            (genre != null
                ? "  AND REPLACE(UPPER(genre), '-', '_') = ? "
                : "");

        List<Object> params = new ArrayList<>();
        if (hasKeyword) {
            params.add(q);
        }
        if (genre != null) {
            params.add(genre.name());
        }

        Long total = db.queryForObject(sql, Long.class, params.toArray());
        return total != null ? total : 0L;
    }

    public List<Movie> getAllMovieAdmin(int page, int perPage, String keyword, Movie.MovieGenre genre) {
        if (page < 1) page = 1;
        if (perPage < 1) perPage = 10;

        int offset = (page - 1) * perPage;

        String q = (keyword == null) ? null : keyword.trim();
        boolean hasKeyword = (q != null && !q.isEmpty());
        String effectiveStatus = effectiveStatusExpr("m");

        String sql =
            "SELECT " +
            "  m.id, m.title, m.short_description, m.description, m.duration_minutes, m.genre, m.language, m.format, " +
            "  m.director, m.`cast` AS cast, m.poster_url, m.banner_url, m.trailer_url, m.agerating, " +
            "  m.release_date, m.end_date, " +
            "  " + effectiveStatus + " AS status, " +
            "  m.created_at " +
            "FROM movie m " +
            "WHERE 1=1 " +
            (hasKeyword
                ? "  AND ( " +
                  "    m.title LIKE CONCAT(?, '%') COLLATE utf8mb4_0900_ai_ci " +
                  "  ) "
                : "") +
            (genre != null
                ? "  AND REPLACE(UPPER(m.genre), '-', '_') = ? "
                : "") +
            "ORDER BY m.created_at DESC, m.id DESC " +
            "LIMIT ? OFFSET ?;";

        List<Object> params = new ArrayList<>();
        if (hasKeyword) {
            params.add(q);
        }
        if (genre != null) {
            params.add(genre.name());
        }
        params.add(perPage);
        params.add(offset);

        return db.query(sql, (rs, rowNum) -> {
            Movie movie = new Movie();
            movie.setId(rs.getInt("id"));
            movie.setTitle(rs.getString("title"));
            movie.setShortDescription(rs.getString("short_description"));
            movie.setDescription(rs.getString("description"));
            movie.setDurationMinutes(rs.getInt("duration_minutes"));
            movie.setGenre(parseMovieGenre(rs.getString("genre")));
            movie.setLanguage(rs.getString("language"));
            movie.setFormat(rs.getString("format"));
            movie.setDirector(rs.getString("director"));
            movie.setCast(rs.getString("cast"));
            movie.setPosterUrl(rs.getString("poster_url"));
            movie.setBannerUrl(rs.getString("banner_url"));
            movie.setTrailerUrl(rs.getString("trailer_url"));
            movie.setAgeRating(rs.getString("agerating"));
            movie.setReleaseDate(rs.getTimestamp("release_date"));
            movie.setEndDate(rs.getTimestamp("end_date"));
            movie.setStatus(parseMovieStatus(rs.getString("status")));
            movie.setCreatedAt(rs.getTimestamp("created_at"));
            return movie;
        }, params.toArray());
    }

    public List<Movie> getAllMovieCommingSoon(
            int page,
            int perPage,
            String keyword,
            Movie.MovieGenre genre,
            Movie.MovieStatus status
    ) {
        if (page < 1) page = 1;
        if (perPage < 1) perPage = 10;

        int offset = (page - 1) * perPage;

        String q = (keyword == null) ? null : keyword.trim();
        boolean hasKeyword = (q != null && !q.isEmpty());
        boolean hasStatus = (status != null);

        String effectiveStatus = effectiveStatusExpr("m");

        String sql =
            "SELECT " +
            "  m.id, m.title, m.short_description, m.description, m.duration_minutes, m.genre, m.language, m.format, " +
            "  m.director, m.`cast` AS cast, m.poster_url, m.banner_url, m.trailer_url, m.agerating, " +
            "  m.release_date, m.end_date, " +
            "  " + effectiveStatus + " AS status, " +
            "  m.created_at " +
            "FROM movie m " +
            "WHERE (" + effectiveStatus + ") IN (?, ?) " +
            (hasStatus ? " AND (" + effectiveStatus + ") = ? " : "") +
            (hasKeyword ? " AND ( m.title LIKE CONCAT(?, '%') COLLATE utf8mb4_0900_ai_ci ) " : "") +
            (genre != null ? " AND REPLACE(UPPER(m.genre), '-', '_') = ? " : "") +
            "ORDER BY " +
            " CASE (" + effectiveStatus + ") " +
            "   WHEN 'NOW_SHOWING' THEN 0 " +
            "   WHEN 'COMING_SOON' THEN 1 " +
            "   WHEN 'ENDED' THEN 2 " +
            "   ELSE 3 " +
            " END, " +
            " m.created_at DESC, " +
            " m.id DESC " +
            "LIMIT ? OFFSET ?;";

        List<Object> params = new ArrayList<>();
        params.add(Movie.MovieStatus.COMING_SOON.name());
        params.add(Movie.MovieStatus.NOW_SHOWING.name());
        if (hasStatus) {
            params.add(status.name());
        }
        if (hasKeyword) {
            params.add(q);
        }
        if (genre != null) {
            params.add(genre.name());
        }
        params.add(perPage);
        params.add(offset);

        return db.query(sql, (rs, rowNum) -> {
            Movie movie = new Movie();
            movie.setId(rs.getInt("id"));
            movie.setTitle(rs.getString("title"));
            movie.setShortDescription(rs.getString("short_description"));
            movie.setDescription(rs.getString("description"));
            movie.setDurationMinutes(rs.getInt("duration_minutes"));
            movie.setGenre(parseMovieGenre(rs.getString("genre")));
            movie.setLanguage(rs.getString("language"));
            movie.setFormat(rs.getString("format"));
            movie.setDirector(rs.getString("director"));
            movie.setCast(rs.getString("cast"));
            movie.setPosterUrl(rs.getString("poster_url"));
            movie.setBannerUrl(rs.getString("banner_url"));
            movie.setTrailerUrl(rs.getString("trailer_url"));
            movie.setAgeRating(rs.getString("agerating"));
            movie.setReleaseDate(rs.getTimestamp("release_date"));
            movie.setEndDate(rs.getTimestamp("end_date"));
            movie.setStatus(parseMovieStatus(rs.getString("status")));
            movie.setCreatedAt(rs.getTimestamp("created_at"));
            return movie;
        }, params.toArray());
    }

    public List<Movie> getMoviesComingSoonAndNowShowing() {
        String effectiveStatus = effectiveStatusExpr("m");

        String sql =
            "SELECT " +
            "  m.id, m.title, m.duration_minutes, m.genre, m.poster_url, m.release_date, m.agerating, " +
            "  " + effectiveStatus + " AS status " +
            "FROM movie m " +
            "WHERE (" + effectiveStatus + ") IN ('COMING_SOON', 'NOW_SHOWING') " +
            "ORDER BY " +
            "  CASE (" + effectiveStatus + ") " +
            "    WHEN 'NOW_SHOWING' THEN 0 " +
            "    WHEN 'COMING_SOON' THEN 1 " +
            "    ELSE 2 " +
            "  END, " +
            "  m.created_at DESC, " +
            "  m.id DESC";

        return db.query(sql, (rs, rowNum) -> {
            Movie m = new Movie();
            m.setId(rs.getInt("id"));
            m.setTitle(rs.getString("title"));
            m.setDurationMinutes(rs.getInt("duration_minutes"));
            m.setGenre(parseMovieGenre(rs.getString("genre")));
            m.setPosterUrl(rs.getString("poster_url"));
            m.setReleaseDate(rs.getTimestamp("release_date"));
            m.setAgeRating(rs.getString("agerating"));
            m.setStatus(parseMovieStatus(rs.getString("status")));
            return m;
        });
    }

    public long countMoviesComingSoonNowShowing(
            String keyword,
            Movie.MovieGenre genre,
            Movie.MovieStatus status
    ) {
        String q = (keyword == null) ? null : keyword.trim();
        boolean hasKeyword = (q != null && !q.isEmpty());
        boolean hasStatus = (status != null);

        String effectiveStatus = effectiveStatusExpr("m");

        String sql =
            "SELECT COUNT(*) AS total " +
            "FROM movie m " +
            "WHERE (" + effectiveStatus + ") IN (?, ?) " +
            (hasStatus ? " AND (" + effectiveStatus + ") = ? " : "") +
            (hasKeyword ? " AND m.title LIKE CONCAT(?, '%') COLLATE utf8mb4_0900_ai_ci " : "") +
            (genre != null ? " AND REPLACE(UPPER(m.genre), '-', '_') = ? " : "");

        List<Object> params = new ArrayList<>();
        params.add(Movie.MovieStatus.COMING_SOON.name());
        params.add(Movie.MovieStatus.NOW_SHOWING.name());
        if (hasStatus) {
            params.add(status.name());
        }
        if (hasKeyword) {
            params.add(q);
        }
        if (genre != null) {
            params.add(genre.name());
        }

        Long total = db.queryForObject(sql, Long.class, params.toArray());
        return total != null ? total : 0L;
    }

    public Movie getMovieDetailById(int id) {
        String effectiveStatus = effectiveStatusExpr("m");

        String sql =
            "SELECT " +
            "  m.id, m.title, m.short_description, m.description, m.duration_minutes, " +
            "  m.genre, m.language, m.format, m.director, m.`cast` AS cast, " +
            "  m.poster_url, m.banner_url, m.trailer_url, m.agerating," +
            "  m.release_date, m.end_date, " +
            "  " + effectiveStatus + " AS status, " +
            "  m.created_at " +
            "FROM movie m " +
            "WHERE m.id = ?";

        try {
            return db.queryForObject(sql, (rs, rowNum) -> mapFullMovie(rs), id);
        } catch (EmptyResultDataAccessException e) {
            return null;
        }
    }

    public int createNewMovieReturnId(Movie movie) {
        String sql =
            "INSERT INTO movie " +
            "(title, short_description, description, duration_minutes, genre, language, format, " +
            "director, `cast`, poster_url, banner_url, trailer_url, agerating, release_date, end_date, status) " +
            "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";

        KeyHolder keyHolder = new GeneratedKeyHolder();
        int affected = db.update(con -> {
            PreparedStatement ps = con.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS);
            bindMovieForInsert(ps, movie);
            return ps;
        }, keyHolder);

        if (affected <= 0) return 0;

        Number key = keyHolder.getKey();
        return key != null ? key.intValue() : 0;
    }

    public void updateMovieImages(int movieId, String posterPath, String bannerPath) {
        if ((posterPath == null || posterPath.isBlank()) && (bannerPath == null || bannerPath.isBlank())) {
            return;
        }

        StringBuilder sql = new StringBuilder("UPDATE movie SET ");
        List<Object> params = new ArrayList<>();

        if (posterPath != null && !posterPath.isBlank()) {
            sql.append("poster_url = ?");
            params.add(posterPath);
        }

        if (bannerPath != null && !bannerPath.isBlank()) {
            if (!params.isEmpty()) sql.append(", ");
            sql.append("banner_url = ?");
            params.add(bannerPath);
        }

        sql.append(" WHERE id = ?;");
        params.add(movieId);

        db.update(sql.toString(), params.toArray());
    }

    public boolean deleteMovieById(int id) {
        String sql = "DELETE FROM movie WHERE id = ?";
        return db.update(sql, id) == 1;
    }

    public MovieMediaDtos getMediaPathById(int id) {
        String sql = "SELECT poster_url, banner_url FROM movie WHERE id = ?";
        try {
            return db.queryForObject(sql, (rs, rowNum) -> new MovieMediaDtos(rs.getString("poster_url"), rs.getString("banner_url")), id);
        } catch (EmptyResultDataAccessException e) {
            return null;
        }
    }

    public boolean updateMovieById(int id, Movie movie) {
        String sql =
            "UPDATE movie SET " +
                "title = ?, short_description = ?, description = ?, duration_minutes = ?, " +
                "genre = ?, language = ?, format = ?, director = ?, `cast` = ?, " +
                "poster_url = COALESCE(?, poster_url), " +
                "banner_url = COALESCE(?, banner_url), " +
                "trailer_url = ?, " +
                "agerating = ?, " +
                "release_date = ?, end_date = ?, status = ? " +
            "WHERE id = ?;";

        int affected = db.update(con -> {
            PreparedStatement ps = con.prepareStatement(sql);
            bindMovieForUpdate(ps, id, movie);
            return ps;
        });

        return affected > 0;
    }

    public boolean existsById(int id) {
        String sql = "SELECT 1 FROM movie WHERE id = ? LIMIT 1;";
        List<Integer> list = db.query(sql, (rs, rowNum) -> rs.getInt(1), id);
        return !list.isEmpty();
    }

    public List<RelatedMovieItemDtos> getRelatedMoviesByGenre(String genre, int limit) {
        String effectiveStatus = effectiveStatusExpr("m");

        String sql =
            "SELECT m.id, m.title, m.poster_url, m.duration_minutes, m.genre, " +
            "       " + effectiveStatus + " AS status " +
            "FROM movie m " +
            "WHERE m.genre = ? " +
            "  AND (" + effectiveStatus + ") IN ('NOW_SHOWING','COMING_SOON') " +
            "ORDER BY m.created_at DESC, m.id DESC " +
            "LIMIT ?";

        return db.query(sql, (rs, rowNum) -> {
            Integer durationMinutes = rs.getObject("duration_minutes") == null
                    ? null : ((Number) rs.getObject("duration_minutes")).intValue();

            return new RelatedMovieItemDtos(
                    rs.getInt("id"),
                    rs.getString("title"),
                    rs.getString("poster_url"),
                    durationMinutes,
                    rs.getString("genre"),
                    rs.getString("status")
            );
        }, genre, limit);
    }

    private Movie mapFullMovie(ResultSet rs) throws SQLException {
        Movie movie = new Movie();
        movie.setId(rs.getInt("id"));
        movie.setTitle(rs.getString("title"));
        movie.setShortDescription(rs.getString("short_description"));
        movie.setDescription(rs.getString("description"));
        movie.setDurationMinutes(rs.getInt("duration_minutes"));

        movie.setGenre(parseMovieGenre(rs.getString("genre")));
        movie.setLanguage(rs.getString("language"));
        movie.setFormat(rs.getString("format"));
        movie.setDirector(rs.getString("director"));
        movie.setCast(rs.getString("cast"));
        movie.setPosterUrl(rs.getString("poster_url"));
        movie.setBannerUrl(rs.getString("banner_url"));
        movie.setTrailerUrl(rs.getString("trailer_url"));
        movie.setAgeRating(rs.getString("agerating"));
        movie.setReleaseDate(rs.getDate("release_date"));
        movie.setEndDate(rs.getDate("end_date"));
        movie.setCreatedAt(rs.getTimestamp("created_at"));
        movie.setStatus(parseMovieStatus(rs.getString("status")));
        return movie;
    }

    private Movie.MovieStatus parseMovieStatus(String statusStr) {
        if (statusStr == null || statusStr.isBlank()) return null;
        try {
            return Movie.MovieStatus.valueOf(statusStr.trim());
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    private MovieGenre parseMovieGenre(String raw) {
        if (raw == null || raw.isBlank()) return null;

        String[] parts = raw.split("[,|/]+");

        for (String p : parts) {
            String token = normalizeGenreToken(p);
            if (token == null) continue;

            token = mapGenreAlias(token);

            try {
                return MovieGenre.valueOf(token);
            } catch (IllegalArgumentException ignore) {
            }
        }
        return null;
    }

    private String normalizeGenreToken(String input) {
        if (input == null) return null;
        String s = input.trim();
        if (s.isEmpty()) return null;

        return s.toUpperCase(Locale.ROOT)
                .replace("-", "_")
                .replace(" ", "_");
    }

    private String mapGenreAlias(String token) {
        if (token == null) return null;

        if (token.equals("SCIFI") || token.equals("SCI_FI") || token.equals("SCI__FI")) return "SCI_FI";
        if (token.equals("SCI-FI")) return "SCI_FI";
        if (token.equals("COMING_OF_AGE")) return "COMING_OF_AGE";

        return token;
    }

    private void bindMovieForInsert(PreparedStatement ps, Movie movie) throws SQLException {
        ps.setString(1, movie.getTitle());
        ps.setString(2, movie.getShortDescription());
        ps.setString(3, movie.getDescription());
        ps.setInt(4, movie.getDurationMinutes());

        if (movie.getGenre() != null) ps.setString(5, movie.getGenre().name());
        else ps.setNull(5, Types.VARCHAR);

        ps.setString(6, movie.getLanguage());
        ps.setString(7, movie.getFormat());
        ps.setString(8, movie.getDirector());
        ps.setString(9, movie.getCast());

        ps.setString(10, movie.getPosterUrl());
        ps.setString(11, movie.getBannerUrl());

        if (movie.getTrailerUrl() != null && !movie.getTrailerUrl().isBlank()) {
            ps.setString(12, movie.getTrailerUrl().trim());
        } else {
            ps.setNull(12, Types.VARCHAR);
        }

        if (movie.getAgeRating() != null && !movie.getAgeRating().isBlank()) {
            ps.setString(13, movie.getAgeRating().trim());
        } else {
            ps.setNull(13, Types.VARCHAR);
        }

        if (movie.getReleaseDate() != null) {
            ps.setDate(14, new java.sql.Date(movie.getReleaseDate().getTime()));
        } else {
            ps.setNull(14, Types.DATE);
        }

        if (movie.getEndDate() != null) {
            ps.setDate(15, new java.sql.Date(movie.getEndDate().getTime()));
        } else {
            ps.setNull(15, Types.DATE);
        }

        ps.setString(16,
            movie.getStatus() == null ? Movie.MovieStatus.COMING_SOON.name() : movie.getStatus().name()
        );
    }

    private void bindMovieForUpdate(PreparedStatement ps, int id, Movie movie) {
        try {
            ps.setString(1, movie.getTitle());
            ps.setString(2, movie.getShortDescription());
            ps.setString(3, movie.getDescription());
            ps.setInt(4, movie.getDurationMinutes());

            if (movie.getGenre() != null) ps.setString(5, movie.getGenre().name());
            else ps.setNull(5, Types.VARCHAR);

            ps.setString(6, movie.getLanguage());
            ps.setString(7, movie.getFormat());
            ps.setString(8, movie.getDirector());
            ps.setString(9, movie.getCast());

            if (movie.getPosterUrl() != null && !movie.getPosterUrl().isBlank())
                ps.setString(10, movie.getPosterUrl().trim());
            else
                ps.setNull(10, Types.VARCHAR);

            if (movie.getBannerUrl() != null && !movie.getBannerUrl().isBlank())
                ps.setString(11, movie.getBannerUrl().trim());
            else
                ps.setNull(11, Types.VARCHAR);

            if (movie.getTrailerUrl() != null && !movie.getTrailerUrl().isBlank())
                ps.setString(12, movie.getTrailerUrl().trim());
            else
                ps.setNull(12, Types.VARCHAR);

            if (movie.getAgeRating() != null && !movie.getAgeRating().isBlank())
                ps.setString(13, movie.getAgeRating().trim());
            else
                ps.setNull(13, Types.VARCHAR);

            if (movie.getReleaseDate() != null)
                ps.setDate(14, new java.sql.Date(movie.getReleaseDate().getTime()));
            else
                ps.setNull(14, Types.DATE);

            if (movie.getEndDate() != null)
                ps.setDate(15, new java.sql.Date(movie.getEndDate().getTime()));
            else
                ps.setNull(15, Types.DATE);

            if (movie.getStatus() != null)
                ps.setString(16, movie.getStatus().name());
            else
                ps.setNull(16, Types.VARCHAR);

            ps.setInt(17, id);

        } catch (SQLException e) {
            throw new RuntimeException("BIND MOVIE FOR UPDATE FAILED (ID=" + id + ")", e);
        }
    }

    public long countMovies() {
        String sql = "SELECT COUNT(*) AS total FROM movie";
        Long count = db.queryForObject(sql, Long.class);
        return count != null ? count : 0L;
    }

    public Movie findById(int id) {
        String sql =
            "SELECT id, title, short_description, description, duration_minutes, " +
            "genre, language, format, director, `cast`, " +
            "poster_url, banner_url, trailer_url, agerating, " +
            "release_date, end_date, status, created_at " +
            "FROM movie WHERE id = ?";

        try {
            return db.queryForObject(sql, (rs, rowNum) -> {
                Movie m = new Movie();
                m.setId(rs.getInt("id"));
                m.setTitle(rs.getString("title"));
                m.setShortDescription(rs.getString("short_description"));
                m.setDescription(rs.getString("description"));

                Integer dur = (Integer) rs.getObject("duration_minutes");
                m.setDurationMinutes(dur != null ? dur : 0);

                m.setGenre(parseMovieGenre(rs.getString("genre")));
                m.setLanguage(rs.getString("language"));
                m.setFormat(rs.getString("format"));
                m.setDirector(rs.getString("director"));
                m.setCast(rs.getString("cast"));
                m.setPosterUrl(rs.getString("poster_url"));
                m.setBannerUrl(rs.getString("banner_url"));
                m.setTrailerUrl(rs.getString("trailer_url"));
                m.setAgeRating(rs.getString("agerating"));

                java.sql.Timestamp releaseTs = rs.getTimestamp("release_date");
                m.setReleaseDate(releaseTs != null ? new java.util.Date(releaseTs.getTime()) : null);

                java.sql.Timestamp endTs = rs.getTimestamp("end_date");
                m.setEndDate(endTs != null ? new java.util.Date(endTs.getTime()) : null);

                String statusStr = rs.getString("status");
                if (statusStr != null && !statusStr.isBlank()) {
                    try {
                        m.setStatus(Movie.MovieStatus.valueOf(statusStr.trim()));
                    } catch (IllegalArgumentException ex) {
                        m.setStatus(null);
                    }
                } else {
                    m.setStatus(null);
                }

                java.sql.Timestamp createdTs = rs.getTimestamp("created_at");
                m.setCreatedAt(createdTs != null ? new java.util.Date(createdTs.getTime()) : null);

                return m;
            }, id);
        } catch (EmptyResultDataAccessException e) {
            return null;
        }
    }

    public int countMoviesComingSoonNowShowing(String keyword, Movie.MovieGenre genre) {
        String q = (keyword == null) ? null : keyword.trim();
        boolean hasKeyword = (q != null && !q.isEmpty());

        String effectiveStatus = effectiveStatusExpr("m");

        String sql =
            "SELECT COUNT(*) AS total " +
            "FROM movie m " +
            "WHERE (" + effectiveStatus + ") IN (?, ?) " +
            (hasKeyword ? " AND ( m.title LIKE CONCAT(?, '%') COLLATE utf8mb4_0900_as_ci ) " : "") +
            (genre != null ? " AND REPLACE(UPPER(m.genre), '-', '_') = ? " : "");

        List<Object> params = new ArrayList<>();
        params.add(Movie.MovieStatus.COMING_SOON.name());
        params.add(Movie.MovieStatus.NOW_SHOWING.name());
        if (hasKeyword) {
            params.add(q);
        }
        if (genre != null) {
            params.add(genre.name());
        }

        Integer total = db.queryForObject(sql, Integer.class, params.toArray());
        return total != null ? total : 0;
    }
}

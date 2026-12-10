package com.cinezo.repositories.showtime;

import java.sql.Timestamp;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.dao.EmptyResultDataAccessException;
import org.springframework.jdbc.core.BeanPropertyRowMapper;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import com.cinezo.dtos.movies.MovieWithShowtimesDtos;
import com.cinezo.dtos.showtime.MovieShowtimeGroupDtos;
import com.cinezo.dtos.showtime.ShowtimePublicDtos;
import com.cinezo.models.Showtime;

@Repository
public class ShowtimeRepository {

    private final JdbcTemplate jdbc;

    public ShowtimeRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    // Tạo biểu thức SQL xác định trạng thái thực tế của phim (NOW_SHOWING, COMING_SOON, ENDED, v.v.)
    private String effectiveMovieStatusExpr(String alias) {
        String p = (alias == null || alias.isBlank()) ? "" : alias + ".";
        return "CASE " +
                " WHEN " + p + "status = 'ENDED' THEN 'ENDED' " +
                " WHEN " + p + "status = 'HIDDEN' THEN 'HIDDEN' " +
                " WHEN " + p + "end_date IS NOT NULL AND CAST(" + p + "end_date AS DATE) < CURRENT_DATE THEN 'ENDED' " +
                " WHEN " + p + "release_date IS NOT NULL AND CAST(" + p + "release_date AS DATE) > CURRENT_DATE THEN 'COMING_SOON' " +
                " WHEN " + p + "release_date IS NOT NULL AND CAST(" + p + "release_date AS DATE) <= CURRENT_DATE " +
                "      AND (" + p + "end_date IS NULL OR CAST(" + p + "end_date AS DATE) >= CURRENT_DATE) THEN 'NOW_SHOWING' " +
                " WHEN " + p + "status IS NOT NULL THEN " + p + "status " +
                " ELSE 'COMING_SOON' " +
                "END";
    }

    // Tìm kiếm thông tin lịch chiếu dựa vào ID
    public Showtime findById(int showtimeId) {
        String sql = "SELECT * FROM showtime WHERE id = ?";
        try {
            return jdbc.queryForObject(sql, new BeanPropertyRowMapper<>(Showtime.class), showtimeId);
        } catch (Exception e) {
            return null;
        }
    }

    // Kiểm tra xem lịch chiếu có hợp lệ để đặt vé hay không
    public boolean isBookable(int showtimeId) {
        String sql = """
                SELECT COUNT(*)
                FROM showtime s
                JOIN room r ON r.id = s.room_id
                JOIN cinema c ON c.id = r.cinema_id
                WHERE s.id = ?
                  AND (s.status = 'SCHEDULED' OR s.status IS NULL)
                  AND COALESCE(r.status, 1) = 1
                  AND (c.is_active = 1 OR c.is_active IS NULL)
                """;
        try {
            Integer count = jdbc.queryForObject(sql, Integer.class, showtimeId);
            return count != null && count > 0;
        } catch (Exception e) {
            return false;
        }
    }

    // Lấy thông tin thực thể chi tiết của một lịch chiếu có thể đặt vé
    public Showtime findBookableById(int showtimeId) {
        String sql = """
                SELECT s.*
                FROM showtime s
                JOIN room r ON r.id = s.room_id
                JOIN cinema c ON c.id = r.cinema_id
                WHERE s.id = ?
                  AND (s.status = 'SCHEDULED' OR s.status IS NULL)
                  AND COALESCE(r.status, 1) = 1
                  AND (c.is_active = 1 OR c.is_active IS NULL)
                LIMIT 1
                """;
        try {
            return jdbc.queryForObject(sql, new BeanPropertyRowMapper<>(Showtime.class), showtimeId);
        } catch (Exception e) {
            return null;
        }
    }
    
    // Lấy danh sách lịch chiếu gom nhóm theo Phim (dành cho màn hình chi tiết Rạp)
    public List<MovieShowtimeGroupDtos> getShowtimesPublicGrouped(int cinemaId, Integer movieId, LocalDate date) {

        if (cinemaId <= 0)
            throw new IllegalArgumentException("cinemaId invalid.");
        if (date == null)
            throw new IllegalArgumentException("date is required (yyyy-MM-dd).");
        if (movieId != null && movieId <= 0)
            throw new IllegalArgumentException("movieId invalid.");

        boolean hasMovie = (movieId != null && movieId > 0);
        String effectiveStatus = effectiveMovieStatusExpr("m");

        LocalDateTime startOfDay = date.atStartOfDay();
        LocalDateTime endOfDay = date.plusDays(1).atStartOfDay();

        String sql = "SELECT " + "  m.id    AS movie_id, " + "  m.title AS movie_title, "
                + "  COALESCE(m.poster_url, m.banner_url) AS cover_url, " + "  s.id    AS showtime_id, "
                + "  TO_CHAR(s.start_time, 'HH24:MI') AS start_time, " + "  s.base_price AS price, "
                + "  r.name AS room_name " + "FROM showtime s " + "JOIN movie  m ON m.id = s.movie_id "
                + "JOIN room   r ON r.id = s.room_id " + "WHERE s.status = 'SCHEDULED' "
                + "  AND COALESCE(r.status, 1) = 1 "
                + "  AND (" + effectiveStatus + ") IN ('COMING_SOON','NOW_SHOWING') " 
                + "  AND r.cinema_id = ? "
                + (hasMovie ? "  AND s.movie_id = ? " : "") + "  AND s.start_time >= ? " + "  AND s.start_time <  ? "
                + "ORDER BY m.id ASC, s.start_time ASC, r.name ASC, s.id ASC;";

        Map<Integer, MovieShowtimeGroupDtos> map = new LinkedHashMap<>();
        List<Object> params = new ArrayList<>();
        params.add(cinemaId);
        if (hasMovie) {
            params.add(movieId);
        }
        params.add(Timestamp.valueOf(startOfDay));
        params.add(Timestamp.valueOf(endOfDay));

        jdbc.query(sql, rs -> {
            int mid = rs.getInt("movie_id");

            MovieShowtimeGroupDtos group = map.get(mid);
            if (group == null) {
                group = new MovieShowtimeGroupDtos();
                group.setMovieId(mid);
                group.setMovieTitle(rs.getString("movie_title"));
                group.setCoverUrl(rs.getString("cover_url"));
                group.setShowtimes(new ArrayList<>());
                map.put(mid, group);
            }

            ShowtimePublicDtos item = new ShowtimePublicDtos();
            item.setId(rs.getInt("showtime_id"));
            item.setStartTime(rs.getString("start_time"));
            item.setPrice(rs.getBigDecimal("price"));
            item.setRoomName(rs.getString("room_name"));

            group.getShowtimes().add(item);
        }, params.toArray());

        return new ArrayList<>(map.values());
    }

    public List<MovieWithShowtimesDtos> getCinemasWithShowtimesByMovieId(
            int movieId,
            Integer cinemaId
    ) {
        if (movieId <= 0) {
            throw new IllegalArgumentException("movieId is required and must be > 0");
        }

        String effectiveStatus = effectiveMovieStatusExpr("m");

        boolean hasCinemaFilter = (cinemaId != null && cinemaId > 0);
        String cinemaClause = hasCinemaFilter ? "  AND c.id = ? " : "";

        String baseSql =
                "SELECT " +
                "  c.id   AS cinema_id, " +
                "  c.name AS cinema_name, " +
                "  c.address AS address, " +
                "  c.image_url AS cinema_image_url, " +
                "  m.poster_url AS poster_url, " +
                "  m.duration_minutes AS duration_minutes, " +
                "  r.name AS room_name, " +
                "  r.type AS room_type, " +
                "  s.id   AS showtime_id, " +
                "  s.start_time AS start_time, " +
                "  s.end_time AS end_time " +
                "FROM showtime s " +
                "JOIN movie m ON m.id = s.movie_id " +
                "JOIN room  r ON r.id = s.room_id " +
                "JOIN cinema c ON c.id = r.cinema_id " +
                "WHERE s.movie_id = ? " +
                "  AND (s.status = 'SCHEDULED' OR s.status IS NULL) " +
                "  AND COALESCE(r.status, 1) = 1 " +
                "  AND c.is_active = 1 " +
                "  AND (" + effectiveStatus + ") IN ('COMING_SOON', 'NOW_SHOWING') " +
                cinemaClause +
                " ORDER BY c.id ASC, s.start_time ASC";

        java.time.ZoneId VN_ZONE = java.time.ZoneId.of("Asia/Ho_Chi_Minh");
        java.time.format.DateTimeFormatter ISO_OFFSET = java.time.format.DateTimeFormatter
                .ofPattern("yyyy-MM-dd'T'HH:mm:ssXXX");

        Map<Integer, MovieWithShowtimesDtos> grouped = new LinkedHashMap<>();
        List<Object> params = new ArrayList<>();
        params.add(movieId);
        if (hasCinemaFilter) {
            params.add(cinemaId);
        }

        jdbc.query(baseSql, rs -> {
            java.time.LocalDateTime now = java.time.LocalDateTime.now();

            java.sql.Timestamp st = rs.getTimestamp("start_time");
            java.sql.Timestamp et = rs.getTimestamp("end_time");

            if (st == null || et == null) {
                return;
            }

            java.time.LocalDateTime startTime = st.toLocalDateTime();
            java.time.LocalDateTime endTime = et.toLocalDateTime();

            if (startTime.isBefore(now)) return;
            if (!endTime.isAfter(startTime)) return;

            int cId = rs.getInt("cinema_id");
            MovieWithShowtimesDtos dto = grouped.get(cId);

            if (dto == null) {
                dto = new MovieWithShowtimesDtos();
                dto.setCinemaId(cId);
                dto.setCinemaName(rs.getString("cinema_name"));
                dto.setAddress(rs.getString("address"));
                dto.setCinemaImageUrl(rs.getString("cinema_image_url"));
                dto.setPosterUrl(rs.getString("poster_url"));

                Object durObj = rs.getObject("duration_minutes");
                Integer durationMinutes = (durObj == null) ? null : ((Number) durObj).intValue();
                dto.setDurationMinutes(durationMinutes);

                grouped.put(cId, dto);
            }

            Integer dur = dto.getDurationMinutes();
            if (dur != null) {
                long diffMin = java.time.Duration.between(startTime, endTime).toMinutes();
                if (diffMin < dur) return;
            }

            String roomType = rs.getString("room_type");
            String type = (roomType == null || roomType.isBlank()) ? "2D" : roomType.trim();
            String roomName = rs.getString("room_name"); 

            com.cinezo.dtos.showtime.ShowtimeItemDtos stDto =
                    new com.cinezo.dtos.showtime.ShowtimeItemDtos();
            stDto.setId(rs.getInt("showtime_id"));

            String startIso = startTime.atZone(VN_ZONE).format(ISO_OFFSET);
            stDto.setStartTime(startIso);
            stDto.setType(type);
            stDto.setRoomName(roomName); 

            dto.getShowtimes().add(stDto);
        }, params.toArray());

        return new ArrayList<>(grouped.values());
    }

    // Lấy tên rạp dựa vào ID của lịch chiếu
    public String getCinemaNameByShowtime(int showtimeId) {
        String sql = "SELECT c.name AS cinema_name " +
                 "FROM showtime s " +
                 "JOIN room r ON r.id = s.room_id " +
                 "JOIN cinema c ON c.id = r.cinema_id " +
                 "WHERE s.id = ? " +
                 "  AND (s.status = 'SCHEDULED' OR s.status IS NULL) " +
                 "  AND COALESCE(r.status, 1) = 1 " +
                 "  AND (c.is_active = 1 OR c.is_active IS NULL) " +
                 "LIMIT 1";

        try {
            return jdbc.queryForObject(sql, String.class, showtimeId);
        } catch (EmptyResultDataAccessException e) {
            return null;
        }
    }

    // Lấy thông tin chi tiết của lịch chiếu (giá vé, thông tin phim, phòng chiếu)
    public Map<String, Object> getShowtimeDetails(int showtimeId) {
        String sql = "SELECT " +
                 "  s.base_price AS base_price, " +
                 "  m.title AS movie_title, " +
                 "  COALESCE(m.poster_url, m.banner_url) AS poster_url, " +
                 "  m.genre AS genre, " +
                 "  m.duration_minutes AS duration_minutes, " +
                 "  r.name AS room_name, " +
                 "  c.address AS address, " +
                 "  s.start_time AS start_time " +
                 "FROM showtime s " +
                 "JOIN room r ON r.id = s.room_id " +
                 "JOIN cinema c ON c.id = r.cinema_id " +
                 "JOIN movie m ON m.id = s.movie_id " +
                 "WHERE s.id = ? " +
                 "  AND (s.status = 'SCHEDULED' OR s.status IS NULL) " +
                 "  AND COALESCE(r.status, 1) = 1 " +
                 "  AND (c.is_active = 1 OR c.is_active IS NULL) " +
                 "LIMIT 1";

        try {
            return jdbc.queryForMap(sql, showtimeId);
        } catch (EmptyResultDataAccessException e) {
            return null;
        }
    }
}
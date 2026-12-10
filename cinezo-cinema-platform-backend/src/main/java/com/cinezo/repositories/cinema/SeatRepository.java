package com.cinezo.repositories.cinema;

import java.util.HashMap;
import java.util.Collections;
import java.util.List;
import java.util.Map;

import org.springframework.jdbc.core.BeanPropertyRowMapper;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import java.sql.PreparedStatement;

import com.cinezo.mappers.SeatMapper;
import com.cinezo.models.Seat;

@Repository
public class SeatRepository {

	private final JdbcTemplate jdbc;

	public SeatRepository(JdbcTemplate jdbc) {
		this.jdbc = jdbc;
	}

	public List<Seat> findSeatsByShowtimeAndIds(int showtimeId, List<Integer> seatIds) {
		if (seatIds == null || seatIds.isEmpty()) {
			return List.of();
		}
		String placeholders = String.join(",", Collections.nCopies(seatIds.size(), "?"));
		String sql = "SELECT s.* FROM seat s JOIN showtime st ON st.room_id = s.room_id "
				+ "WHERE st.id = ? AND s.id IN (" + placeholders + ")";
		Object[] params = new Object[seatIds.size() + 1];
		params[0] = showtimeId;
		for (int i = 0; i < seatIds.size(); i++) {
			params[i + 1] = seatIds.get(i);
		}
		return jdbc.query(sql, new BeanPropertyRowMapper<>(Seat.class), params);
	}

	public int getRoomIdByShowtime(int showtimeId) {
		String sql = "SELECT room_id FROM showtime WHERE id = ?";
		try {
			return jdbc.queryForObject(sql, Integer.class, showtimeId);
		} catch (Exception e) {
			throw new RuntimeException("Failed to fetch room ID for showtime", e);
		}
	}

	public Map<Integer, String> getBookedSeats(int showtimeId) {

		String sql = """
				    SELECT bs.seat_id, b.payment_status
				    FROM booking_seat bs
				    JOIN booking b
				      ON b.id = bs.booking_id
				    WHERE b.showtime_id = ?
				      AND b.payment_status IN ('PAID','PENDING')
				""";

		try {
			return jdbc.query(sql, rs -> {

				Map<Integer, String> map = new HashMap<>();

				while (rs.next()) {

					map.put(rs.getInt("seat_id"), rs.getString("payment_status"));
				}

				return map;

			}, showtimeId);
		} catch (Exception e) {
			throw new RuntimeException("Failed to fetch booked seats for showtime", e);

		}
	}

	public int insertSeat(Seat seat) {
		String sql = """
                    INSERT INTO seat (room_id, seat_code, seat_type, extra_price)
                    VALUES (?, ?, ?, ?)
                """;

        try {
            KeyHolder keyHolder = new GeneratedKeyHolder();
            jdbc.update(connection -> {
                PreparedStatement ps = connection.prepareStatement(sql, new String[]{"id"});
                ps.setInt(1, seat.getRoomId());
                ps.setString(2, seat.getSeatCode());
                ps.setString(3, seat.getSeatType().name());
                ps.setObject(4, seat.getExtraPrice());
                return ps;
            }, keyHolder);

            Number key = keyHolder.getKey();
            int generatedId = key == null ? -1 : key.intValue();
            if (generatedId != -1) seat.setId(generatedId);
            return generatedId;
        } catch (Exception e) {
            throw new RuntimeException("Failed to insert seat", e);
        }
	}

	public int updateSeat(Seat seat) {
		String sql = """
				    UPDATE seat
				    SET seat_code = ?, seat_type = ?, extra_price = ?
				    WHERE id = ?
				""";

		try {
			return jdbc.update(sql, seat.getSeatCode(), seat.getSeatType().name(), seat.getExtraPrice(), seat.getId());
		} catch (Exception e) {
			throw new RuntimeException("Failed to update seat", e);
		}
	}

	public void deleteByIds(List<Integer> ids) {
        try {
            if (ids == null || ids.isEmpty()) return; // nothing to delete
            String sql = "DELETE FROM seat WHERE id IN (" +
                    ids.stream().map(i -> "?").reduce((a, b) -> a + "," + b).orElse("") +
                    ")";
            jdbc.update(sql, ids.toArray());
        } catch (Exception e) {
            throw new RuntimeException("Failed to delete seats by IDs", e);
        }
        
    }
	public List<Seat> getSeatsByRoomId(int roomId) {
	    String sql = "SELECT * FROM seat WHERE room_id = ?";
	    try {
	    	return jdbc.query(sql, new SeatMapper(), roomId);
	    } catch (Exception e) {
	        throw new RuntimeException("Failed to fetch seats for room", e);
	    }
	}

}

package com.cinezo.repositories.cinema;

import java.util.List;
import java.sql.PreparedStatement;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Repository;

import com.cinezo.mappers.RoomMapper;
import com.cinezo.models.Room;

@Repository
public class RoomRepository {

	private static final Logger logger = LoggerFactory.getLogger(RoomRepository.class);

	private final JdbcTemplate jdbc;

	public RoomRepository(JdbcTemplate jdbc) {
		this.jdbc = jdbc;
	}

	public List<Room> findAll() {
		String sql = "SELECT * FROM room";
		try {
			return jdbc.query(sql, new RoomMapper());
		} catch (Exception e) {
			logger.error("Lỗi khi tìm tất cả phòng: {}", e.getMessage());
			return List.of();
		}
	}

	public List<Room> findByCinema(int cinemaId) {
		String sql = "SELECT * FROM room WHERE cinema_id = ?";
		try {
			return jdbc.query(sql, new RoomMapper(), cinemaId);
		} catch (Exception e) {
			logger.error("Lỗi khi tìm phòng theo rạp id {}: {}", cinemaId, e.getMessage());
			return List.of();
		}
	}
	
	public List<Room> findWithFilter(Integer cinemaId, Integer status) {
	    StringBuilder sql = new StringBuilder("SELECT * FROM room WHERE 1=1");
	    List<Object> params = new java.util.ArrayList<>();

	    if (cinemaId != null) {
	        sql.append(" AND cinema_id = ?");
	        params.add(cinemaId);
	    }

	    if (status != null) {
	        sql.append(" AND status = ?");
	        params.add(status);
	    }

	    try {
	        return jdbc.query(sql.toString(), new RoomMapper(), params.toArray());
	    } catch (Exception e) {
	        logger.error("Lỗi khi tìm phòng có bộ lọc: {}", e.getMessage());
	        return List.of();
	    }
	}

	public Room findById(int id) {
		String sql = "SELECT * FROM room WHERE id = ?";
		try {
			List<Room> list = jdbc.query(sql, new RoomMapper(), id);
			if (list.isEmpty()) {
				return null;
			}
			return list.get(0);
		} catch (Exception e) {
			logger.error("Lỗi khi tìm phòng theo id {}: {}", id, e.getMessage());
			return null;
		}
	}

	public int insert(Room r) {
		String sql = """
				    INSERT INTO room(cinema_id, name, type, total_seats, status, seat_layout, created_at)
				    VALUES (?, ?, ?, ?, ?, CAST(? AS jsonb), NOW())
				""";
		try {
			KeyHolder keyHolder = new GeneratedKeyHolder();
			jdbc.update(connection -> {
				PreparedStatement ps = connection.prepareStatement(sql, new String[] { "id" });
				ps.setInt(1, r.getCinemaId());
				ps.setString(2, r.getName());
				ps.setString(3, r.getType());
				ps.setInt(4, r.getTotalSeats());
				ps.setInt(5, r.getStatus());
				ps.setString(6, r.getSeatLayout());
				return ps;
			}, keyHolder);

			Number key = keyHolder.getKey();
			int generatedId = key == null ? 0 : key.intValue();
			if (generatedId > 0) {
				r.setId(generatedId);
			}
			return generatedId;
		} catch (Exception e) {
			logger.error("Lỗi khi thêm mới phòng: {}", e.getMessage());
			return 0;
		}
	}

	public int update(int id, Room r) {
		String sql = """
				    UPDATE room
				    SET name = ?, type = ?, total_seats = ?, status = ?, seat_layout = CAST(? AS jsonb)
				    WHERE id = ?
				""";
		return jdbc.update(sql, r.getName(), r.getType(), r.getTotalSeats(), r.getStatus(), r.getSeatLayout(), id);
	}

	public int updateSeatLayout(int id, String seatLayout, int totalSeats) {
		String sql = """
				    UPDATE room
				    SET seat_layout = CAST(? AS jsonb), total_seats = ?
				    WHERE id = ?
				""";
		return jdbc.update(sql, seatLayout, totalSeats, id);
	}

	public int delete(int id) {
		String sql = "DELETE FROM room WHERE id = ?";
		try {
			return jdbc.update(sql, id);
		} catch (Exception e) {
			logger.error("Lỗi khi xóa phòng id {}: {}", id, e.getMessage());
			return 0;
		}
	}

	public int updateStatus(int id, int status) {
		String sql = "UPDATE room SET status = ? WHERE id = ?";
		try {
			return jdbc.update(sql, status, id);
		} catch (Exception e) {
			logger.error("Lỗi khi cập nhật trạng thái phòng id {}: {}", id, e.getMessage());
			return 0;
		}
	}
}

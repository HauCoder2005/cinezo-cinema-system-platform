package CinemaBooking.Group2.mappers;

import java.sql.ResultSet;
import java.sql.SQLException;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.RowMapper;

import CinemaBooking.Group2.dtos.concession.ComboResponseDTO;
import CinemaBooking.Group2.models.Combo;

public class ComboMapper implements RowMapper<Combo> {

	private static final Logger logger = LoggerFactory.getLogger(ComboMapper.class);

	public static ComboResponseDTO toResponseDTO(Combo item) {
		if (item == null) {
			return null;
		}
		try {
			ComboResponseDTO res = new ComboResponseDTO();
			res.setId(item.getId());
			res.setName(item.getName());
			res.setDescription(item.getDescription());
			res.setPrice(item.getPrice());
			res.setCreatedAt(item.getCreatedAt());
			res.setIsActive(item.getIsActive());
			res.setImageUrl(item.getImageUrl());
			return res;
		} catch (Exception e) {
			logger.error("Lỗi trong ComboMapper.toResponseDTO: {}", e.getMessage());
		}
		return null;
	}

	@Override
	public Combo mapRow(ResultSet rs, int rowNum) throws SQLException {
		Combo item = new Combo();
		item.setId(rs.getInt("id"));
		item.setName(rs.getNString("name"));
		item.setDescription(rs.getNString("description"));
		item.setPrice(rs.getBigDecimal("price"));
		item.setIsActive(rs.getInt("is_active"));
		item.setImageUrl(rs.getString("image_url"));
		try {
			item.setCreatedAt(rs.getTimestamp("created_at").toLocalDateTime());
		} catch (Exception e) {
			// Do not break if created_at is null
		}
		return item;
	}
}
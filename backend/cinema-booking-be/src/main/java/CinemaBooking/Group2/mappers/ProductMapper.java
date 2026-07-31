package CinemaBooking.Group2.mappers;

import java.sql.ResultSet;
import java.sql.SQLException;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.RowMapper;

import CinemaBooking.Group2.dtos.concession.ProductResponseDTO;
import CinemaBooking.Group2.models.Product;

public class ProductMapper implements RowMapper<Product> {

	private static final Logger logger = LoggerFactory.getLogger(ProductMapper.class);

	public static ProductResponseDTO toResponseDTO(Product item) {
		if (item == null) {
			return null;
		}
		try {
			ProductResponseDTO res = new ProductResponseDTO();
			res.setId(item.getId());
			res.setName(item.getName());
			res.setDescription(item.getDescription());
			res.setCreatedAt(item.getCreatedAt());
			res.setIsActive(item.getIsActive());
			res.setStock(item.getStock());
			res.setImageUrl(item.getImageUrl());
			res.setPrice(item.getPrice());
			return res;
		} catch (Exception e) {
			logger.error("Lỗi trong ProductMapper.toResponseDTO: {}", e.getMessage());
		}
		return null;
	}

	@Override
	public Product mapRow(ResultSet rs, int rowNum) throws SQLException {
		Product pro = new Product();
		pro.setId(rs.getInt("id"));
		pro.setName(rs.getNString("name"));
		pro.setDescription(rs.getNString("description"));
		pro.setPrice(rs.getBigDecimal("price"));
		pro.setStock(rs.getInt("stock"));
		pro.setIsActive(rs.getInt("is_active"));
		pro.setImageUrl(rs.getNString("image_url"));
		try {
			if (rs.getTimestamp("created_at") != null) {
				pro.setCreatedAt(rs.getTimestamp("created_at").toLocalDateTime());
			}
		} catch (Exception e) {
			// Do not fail if created_at is null
		}
		return pro;
	}
}

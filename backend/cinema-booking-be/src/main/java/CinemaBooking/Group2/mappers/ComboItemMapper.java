package CinemaBooking.Group2.mappers;

import java.sql.ResultSet;
import java.sql.SQLException;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Service;

import CinemaBooking.Group2.dtos.concession.ComboItemResponseDTO;
import CinemaBooking.Group2.models.ComboItem;
import CinemaBooking.Group2.models.Product;
import CinemaBooking.Group2.repositories.concessions.ProductRepository;

@Service
public class ComboItemMapper implements RowMapper<ComboItem> {

	private static final Logger logger = LoggerFactory.getLogger(ComboItemMapper.class);

	private final ProductRepository productRepository;

	public ComboItemMapper(ProductRepository productRepository) {
		this.productRepository = productRepository;
	}
	
	@Override
	public ComboItem mapRow(ResultSet rs, int rowNum) throws SQLException {
		ComboItem item = new ComboItem();
		item.setId(rs.getInt("id"));
		item.setComboId(rs.getInt("combo_id"));
		item.setProductId(rs.getInt("product_id"));
		item.setQuantity(rs.getInt("quantity"));
		return item;
	}
	
	public ComboItemResponseDTO toResponseDTO(ComboItem item) {
		if (item == null) {
			return null;
		}
		try {
			Product pro = productRepository.findById(item.getProductId()).orElse(null);
			if (pro == null) {
				return null;
			}
			
			ComboItemResponseDTO res = new ComboItemResponseDTO(
					item.getId(),
					item.getProductId(),
					pro.getName(),
					item.getQuantity(),
					pro.getPrice(),
					pro.getImageUrl()
			);
			
			return res;
		} catch (Exception e) {
			logger.error("Lỗi trong ComboItemMapper.toResponseDTO: {}", e.getMessage());
		}
		return null;
	}
}
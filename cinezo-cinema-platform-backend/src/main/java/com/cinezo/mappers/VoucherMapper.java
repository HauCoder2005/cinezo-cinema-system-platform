package com.cinezo.mappers;

import java.sql.ResultSet;
import java.sql.SQLException;

import org.springframework.jdbc.core.RowMapper;

import com.cinezo.models.Voucher;
import com.cinezo.models.Enum.DiscountType;

public class VoucherMapper implements RowMapper<Voucher>{
	@Override
	public Voucher mapRow(ResultSet rs, int rowNum) throws SQLException {
		Voucher item = new Voucher();
		item.setId(rs.getInt("id"));
		item.setCode(rs.getString("code"));
		item.setDescription(rs.getString("description"));
		item.setDiscountType(DiscountType.valueOf(rs.getString("discount_type")));
		item.setDiscountValue(rs.getBigDecimal("discount_value"));
		item.setMinOrderAmount(rs.getBigDecimal("min_order_amount"));
		item.setUsageLimit(rs.getInt("usage_limit"));
		item.setUsedCount(rs.getInt("used_count"));
		java.sql.Timestamp startAt = rs.getTimestamp("start_at");
		item.setStartAt(startAt != null ? startAt.toLocalDateTime() : null);
		java.sql.Timestamp createdAt = rs.getTimestamp("created_at");
		item.setCreatedAt(createdAt != null ? createdAt.toLocalDateTime() : null);
		java.sql.Timestamp endAt = rs.getTimestamp("end_at");
		item.setEndAt(endAt != null ? endAt.toLocalDateTime() : null);
		return item;
	}
}

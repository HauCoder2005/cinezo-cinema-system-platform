package com.cinezo.mappers;

import java.sql.ResultSet;
import java.sql.SQLException;

import org.springframework.jdbc.core.RowMapper;

import com.cinezo.models.Payment;
import com.cinezo.models.Enum.PaymentMethod;
import com.cinezo.models.Enum.PaymentStatus;

public class PaymentMapper implements RowMapper<Payment>{

	@Override
	public Payment mapRow(ResultSet rs, int rowNum) throws SQLException {
		Payment item = new Payment();
		item.setId(rs.getInt("id"));
		item.setAmount(rs.getBigDecimal("amount"));
		item.setBookingId(rs.getInt("booking_id"));
		item.setMethod(PaymentMethod.valueOf(rs.getString("method")));
		java.sql.Timestamp createdAt = rs.getTimestamp("created_at");
		item.setCreatedAt(createdAt != null ? createdAt.toLocalDateTime() : null);
		item.setStatus(PaymentStatus.valueOf(rs.getString("status")));
		java.sql.Timestamp paidAt = rs.getTimestamp("paid_at");
		item.setPaidAt(paidAt != null ? paidAt.toLocalDateTime() : null);
		item.setProviderPaymentId(rs.getString("provider_payment_id"));
		return item;
	}
	

}

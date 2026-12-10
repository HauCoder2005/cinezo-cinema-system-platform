package com.cinezo.mappers;

import java.sql.ResultSet;
import java.sql.SQLException;

import org.springframework.jdbc.core.RowMapper;

import com.cinezo.models.AuditLog;

public class AuditLogMapper implements RowMapper<AuditLog>{
	@Override
	public AuditLog mapRow(ResultSet rs, int rowNum) throws SQLException {
		AuditLog item = new AuditLog();
		item.setId(rs.getInt("id"));
		item.setUserId(rs.getInt("user_id"));
		item.setAction(rs.getString("action"));
		item.setResourceId(rs.getString("resource_id"));
		item.setResourceType(rs.getString("resource_type"));
		item.setDetails(rs.getString("details"));
		item.setIpAddress(rs.getString("ip_address"));
		item.setUserAgent(rs.getString("user_agent"));
		item.setCreatedAt(rs.getTimestamp("created_at").toLocalDateTime());
		return item;
	}
}

package com.cinezo.mappers;

import java.sql.ResultSet;
import java.sql.SQLException;

import org.springframework.jdbc.core.RowMapper;

import com.cinezo.dtos.content.home.BannerResponseDTO;
import com.cinezo.models.Banner;
import com.cinezo.models.Banner.BannerPosition;

public class BannerMapper implements RowMapper<Banner>{

	@Override
	public Banner mapRow(ResultSet rs, int rowNum) throws SQLException {
		Banner item = new Banner();
		item.setId(rs.getInt("id"));
		item.setTitle(rs.getString("title"));
		item.setImageUrl(rs.getString("image_url"));
		item.setLinkUrl(rs.getString("link_url"));
		item.setPosition(BannerPosition.valueOf(rs.getString("position")));
		item.setIsActive(rs.getInt("is_active") != 0);
		java.sql.Timestamp createdAt = rs.getTimestamp("created_at");
		item.setCreatedAt(createdAt != null ? createdAt.toLocalDateTime() : null);
		return item;
	}
	public static BannerResponseDTO toResponseDTO(Banner item) {
		try {
			if(item==null) {
				return null;
			}
			BannerResponseDTO banner = new BannerResponseDTO();
			banner.setId(item.getId());
			banner.setImageUrl(item.getImageUrl());
			banner.setLinkUrl(item.getLinkUrl());
			banner.setPosition(item.getPosition());
			banner.setTitle(item.getTitle());
			banner.setCreatedAt(item.getCreatedAt());
			return banner;
		}
		catch (Exception e) {
		}
		return null;
	}

}

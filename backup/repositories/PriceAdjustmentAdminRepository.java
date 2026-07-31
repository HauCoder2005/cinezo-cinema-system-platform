package CinemaBooking.Group2.repositories;

import java.sql.Date;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

import org.springframework.dao.EmptyResultDataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Repository;

import CinemaBooking.Group2.dtos.price_adjustment.admin.AdminPriceAdjustmentDto;
import CinemaBooking.Group2.dtos.price_adjustment.admin.AdminPriceAdjustmentFilterDto;
import CinemaBooking.Group2.dtos.price_adjustment.admin.AdminPriceAdjustmentUpsertDto;

@Repository
public class PriceAdjustmentAdminRepository {

    private final JdbcTemplate db;

    public PriceAdjustmentAdminRepository(JdbcTemplate db) {
        this.db = db;
    }

    public List<AdminPriceAdjustmentDto> findAll(AdminPriceAdjustmentFilterDto filter) {
        StringBuilder sql = new StringBuilder();
        sql.append("SELECT id, name, adjustment_type, value, apply_on_days, start_date, end_date, is_active ");
        sql.append("FROM price_adjustment ");
        sql.append("WHERE 1 = 1 ");

        List<Object> params = new ArrayList<>();

        if (filter != null && filter.getKeyword() != null && !filter.getKeyword().trim().isEmpty()) {
            sql.append("AND LOWER(name) LIKE ? ");
            params.add("%" + filter.getKeyword().trim().toLowerCase() + "%");
        }

        if (filter != null && filter.getIsActive() != null) {
            sql.append("AND is_active = ? ");
            params.add(filter.getIsActive());
        }

        sql.append("ORDER BY id DESC");

        return db.query(sql.toString(), (rs, rowNum) -> mapRow(rs), params.toArray());
    }

    public AdminPriceAdjustmentDto findById(Integer id) {
        String sql = "SELECT id, name, adjustment_type, value, apply_on_days, start_date, end_date, is_active "
                   + "FROM price_adjustment WHERE id = ?";

        try {
            return db.queryForObject(sql, (rs, rowNum) -> mapRow(rs), id);
        } catch (EmptyResultDataAccessException e) {
            return null;
        }
    }

    public Integer create(AdminPriceAdjustmentUpsertDto dto) {
        String sql = "INSERT INTO price_adjustment "
                   + "(name, adjustment_type, value, apply_on_days, start_date, end_date, is_active) "
                   + "VALUES (?, ?, ?, ?, ?, ?, ?)";

        KeyHolder keyHolder = new GeneratedKeyHolder();
        int affected = db.update(con -> {
            PreparedStatement ps = con.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS);
            ps.setString(1, dto.getName());
            ps.setString(2, dto.getAdjustmentType());
            ps.setBigDecimal(3, dto.getValue());
            ps.setString(4, emptyToNull(dto.getApplyOnDays()));

            if (dto.getStartDate() != null) {
                ps.setDate(5, Date.valueOf(dto.getStartDate()));
            } else {
                ps.setNull(5, java.sql.Types.DATE);
            }

            if (dto.getEndDate() != null) {
                ps.setDate(6, Date.valueOf(dto.getEndDate()));
            } else {
                ps.setNull(6, java.sql.Types.DATE);
            }

            ps.setBoolean(7, Boolean.TRUE.equals(dto.getIsActive()));
            return ps;
        }, keyHolder);

        if (affected <= 0) {
            return null;
        }

        Number key = keyHolder.getKey();
        return key != null ? key.intValue() : null;
    }

    public boolean update(Integer id, AdminPriceAdjustmentUpsertDto dto) {
        String sql = "UPDATE price_adjustment "
                   + "SET name = ?, adjustment_type = ?, value = ?, apply_on_days = ?, start_date = ?, end_date = ?, is_active = ? "
                   + "WHERE id = ?";

        Date startDate = dto.getStartDate() != null ? Date.valueOf(dto.getStartDate()) : null;
        Date endDate = dto.getEndDate() != null ? Date.valueOf(dto.getEndDate()) : null;

        int affected = db.update(
            sql,
            dto.getName(),
            dto.getAdjustmentType(),
            dto.getValue(),
            emptyToNull(dto.getApplyOnDays()),
            startDate,
            endDate,
            Boolean.TRUE.equals(dto.getIsActive()),
            id
        );

        return affected > 0;
    }

    public boolean delete(Integer id) {
        String sql = "DELETE FROM price_adjustment WHERE id = ?";
        return db.update(sql, id) > 0;
    }

    public boolean updateActive(Integer id, boolean isActive) {
        String sql = "UPDATE price_adjustment SET is_active = ? WHERE id = ?";
        return db.update(sql, isActive, id) > 0;
    }

    public boolean existsById(Integer id) {
        String sql = "SELECT COUNT(*) FROM price_adjustment WHERE id = ?";
        Integer count = db.queryForObject(sql, Integer.class, id);
        return count != null && count > 0;
    }

    public boolean existsActiveOverlapDays(Integer excludeId, String adjustmentType, String applyOnDays) {
        if (applyOnDays == null || applyOnDays.trim().isEmpty()) {
            return false;
        }

        String[] days = applyOnDays.split(",");
        List<String> cleanDays = new ArrayList<>();
        for (String day : days) {
            if (day != null && !day.trim().isEmpty()) {
                cleanDays.add(day.trim());
            }
        }

        if (cleanDays.isEmpty()) {
            return false;
        }

        StringBuilder sql = new StringBuilder();
        sql.append("SELECT COUNT(*) ");
        sql.append("FROM price_adjustment ");
        sql.append("WHERE is_active = 1 ");
        sql.append("AND adjustment_type = ? ");
        sql.append("AND apply_on_days IS NOT NULL ");

        List<Object> params = new ArrayList<>();
        params.add(adjustmentType);

        if (excludeId != null) {
            sql.append("AND id <> ? ");
            params.add(excludeId);
        }

        sql.append("AND (");
        for (int i = 0; i < cleanDays.size(); i++) {
            if (i > 0) {
                sql.append(" OR ");
            }
            sql.append("FIND_IN_SET(?, apply_on_days) > 0");
            params.add(cleanDays.get(i));
        }
        sql.append(")");

        Integer count = db.queryForObject(sql.toString(), Integer.class, params.toArray());
        return count != null && count > 0;
    }

    public boolean existsActiveOverlapDateRange(Integer excludeId, String adjustmentType, LocalDate startDate, LocalDate endDate) {
        StringBuilder sql = new StringBuilder();
        sql.append("SELECT COUNT(*) ");
        sql.append("FROM price_adjustment ");
        sql.append("WHERE is_active = 1 ");
        sql.append("AND adjustment_type = ? ");
        sql.append("AND start_date IS NOT NULL ");
        sql.append("AND end_date IS NOT NULL ");
        sql.append("AND NOT (end_date < ? OR start_date > ?) ");

        List<Object> params = new ArrayList<>();
        params.add(adjustmentType);
        params.add(Date.valueOf(startDate));
        params.add(Date.valueOf(endDate));

        if (excludeId != null) {
            sql.append("AND id <> ? ");
            params.add(excludeId);
        }

        Integer count = db.queryForObject(sql.toString(), Integer.class, params.toArray());
        return count != null && count > 0;
    }

    private AdminPriceAdjustmentDto mapRow(ResultSet rs) throws SQLException {
        AdminPriceAdjustmentDto dto = new AdminPriceAdjustmentDto();
        dto.setId(rs.getInt("id"));
        dto.setName(rs.getString("name"));
        dto.setAdjustmentType(rs.getString("adjustment_type"));
        dto.setValue(rs.getBigDecimal("value"));
        dto.setApplyOnDays(rs.getString("apply_on_days"));

        Date startDate = rs.getDate("start_date");
        if (startDate != null) {
            dto.setStartDate(startDate.toLocalDate());
        }

        Date endDate = rs.getDate("end_date");
        if (endDate != null) {
            dto.setEndDate(endDate.toLocalDate());
        }

        dto.setIsActive(rs.getBoolean("is_active"));
        return dto;
    }

    private String emptyToNull(String value) {
        if (value == null || value.trim().isEmpty()) {
            return null;
        }
        return value.trim();
    }
}

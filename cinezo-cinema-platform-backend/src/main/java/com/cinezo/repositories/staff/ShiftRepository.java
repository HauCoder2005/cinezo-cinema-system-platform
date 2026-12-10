package com.cinezo.repositories.staff;



import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Optional;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Repository;

import com.cinezo.models.WorkShift;
import com.cinezo.ultis.StringValue;

@Repository
public class ShiftRepository {

    private final JdbcTemplate jdbcTemplate;

    public ShiftRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    private static class ShiftMapper implements RowMapper<WorkShift> {

        @Override
        public WorkShift mapRow(ResultSet rs, int rowNum) throws SQLException {
            WorkShift item = new WorkShift();
            item.setId(rs.getInt("id"));
            item.setName(rs.getString("name"));
            item.setStartTime(rs.getTime("start_time").toLocalTime());
            item.setEndTime(rs.getTime("end_time").toLocalTime());
            if (rs.getTimestamp("created_at") != null) {
                item.setCreatedAt(rs.getTimestamp("created_at").toLocalDateTime());
            }
            return item;
        }
    }

        public List<WorkShift> getAll() {
        String sql = "select * from " + StringValue.tbl_shift + " order by start_time asc, id asc";
        return jdbcTemplate.query(sql, new ShiftMapper());
    }

    public List<WorkShift> getAll(int limit, int offset) {
        return getAll();
    }
    public Optional<WorkShift> findById(int id) {
        return Optional.ofNullable(findByIdValue(id));
    }

    private WorkShift findByIdValue(int id) {
        String sql = "select * from " + StringValue.tbl_shift + " where id = ?";
        List<WorkShift> rows = jdbcTemplate.query(sql, new ShiftMapper(), id);
        return rows.isEmpty() ? null : rows.get(0);
    }

    public WorkShift findByNameIgnoreCase(String name) {
        String sql = "select * from " + StringValue.tbl_shift + " where lower(name) = lower(?) limit 1";
        List<WorkShift> rows = jdbcTemplate.query(sql, new ShiftMapper(), name);
        return rows.isEmpty() ? null : rows.get(0);
    }

    public WorkShift findByNameIgnoreCaseAndIdNot(String name, int excludedId) {
        String sql = "select * from " + StringValue.tbl_shift
                + " where lower(name) = lower(?) and id <> ? limit 1";
        List<WorkShift> rows = jdbcTemplate.query(sql, new ShiftMapper(), name, excludedId);
        return rows.isEmpty() ? null : rows.get(0);
    }

        public List<WorkShift> search(String key) {
        if (key == null || key.isBlank()) {
            return getAll();
        }

        String sql = "select * from " + StringValue.tbl_shift
                + " where lower(name) like lower(?) order by start_time asc, id asc";
        return jdbcTemplate.query(sql, new ShiftMapper(), "%" + key.trim() + "%");
    }

    public List<WorkShift> search(String key, int limit, int offset) {
        return search(key);
    }

    public int create(WorkShift item) {
        String sql = "insert into " + StringValue.tbl_shift + " (name, start_time, end_time, created_at) values (?, ?, ?, ?)";
        KeyHolder keyHolder = new GeneratedKeyHolder();

        jdbcTemplate.update(connection -> {
            PreparedStatement statement = connection.prepareStatement(sql, new String[] { "id" });
            statement.setString(1, item.getName());
            statement.setObject(2, item.getStartTime());
            statement.setObject(3, item.getEndTime());
            statement.setObject(4, item.getCreatedAt());
            return statement;
        }, keyHolder);

        Number key = keyHolder.getKey();
        return key == null ? 0 : key.intValue();
    }

    public int update(WorkShift item) {
        if (item == null || item.getId() <= 0) {
            return 0;
        }

        String sql = "update " + StringValue.tbl_shift + " set name = ?, start_time = ?, end_time = ? where id = ?";
        return jdbcTemplate.update(sql, item.getName(), item.getStartTime(), item.getEndTime(), item.getId());
    }

    public int delete(int id) {
        String sql = "delete from " + StringValue.tbl_shift + " where id = ?";
        return jdbcTemplate.update(sql, id);
    }
}

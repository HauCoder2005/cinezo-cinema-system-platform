package com.cinezo.repositories.staff;



import java.sql.PreparedStatement;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Optional;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Repository;

import com.cinezo.mappers.StaffMapper;
import com.cinezo.models.StaffSchedule;
import com.cinezo.models.Enum.StaffScheduleStatus;
import com.cinezo.ultis.StringValue;
import jakarta.annotation.PostConstruct;

@Repository
public class ScheduleRepository {

    private final JdbcTemplate jdbcTemplate;
    private final boolean flywayEnabled;

    public ScheduleRepository(JdbcTemplate jdbcTemplate,
            @Value("${spring.flyway.enabled:false}") boolean flywayEnabled) {
        this.jdbcTemplate = jdbcTemplate;
        this.flywayEnabled = flywayEnabled;
    }

    @PostConstruct
    public void ensureScheduleColumns() {
        if (flywayEnabled) {
            return;
        }

        String sql = """
                select count(*)
                from information_schema.columns
                where table_schema = database()
                  and table_name = ?
                  and column_name = ?
                """;

        Integer count = jdbcTemplate.queryForObject(sql, Integer.class, StringValue.tbl_schedule, "requested_by_role");
        if (count != null && count == 0) {
            jdbcTemplate.execute("alter table " + StringValue.tbl_schedule
                    + " add column requested_by_role varchar(20) null after status");
        }
    }

    public List<StaffSchedule> findByStaffAndRange(int staffId, LocalDate startDate, LocalDate endDate,
            StaffScheduleStatus status) {

        StringBuilder sql = new StringBuilder(
                "select * from " + StringValue.tbl_schedule + " where staff_id = ? and work_date between ? and ?");
        List<Object> params = new ArrayList<>();
        params.add(staffId);
        params.add(startDate);
        params.add(endDate);

        if (status != null) {
            sql.append(" and status = ?");
            params.add(status.name());
        }

        sql.append(" order by work_date asc, shift_id asc");
        return jdbcTemplate.query(sql.toString(), new StaffMapper(), params.toArray());
    }

    public List<StaffSchedule> findByCinemaAndRange(Integer cinemaId, LocalDate startDate, LocalDate endDate,
            StaffScheduleStatus status, Integer staffId) {

        StringBuilder sql = new StringBuilder("""
                select s.*
                from staff_schedule s
                inner join "user" u on u.id = s.staff_id
                where u.role_id in (2, 3)
                  and s.work_date between ? and ?
                """);

        List<Object> params = new ArrayList<>();
        params.add(startDate);
        params.add(endDate);

        if (cinemaId != null) {
            sql.append(" and u.cinema_id = ?");
            params.add(cinemaId);
        }

        if (staffId != null) {
            sql.append(" and s.staff_id = ?");
            params.add(staffId);
        }

        if (status != null) {
            sql.append(" and s.status = ?");
            params.add(status.name());
        }

        sql.append(" order by s.work_date asc, s.shift_id asc, s.staff_id asc");
        return jdbcTemplate.query(sql.toString(), new StaffMapper(), params.toArray());
    }

    public List<StaffSchedule> findByStaffAndDate(int staffId, LocalDate workDate) {
        String sql = "select * from " + StringValue.tbl_schedule
                + " where staff_id = ? and work_date = ? order by shift_id asc, id asc";
        return jdbcTemplate.query(sql, new StaffMapper(), staffId, workDate);
    }

    public StaffSchedule findByStaffShiftAndDate(int staffId, int shiftId, LocalDate workDate) {
        String sql = "select * from " + StringValue.tbl_schedule
                + " where staff_id = ? and shift_id = ? and work_date = ? order by id desc limit 1";
        List<StaffSchedule> rows = jdbcTemplate.query(sql, new StaffMapper(), staffId, shiftId, workDate);
        return rows.isEmpty() ? null : rows.get(0);
    }

    public boolean existsByShiftId(int shiftId) {
        String sql = "select count(*) from " + StringValue.tbl_schedule + " where shift_id = ?";
        Integer count = jdbcTemplate.queryForObject(sql, Integer.class, shiftId);
        return count != null && count > 0;
    }
    public Optional<StaffSchedule> findById(int id) {
        return Optional.ofNullable(findByIdValue(id));
    }

    private StaffSchedule findByIdValue(int id) {
        String sql = "select * from " + StringValue.tbl_schedule + " where id = ?";
        List<StaffSchedule> rows = jdbcTemplate.query(sql, new StaffMapper(), id);
        return rows.isEmpty() ? null : rows.get(0);
    }

        public List<StaffSchedule> search(String key) {
        return Collections.emptyList();
    }

    public List<StaffSchedule> search(String key, int limit, int offset) {
        return search(key);
    }

    public int create(StaffSchedule item) {
        String sql = "insert into " + StringValue.tbl_schedule
                + " (staff_id, shift_id, work_date, status, requested_by_role) values (?, ?, ?, ?, ?)";
        KeyHolder keyHolder = new GeneratedKeyHolder();

        jdbcTemplate.update(connection -> {
            PreparedStatement statement = connection.prepareStatement(sql, new String[] { "id" });
            statement.setInt(1, item.getStaffId());
            statement.setInt(2, item.getShiftId());
            statement.setObject(3, item.getWorkDate());
            statement.setString(4, item.getStatus().name());
            statement.setString(5, item.getRequestedByRole());
            return statement;
        }, keyHolder);

        Number key = keyHolder.getKey();
        return key == null ? 0 : key.intValue();
    }

    public int update(StaffSchedule item) {
        if (item == null || item.getId() <= 0) {
            return 0;
        }

        String sql = "update " + StringValue.tbl_schedule
                + " set staff_id = ?, shift_id = ?, work_date = ?, status = ?, requested_by_role = ? where id = ?";

        return jdbcTemplate.update(sql,
                item.getStaffId(),
                item.getShiftId(),
                item.getWorkDate(),
                item.getStatus().name(),
                item.getRequestedByRole(),
                item.getId());
    }

    public int delete(int id) {
        String sql = "delete from " + StringValue.tbl_schedule + " where id = ?";
        return jdbcTemplate.update(sql, id);
    }
}

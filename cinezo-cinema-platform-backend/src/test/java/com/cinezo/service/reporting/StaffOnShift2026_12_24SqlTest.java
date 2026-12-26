package com.cinezo.service.reporting;

import static org.junit.jupiter.api.Assertions.*;

import java.time.*;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;

import com.cinezo.repositories.staff.ScheduleRepository;
import com.cinezo.security.AuthUserPrincipal;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;

class StaffOnShift2026_12_24SqlTest {
    private JdbcTemplate db;
    private ScheduleRepository repository;
    private static final LocalDate DAY = LocalDate.of(2026, 12, 23);
    private static final ZoneId VIETNAM = ZoneId.of("Asia/Ho_Chi_Minh");

    @BeforeEach
    void fixture() {
        var source = new DriverManagerDataSource("jdbc:h2:mem:staff_roster_" + UUID.randomUUID()
                + ";MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1", "sa", "");
        db = new JdbcTemplate(source);
        db.execute("CREATE TABLE role(id int PRIMARY KEY, name varchar)");
        db.execute("""
                CREATE TABLE "user"(id int PRIMARY KEY, role_id int, cinema_id int, full_name varchar,
                                    position varchar, is_active int, phone varchar, email varchar, avatar_url varchar)
                """);
        db.execute("CREATE TABLE work_shift(id int PRIMARY KEY, name varchar, start_time time, end_time time)");
        db.execute("CREATE TABLE staff_schedule(id int, staff_id int, shift_id int, work_date date, status varchar)");
        db.update("INSERT INTO role VALUES (81, 'ADMIN'), (92, 'MANAGER'), (103, 'STAFF'), (204, 'CLIENT')");
        db.update("""
                INSERT INTO "user" VALUES
                (1,103,1,'An','TICKET_SELLER',1,'private-phone','private@email.test','private-avatar'),
                (2,103,1,'Bình','CLEANER',1,'private-phone','private@email.test','private-avatar'),
                (3,103,1,'Khóa','TECHNICIAN',0,'private-phone','private@email.test','private-avatar'),
                (4,103,2,'Rạp khác','SECURITY',1,'private-phone','private@email.test','private-avatar'),
                (5,204,1,'Khách','TICKET_SELLER',1,'private-phone','private@email.test','private-avatar'),
                (6,92,1,'Quản lý','MANAGER',1,'private-phone','private@email.test','private-avatar'),
                (7,81,NULL,'Admin',NULL,1,'private-phone','private@email.test','private-avatar'),
                (8,103,1,'Chưa phân ca','SECURITY',1,'private-phone','private@email.test','private-avatar')
                """);
        db.update("INSERT INTO work_shift VALUES (10,'Ca đêm','20:00','02:00'), (20,'Ca ngày','08:00','16:00')");
        int id = 1;
        for (int staff : List.of(1, 3, 4, 5, 6)) {
            db.update("INSERT INTO staff_schedule VALUES (?, ?, 10, ?, 'ASSIGNED')", id++, staff, DAY);
        }
        db.update("UPDATE staff_schedule SET status='CONFIRMED' WHERE staff_id=6");
        db.update("INSERT INTO staff_schedule VALUES (?, 8, 20, ?, 'CANCELLED')", id++, DAY);
        db.update("INSERT INTO staff_schedule VALUES (?, 2, 20, ?, 'ASSIGNED')", id++, DAY.plusDays(1));
        // A duplicated assignment must not repeat the same employee inside one shift.
        db.update("INSERT INTO staff_schedule VALUES (?, 1, 10, ?, 'CONFIRMED')", id, DAY);
        repository = new ScheduleRepository(db, true);
    }

    private StaffOnShiftReportService service(int hour) {
        var instant = DAY.plusDays(1).atTime(hour, 0).atZone(VIETNAM).toInstant();
        return new StaffOnShiftReportService(repository, Clock.fixed(instant, ZoneOffset.UTC));
    }

    private UsernamePasswordAuthenticationToken manager() {
        return new UsernamePasswordAuthenticationToken(new AuthUserPrincipal("manager@test", "MANAGER", 1), null, List.of());
    }

    @ParameterizedTest @CsvSource({"1,true", "2,false", "3,false"})
    void overnightShiftBelongsToStartDateAndUsesClock(int hour, boolean onNow) {
        var report = service(hour).report(manager(), null, DAY);
        assertEquals(DAY, report.date());
        assertEquals(4, report.totalStaff());
        assertEquals(1, report.shifts().size());
        var night = report.shifts().getFirst();
        assertEquals("Ca đêm", night.shiftName());
        assertEquals(LocalTime.of(20, 0), night.startTime());
        assertEquals(LocalTime.of(2, 0), night.endTime());
        assertEquals(onNow, night.onNow());
        assertEquals(List.of("An", "Quản lý"), night.staff().stream().map(p -> p.fullName()).toList());
    }

    @Test
    void defaultDateUsesVietnamAndDoesNotMoveYesterdayShiftIntoToday() {
        var report = service(1).report(manager(), null, null);
        assertEquals(DAY.plusDays(1), report.date());
        assertEquals(List.of("Ca ngày"), report.shifts().stream().map(s -> s.shiftName()).toList());
        assertFalse(report.shifts().getFirst().onNow());
    }

    @Test
    void cancelledLockedOtherBranchAndClientNeverAppearAndJsonHasOnlyPublicRosterFields() throws Exception {
        var report = service(1).report(manager(), null, DAY);
        var mapper = new ObjectMapper().registerModule(new JavaTimeModule())
                .disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS);
        String body = mapper.writeValueAsString(report);
        for (String forbidden : List.of("phone", "email", "avatar", "private-", "\"id\"", "Khóa", "Rạp khác", "Khách", "Chưa phân ca")) {
            assertFalse(body.contains(forbidden), forbidden);
        }
        var fields = mapper.readTree(body);
        assertEquals(4, fields.size());
        assertEquals(5, fields.get("shifts").get(0).size());
        assertEquals(2, fields.get("shifts").get(0).get("staff").get(0).size());
    }

    @Test
    void countIncludesActiveUnscheduledEmployeesAndEmptyDaysStillReturnTotal() {
        var report = service(1).report(manager(), null, DAY.plusDays(2));
        assertEquals(4, report.totalStaff());
        assertTrue(report.shifts().isEmpty());
    }
}

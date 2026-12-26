package com.cinezo.service.reporting;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.LinkedHashMap;

import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.cinezo.dtos.reporting.StaffOnShiftReport;
import com.cinezo.dtos.reporting.StaffOnShiftReport.Shift;
import com.cinezo.dtos.reporting.StaffOnShiftReport.StaffMember;
import com.cinezo.repositories.staff.ScheduleRepository;
import com.cinezo.repositories.staff.ScheduleRepository.StaffOnShiftRow;
import com.cinezo.security.AccountRoles;

@Service
@Transactional(readOnly = true)
public class StaffOnShiftReportService {
    private static final ZoneId VIETNAM = ZoneId.of("Asia/Ho_Chi_Minh");
    private final ScheduleRepository schedules;
    private final Clock clock;

    public StaffOnShiftReportService(ScheduleRepository schedules, Clock clock) {
        this.schedules = schedules;
        this.clock = clock;
    }

    public StaffOnShiftReport report(Authentication authentication, Integer cinemaId, LocalDate date) {
        Integer scope = ReportScopeResolver.resolveScope(authentication, cinemaId).cinemaId();
        if (scope == null || scope < 1) throw new IllegalArgumentException("Cần chọn rạp cụ thể");
        LocalDateTime now = LocalDateTime.ofInstant(clock.instant(), VIETNAM);
        LocalDate workDate = date == null ? now.toLocalDate() : date;
        var rows = schedules.findStaffOnShift(scope, workDate, AccountRoles.EMPLOYEE_ROLES);
        var groups = new LinkedHashMap<Integer, ArrayList<StaffOnShiftRow>>();
        for (var row : rows) {
            if (row.shiftId() != null) groups.computeIfAbsent(row.shiftId(), key -> new ArrayList<>()).add(row);
        }
        var shifts = new ArrayList<Shift>();
        for (var group : groups.values()) {
            var shift = group.getFirst();
            var start = workDate.atTime(shift.startTime());
            var end = workDate.atTime(shift.endTime());
            if (shift.endTime().isBefore(shift.startTime())) end = end.plusDays(1);
            boolean onNow = !now.isBefore(start) && now.isBefore(end);
            shifts.add(new Shift(shift.shiftName(), shift.startTime(), shift.endTime(), onNow,
                    group.stream().map(row -> new StaffMember(row.fullName(), row.position())).toList()));
        }
        long totalStaff = rows.isEmpty() ? 0 : rows.getFirst().totalStaff();
        return new StaffOnShiftReport(scope, workDate, totalStaff, shifts);
    }
}

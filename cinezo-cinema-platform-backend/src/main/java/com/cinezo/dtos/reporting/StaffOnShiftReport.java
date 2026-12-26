package com.cinezo.dtos.reporting;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

/** Deliberately excludes account identifiers and contact details. */
public record StaffOnShiftReport(int cinemaId, LocalDate date, long totalStaff, List<Shift> shifts) {
    public record StaffMember(String fullName, String position) {}

    public record Shift(String shiftName, LocalTime startTime, LocalTime endTime,
                        boolean onNow, List<StaffMember> staff) {}
}

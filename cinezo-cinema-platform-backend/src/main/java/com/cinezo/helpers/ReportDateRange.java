package com.cinezo.helpers;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;

public record ReportDateRange(LocalDate start, LocalDate end) {
    public ReportDateRange {
        if (start == null
                || end == null
                || start.isAfter(end)
                || end.equals(LocalDate.MAX)
                || ChronoUnit.DAYS.between(start, end) >= 92)
            throw new IllegalArgumentException("Khoảng ngày phải hợp lệ, tối đa 92 ngày.");
    }
}

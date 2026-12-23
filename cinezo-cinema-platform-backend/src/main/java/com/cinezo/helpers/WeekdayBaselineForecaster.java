package com.cinezo.helpers;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public final class WeekdayBaselineForecaster {
    private WeekdayBaselineForecaster() {}

    public static final String METHOD = "same_weekday_mean_min_max_8_completed_weeks";

    public record Observation(LocalDate date, BigDecimal value) {}

    public record Estimate(
            BigDecimal estimate,
            BigDecimal low,
            BigDecimal high,
            int weeksUsed,
            boolean insufficientHistory) {}

    public static Estimate forecast(List<Observation> history, LocalDate target) {
        var values =
                history.stream()
                        .filter(o -> o.date().getDayOfWeek() == target.getDayOfWeek())
                        .map(Observation::value)
                        .toList();
        if (values.isEmpty())
            return new Estimate(BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO, 0, true);
        BigDecimal mean =
                values.stream()
                        .reduce(BigDecimal.ZERO, BigDecimal::add)
                        .divide(
                                BigDecimal.valueOf(values.size()),
                                2,
                                java.math.RoundingMode.HALF_UP);
        return new Estimate(
                mean,
                values.stream().min(BigDecimal::compareTo).orElseThrow(),
                values.stream().max(BigDecimal::compareTo).orElseThrow(),
                values.size(),
                values.size() < 2);
    }
}

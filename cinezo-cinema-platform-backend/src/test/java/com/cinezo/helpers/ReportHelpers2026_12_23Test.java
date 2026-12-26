package com.cinezo.helpers;
import static org.junit.jupiter.api.Assertions.*;
import java.math.BigDecimal;
import java.time.*;
import java.util.List;
import org.junit.jupiter.api.Test;
class ReportHelpers2026_12_23Test {
    @Test void invalidRangesAndBounds() {
        var day=LocalDate.of(2026,12,23);
        assertThrows(IllegalArgumentException.class,()->new ReportDateRange(day,day.minusDays(1)));
        assertThrows(IllegalArgumentException.class,()->new ReportDateRange(null,day));
        assertThrows(IllegalArgumentException.class,()->new ReportDateRange(day,day.plusDays(92)));
        assertDoesNotThrow(()->new ReportDateRange(day,day.plusDays(91)));
    }
    @Test void moneyRatesAndSlots() {
        assertEquals(new BigDecimal("1.01"),MoneyMath.round(new BigDecimal("1.005")));
        assertEquals(BigDecimal.ZERO,OccupancyMath.rate(3,0));
        assertEquals(BigDecimal.ZERO,MoneyMath.average(BigDecimal.TEN,0));
        assertEquals(new BigDecimal("3.33"),MoneyMath.average(BigDecimal.TEN,3));
        assertEquals(new BigDecimal("0.3333"),OccupancyMath.rate(1,3));
        assertEquals(TimeSlot.MORNING,TimeSlot.of(LocalTime.of(11,59)));
        assertEquals(TimeSlot.AFTERNOON,TimeSlot.of(LocalTime.NOON));
        assertEquals(TimeSlot.EVENING,TimeSlot.of(LocalTime.of(18,0)));
        assertEquals(TimeSlot.LATE,TimeSlot.of(LocalTime.of(22,0)));
    }
    @Test void weekdayMeanRangeAndEmptyHistory() {
        var day=LocalDate.of(2026,12,23);
        var empty=WeekdayBaselineForecaster.forecast(List.of(),day);
        assertTrue(empty.insufficientHistory());assertEquals(0,empty.weeksUsed());
        var history=List.of(new WeekdayBaselineForecaster.Observation(day.minusWeeks(1),new BigDecimal("10")),
            new WeekdayBaselineForecaster.Observation(day.minusWeeks(2),new BigDecimal("21")),
            new WeekdayBaselineForecaster.Observation(day.minusDays(1),new BigDecimal("999")));
        var result=WeekdayBaselineForecaster.forecast(history,day);
        assertEquals(new BigDecimal("15.50"),result.estimate());assertEquals(new BigDecimal("10"),result.low());
        assertEquals(new BigDecimal("21"),result.high());assertFalse(result.insufficientHistory());
    }
}

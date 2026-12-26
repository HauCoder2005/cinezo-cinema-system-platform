package com.cinezo.service.reporting;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.mockito.ArgumentMatchers.*;
import java.math.BigDecimal;
import java.time.*;
import java.time.temporal.TemporalAdjusters;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import com.cinezo.repositories.reporting.BusinessReportRepository;
import com.cinezo.repositories.reporting.BusinessReportRepository.ShowSample;
import com.cinezo.helpers.WeekdayBaselineForecaster.Observation;
import com.cinezo.security.AuthUserPrincipal;
class BusinessReports2026_12_23ServiceTest {
    BusinessReportRepository repository=mock(BusinessReportRepository.class);
    BusinessReportService service=new BusinessReportService(repository);
    private UsernamePasswordAuthenticationToken manager() {
        return new UsernamePasswordAuthenticationToken(new AuthUserPrincipal("manager@test","MANAGER",1),null,List.of());
    }
    @Test void deterministicRulesUsePersistentSamplesAndDemandElsewhere() {
        LocalDate end=LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh")).with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY)).minusDays(1);
        List<ShowSample> samples=new ArrayList<>();
        for(int i=0;i<3;i++) {
            LocalDate day=end.minusWeeks(i);
            samples.add(new ShowSample(10,"Phim A",day.atTime(9,0),100,10));
            samples.add(new ShowSample(10,"Phim A",day.atTime(19,0),100,90));
        }
        when(repository.samples(any(),any(),eq(1),isNull())).thenReturn(samples);
        when(repository.totals(any(),any(),eq(1),isNull())).thenReturn(new BusinessReportRepository.PaidTotals(0,0,BigDecimal.ZERO,BigDecimal.ZERO,BigDecimal.ZERO));
        var recommendations=service.recommendations(manager(),null,8,false);
        assertEquals(2,recommendations.items().size());
        assertTrue(recommendations.items().stream().anyMatch(r->r.action().equals("REDUCE_OR_MERGE")));
        assertTrue(recommendations.items().stream().anyMatch(r->r.action().equals("ADD_OR_MOVE")));
        var promotions=service.recommendations(manager(),null,8,true);
        assertEquals(1,promotions.items().size());assertEquals(15,promotions.items().getFirst().discountLowPercent());
        assertEquals(20,promotions.items().getFirst().discountHighPercent());
        assertEquals("LOW",promotions.items().getFirst().confidence());
        assertEquals(1,service.lowOccupancy(manager(),end.minusDays(7),end,null,0.3).items().size());
    }
    @Test void forecastsAreInsufficientWhenEmptyAndRespectFutureBounds() {
        when(repository.dailyNet(any(),any(),eq(1))).thenReturn(List.of());
        var forecast=service.revenueForecast(manager(),7,null);
        assertEquals(7,forecast.days().size());assertTrue(forecast.insufficientHistory());assertEquals(0,forecast.weeksUsed());
        assertEquals(new BigDecimal("0.00"),forecast.total());
        var today=LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh"));
        assertTrue(service.occupancyForecast(manager(),today,null,null).insufficientHistory());
        assertThrows(IllegalArgumentException.class,()->service.occupancyForecast(manager(),today.plusDays(31),null,null));
        assertThrows(IllegalArgumentException.class,()->service.revenueForecast(manager(),91,null));
    }
    @Test void revenueBaselineExcludesCurrentIncompleteWeekAndFillsObservedWeeks() {
        var end=LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh")).with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY)).minusDays(1);
        when(repository.dailyNet(any(),any(),eq(1))).thenReturn(List.of(new Observation(end.minusWeeks(1).minusDays(6),new BigDecimal("123"))));
        var forecast=service.revenueForecast(manager(),7,null);
        assertEquals(2,forecast.weeksUsed());assertFalse(forecast.insufficientHistory());
        verify(repository).dailyNet(end.minusWeeks(8).plusDays(1),end,1);
    }
    @Test void daysBeforeFirstSaleAreUnknownNotZero() {
        var end=LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh")).with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY)).minusDays(1);
        var friday=end.minusWeeks(1).minusDays(2);
        when(repository.dailyNet(any(),any(),eq(1))).thenReturn(List.of(
                new Observation(friday,new BigDecimal("900")),
                new Observation(end.minusDays(6),new BigDecimal("500"))));
        var days=service.revenueForecast(manager(),7,null).days();
        var monday=days.stream().filter(d->d.date().getDayOfWeek()==DayOfWeek.MONDAY).findFirst().orElseThrow();
        assertEquals(1,monday.weeksUsed());assertEquals(new BigDecimal("500.00"),monday.estimate());
        var fridayForecast=days.stream().filter(d->d.date().getDayOfWeek()==DayOfWeek.FRIDAY).findFirst().orElseThrow();
        assertEquals(2,fridayForecast.weeksUsed());assertEquals(new BigDecimal("450.00"),fridayForecast.estimate());
    }
}

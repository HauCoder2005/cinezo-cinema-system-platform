package com.cinezo.repositories.reporting;
import static org.junit.jupiter.api.Assertions.*;
import java.time.*;
import java.math.BigDecimal;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
class BusinessReports2026_12_23SqlTest {
    JdbcTemplate db; BusinessReportRepository repo;
    LocalDate start=LocalDate.of(2026,12,1),end=LocalDate.of(2026,12,15);
    @BeforeEach void setup() {
        var fixture=new DashboardAssistantReadSqlTest();fixture.setup();db=fixture.db;
        db.execute("ALTER TABLE booking ADD voucher_id int");
        db.execute("ALTER TABLE booking ADD discount_amount numeric(10,2) DEFAULT 0");
        for(String col:java.util.List.of("genre varchar","duration_minutes int DEFAULT 90","agerating varchar","description varchar","release_date date","status varchar DEFAULT 'NOW_SHOWING'","poster_url varchar")) db.execute("ALTER TABLE movie ADD "+col);
        db.execute("CREATE TABLE voucher(id int,code varchar,description varchar,discount_type varchar,discount_value numeric,start_at timestamp,end_at timestamp,usage_limit int,used_count int)");
        db.update("INSERT INTO voucher VALUES(1,'SALE','Ưu đãi','PERCENT',10,NULL,NULL,0,0)");
        db.update("UPDATE booking SET voucher_id=1,discount_amount=10000 WHERE id IN(4,5)");
        db.update("INSERT INTO booking_concession VALUES(3,4,NULL,1,2,20000)");
        repo=new BusinessReportRepository(db);
    }
    @Test void promotionsUsePaidTimeAndAvoidJoinMultiplication() {
        var rows=repo.promotions(start,end,1,null);
        assertEquals(1,rows.size());assertEquals(1,rows.getFirst().uses());
        assertEquals(0,rows.getFirst().grossRevenue().compareTo(new BigDecimal("110000")));
        assertEquals(0,rows.getFirst().netRevenue().compareTo(new BigDecimal("100000")));
        assertTrue(repo.promotions(start,end,1,"MISSING").isEmpty());
        assertEquals(2,repo.totals(start,end,1,null).bookings());
        assertEquals(1,repo.totals(start,end,1,null).promoted());
    }
    @Test void samplesIncludeEmptyShowsAndCountRealSeatsOnce() {
        var samples=repo.samples(start,end,1,null);
        assertEquals(2,samples.size());assertEquals(6,samples.stream().mapToLong(BusinessReportRepository.ShowSample::capacity).sum());
        assertEquals(3,samples.stream().mapToLong(BusinessReportRepository.ShowSample::tickets).sum());
        assertTrue(repo.samples(start.minusYears(2),end.minusYears(2),1,null).isEmpty());
    }
    @Test void concessionRevenueAndAttachRateUseOrdersOnce() {
        var rows=repo.concessions(start,end,1);
        assertEquals(1,rows.size());assertEquals(2,rows.getFirst().quantity());
        assertEquals(0,rows.getFirst().revenue().compareTo(new BigDecimal("20000")));
        assertEquals(2,repo.orders(start,end,1).tickets());assertEquals(1,repo.orders(start,end,1).concessions());
        assertTrue(repo.concessions(start,end,2).isEmpty());
    }
    @Test void trendingPublicProjectionAndBriefFactsAreAggregateOnly() throws Exception {
        var rows=repo.trending(end,10);assertEquals(2,rows.size());
        var json=new com.fasterxml.jackson.databind.ObjectMapper().writeValueAsString(rows);
        for(String forbidden:java.util.List.of("sold","revenue","count","email","bookingCode","private@example.test"))
            assertFalse(json.toLowerCase().contains(forbidden.toLowerCase()));
        assertNotNull(repo.movie(10));assertNull(repo.movie(99));
        assertEquals(1,repo.activePromotions(LocalDateTime.now()).size());
        assertEquals(1,repo.upcoming(1,10,LocalDateTime.of(2026,12,16,0,0)));
        assertEquals(2,repo.dailyNet(start,end,1).stream().mapToLong(o->1).sum());
    }
}

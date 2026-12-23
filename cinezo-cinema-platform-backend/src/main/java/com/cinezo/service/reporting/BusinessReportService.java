package com.cinezo.service.reporting;

import com.cinezo.dtos.reporting.BusinessReports.*;
import com.cinezo.helpers.*;
import com.cinezo.helpers.WeekdayBaselineForecaster.Observation;
import com.cinezo.repositories.reporting.BusinessReportRepository;
import com.cinezo.repositories.reporting.BusinessReportRepository.ShowSample;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.*;
import java.time.temporal.TemporalAdjusters;
import java.util.*;

@Service
@Transactional(readOnly = true)
public class BusinessReportService {
    public static final double LOW = 0.30, HIGH = 0.80, PERSISTENCE = 0.60, VERY_LOW = 0.15;
    public static final int MIN_SAMPLES = 3, MEDIUM_SAMPLES = 5, HIGH_SAMPLES = 8;
    public static final int MILD_DISCOUNT_LOW = 5,
            MILD_DISCOUNT_HIGH = 10,
            DEEP_DISCOUNT_LOW = 15,
            DEEP_DISCOUNT_HIGH = 20;
    private final BusinessReportRepository repository;

    public BusinessReportService(BusinessReportRepository repository) {
        this.repository = repository;
    }

    private LocalDate today() {
        return LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh"));
    }

    private Integer scope(Authentication auth, Integer cinema) {
        Integer id = ReportScopeResolver.resolveScope(auth, cinema).cinemaId();
        if (id != null && id < 1) throw new IllegalArgumentException("cinemaId phải dương");
        return id;
    }

    private void weeks(int weeks) {
        if (weeks < 2 || weeks > 8) throw new IllegalArgumentException("weeks phải từ 2 đến 8");
    }

    private LocalDate historyEnd() {
        return today().with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY)).minusDays(1);
    }

    public Promotions promotions(
            Authentication auth, LocalDate start, LocalDate end, Integer cinema, String code) {
        Integer id = scope(auth, cinema);
        new ReportDateRange(start, end);
        var totals = repository.totals(start, end, id, null);
        return new Promotions(
                start,
                end,
                id,
                totals.bookings(),
                totals.promoted(),
                OccupancyMath.rate(totals.promoted(), totals.bookings()),
                totals.discount(),
                totals.gross(),
                totals.net(),
                repository.promotions(start, end, id, code),
                "NET_ORDER_INCLUDING_CONCESSIONS");
    }

    public RevenueForecast revenueForecast(Authentication auth, int horizon, Integer cinema) {
        Integer id = scope(auth, cinema);
        if (horizon < 1 || horizon > 90)
            throw new IllegalArgumentException("horizonDays phải từ 1 đến 90");
        LocalDate end = historyEnd(), start = end.minusWeeks(8).plusDays(1);
        var daily = repository.dailyNet(start, end, id);
        Map<LocalDate, BigDecimal> values = new HashMap<>();
        daily.forEach(o -> values.put(o.date(), o.value()));
        // Only count completed weeks since the first observed paid booking. Earlier unknown history
        // is not zero.
        LocalDate first =
                daily.stream()
                        .map(Observation::date)
                        .min(LocalDate::compareTo)
                        .orElse(end.plusDays(1));
        LocalDate firstWeek = first.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        List<Observation> history = new ArrayList<>();
        for (LocalDate d = start; !d.isAfter(end); d = d.plusDays(1))
            if (!d.isBefore(firstWeek))
                history.add(new Observation(d, values.getOrDefault(d, BigDecimal.ZERO)));
        List<ForecastDay> days = new ArrayList<>();
        for (int n = 1; n <= horizon; n++) {
            LocalDate target = today().plusDays(n);
            var e = WeekdayBaselineForecaster.forecast(history, target);
            days.add(
                    new ForecastDay(
                            target,
                            e.estimate(),
                            e.low(),
                            e.high(),
                            e.weeksUsed(),
                            e.insufficientHistory()));
        }
        return new RevenueForecast(
                id,
                WeekdayBaselineForecaster.METHOD,
                days.stream().mapToInt(ForecastDay::weeksUsed).min().orElse(0),
                days.stream().anyMatch(ForecastDay::insufficientHistory),
                sum(days, 0),
                sum(days, 1),
                sum(days, 2),
                days,
                "NET_ORDER_INCLUDING_CONCESSIONS");
    }

    private BigDecimal sum(List<ForecastDay> days, int field) {
        return MoneyMath.round(
                days.stream()
                        .map(d -> field == 0 ? d.estimate() : field == 1 ? d.low() : d.high())
                        .reduce(BigDecimal.ZERO, BigDecimal::add));
    }

    public OccupancyForecast occupancyForecast(
            Authentication auth, LocalDate target, Integer cinema, Integer movie) {
        Integer id = scope(auth, cinema);
        if (target == null
                || target.isBefore(today())
                || target.isAfter(today().plusDays(30))
                || movie != null && movie < 1)
            throw new IllegalArgumentException(
                    "date phải từ hôm nay đến 30 ngày tới; movieId phải dương");
        LocalDate end = historyEnd();
        var samples = repository.samples(end.minusWeeks(8).plusDays(1), end, id, movie);
        Map<LocalDate, long[]> daily = new TreeMap<>();
        for (var s : samples) {
            var v = daily.computeIfAbsent(s.start().toLocalDate(), k -> new long[2]);
            v[0] += s.tickets();
            v[1] += s.capacity();
        }
        var history =
                daily.entrySet().stream()
                        .filter(e -> e.getValue()[1] > 0)
                        .map(
                                e ->
                                        new Observation(
                                                e.getKey(),
                                                OccupancyMath.rate(
                                                        e.getValue()[0], e.getValue()[1])))
                        .toList();
        var e = WeekdayBaselineForecaster.forecast(history, target);
        long cap =
                repository.samples(target, target, id, movie).stream()
                        .mapToLong(ShowSample::capacity)
                        .sum();
        return new OccupancyForecast(
                id,
                movie,
                target,
                WeekdayBaselineForecaster.METHOD,
                e.estimate(),
                e.low(),
                e.high(),
                e.weeksUsed(),
                e.insufficientHistory(),
                cap,
                e.estimate()
                        .multiply(BigDecimal.valueOf(cap))
                        .setScale(0, java.math.RoundingMode.HALF_UP)
                        .longValue());
    }

    private List<Window> windows(LocalDate start, LocalDate end, Integer cinema, Integer movie) {
        Map<String, List<ShowSample>> groups = new TreeMap<>();
        for (var s : repository.samples(start, end, cinema, movie)) {
            String key =
                    s.movieId()
                            + ":"
                            + s.start().getDayOfWeek().getValue()
                            + ":"
                            + TimeSlot.of(s.start().toLocalTime());
            groups.computeIfAbsent(key, k -> new ArrayList<>()).add(s);
        }
        return groups.values().stream()
                .map(
                        rows -> {
                            var s = rows.getFirst();
                            long tickets = rows.stream().mapToLong(ShowSample::tickets).sum(),
                                    capacity = rows.stream().mapToLong(ShowSample::capacity).sum();
                            long low =
                                    rows.stream()
                                            .filter(
                                                    r ->
                                                            r.capacity() > 0
                                                                    && OccupancyMath.rate(
                                                                                            r
                                                                                                    .tickets(),
                                                                                            r
                                                                                                    .capacity())
                                                                                    .doubleValue()
                                                                            < LOW)
                                            .count();
                            long high =
                                    rows.stream()
                                            .filter(
                                                    r ->
                                                            r.capacity() > 0
                                                                    && OccupancyMath.rate(
                                                                                            r
                                                                                                    .tickets(),
                                                                                            r
                                                                                                    .capacity())
                                                                                    .doubleValue()
                                                                            >= HIGH)
                                            .count();
                            return new Window(
                                    s.movieId(),
                                    s.title(),
                                    s.start().getDayOfWeek().getValue(),
                                    TimeSlot.of(s.start().toLocalTime()).name(),
                                    rows.size(),
                                    capacity,
                                    tickets,
                                    OccupancyMath.rate(tickets, capacity),
                                    low,
                                    high);
                        })
                .toList();
    }

    public Windows lowOccupancy(
            Authentication auth, LocalDate start, LocalDate end, Integer cinema, double threshold) {
        Integer id = scope(auth, cinema);
        new ReportDateRange(start, end);
        if (!Double.isFinite(threshold) || threshold <= 0 || threshold > 1)
            throw new IllegalArgumentException("threshold phải >0 và <=1");
        return new Windows(
                start,
                end,
                id,
                windows(start, end, id, null).stream()
                        .filter(w -> w.capacity() > 0 && w.avgOccupancy().doubleValue() < threshold)
                        .toList());
    }

    public Recommendations recommendations(
            Authentication auth, Integer cinema, int weeks, boolean promotion) {
        Integer id = scope(auth, cinema);
        weeks(weeks);
        LocalDate end = historyEnd(), start = end.minusWeeks(weeks).plusDays(1);
        var windows = windows(start, end, id, null);
        List<Recommendation> items = new ArrayList<>();
        for (var w : windows) {
            if (w.showtimes() < MIN_SAMPLES || w.capacity() == 0) continue;
            boolean low = (double) w.lowSamples() / w.showtimes() >= PERSISTENCE;
            boolean high = (double) w.highSamples() / w.showtimes() >= PERSISTENCE;
            boolean elsewhere =
                    windows.stream()
                            .anyMatch(
                                    o ->
                                            o.movieId() == w.movieId()
                                                    && o.avgOccupancy().doubleValue() >= HIGH);
            String confidence =
                    w.showtimes() >= HIGH_SAMPLES
                            ? "HIGH"
                            : w.showtimes() >= MEDIUM_SAMPLES ? "MEDIUM" : "LOW";
            if (promotion && low && elsewhere)
                items.add(
                        new Recommendation(
                                "SUGGEST_DISCOUNT_WINDOW",
                                "LOW_WITH_DEMAND_ELSEWHERE",
                                confidence,
                                w,
                                w.avgOccupancy().doubleValue() < VERY_LOW
                                        ? DEEP_DISCOUNT_LOW
                                        : MILD_DISCOUNT_LOW,
                                w.avgOccupancy().doubleValue() < VERY_LOW
                                        ? DEEP_DISCOUNT_HIGH
                                        : MILD_DISCOUNT_HIGH));
            else if (!promotion && (low || high))
                items.add(
                        new Recommendation(
                                low ? "REDUCE_OR_MERGE" : "ADD_OR_MOVE",
                                low ? "PERSISTENT_LOW" : "PERSISTENT_HIGH",
                                confidence,
                                w,
                                null,
                                null));
        }
        Promotions past = promotion ? promotions(auth, start, end, id, null) : null;
        PromotionEffect effect = null;
        if (past != null
                && past.promotedBookings() > 0
                && past.paidBookings() > past.promotedBookings()) {
            BigDecimal promotedNet =
                    past.promotions().stream()
                            .map(Promotion::netRevenue)
                            .reduce(BigDecimal.ZERO, BigDecimal::add);
            effect =
                    new PromotionEffect(
                            past.promotedBookings(),
                            past.paidBookings() - past.promotedBookings(),
                            MoneyMath.average(promotedNet, past.promotedBookings()),
                            MoneyMath.average(
                                    past.netRevenue().subtract(promotedNet),
                                    past.paidBookings() - past.promotedBookings()),
                            "observed_average_net_per_paid_booking_not_causal");
        }
        return new Recommendations(id, weeks, items, past, effect);
    }

    public Concessions concessions(
            Authentication auth, LocalDate start, LocalDate end, Integer cinema) {
        Integer id = scope(auth, cinema);
        new ReportDateRange(start, end);
        var orders = repository.orders(start, end, id);
        var items = repository.concessions(start, end, id);
        return new Concessions(
                start,
                end,
                id,
                orders.tickets(),
                orders.concessions(),
                OccupancyMath.rate(orders.concessions(), orders.tickets()),
                items.stream().map(Item::revenue).reduce(BigDecimal.ZERO, BigDecimal::add),
                items,
                "GROSS_CONCESSION_LINES");
    }

    public List<Trending> trending(int limit) {
        if (limit < 1 || limit > 20) throw new IllegalArgumentException("limit phải từ 1 đến 20");
        return repository.trending(today(), limit);
    }

    public Brief brief(
            Authentication auth, int movie, Integer cinema, LocalDate start, LocalDate end) {
        Integer id = scope(auth, cinema);
        if (movie < 1) throw new IllegalArgumentException("movieId phải dương");
        if (start == null && end == null) {
            end = today();
            start = end.minusDays(13);
        }
        new ReportDateRange(start, end);
        var facts = repository.movie(movie);
        if (facts == null)
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy phim");
        var totals = repository.totals(start, end, id, movie);
        var best =
                windows(start, end, id, movie).stream()
                        .filter(w -> w.capacity() > 0)
                        .sorted(Comparator.comparing(Window::avgOccupancy).reversed())
                        .limit(5)
                        .toList();
        var now = LocalDateTime.now(ZoneId.of("Asia/Ho_Chi_Minh"));
        return new Brief(
                id,
                start,
                end,
                facts,
                repository.tickets(start, end, id, movie),
                totals.net(),
                best,
                repository.activePromotions(now),
                repository.upcoming(id, movie, now),
                "NET_ORDER_INCLUDING_CONCESSIONS");
    }
}

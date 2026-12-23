package com.cinezo.dtos.reporting;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public final class BusinessReports {
    private BusinessReports() {}

    public record Promotion(
            String code,
            long uses,
            BigDecimal totalDiscount,
            BigDecimal grossRevenue,
            BigDecimal netRevenue) {}

    public record Promotions(
            LocalDate startDate,
            LocalDate endDate,
            Integer cinemaId,
            long paidBookings,
            long promotedBookings,
            BigDecimal promotionShare,
            BigDecimal totalDiscount,
            BigDecimal grossRevenue,
            BigDecimal netRevenue,
            List<Promotion> promotions,
            String revenueBasis) {}

    public record ForecastDay(
            LocalDate date,
            BigDecimal estimate,
            BigDecimal low,
            BigDecimal high,
            int weeksUsed,
            boolean insufficientHistory) {}

    public record RevenueForecast(
            Integer cinemaId,
            String method,
            int weeksUsed,
            boolean insufficientHistory,
            BigDecimal total,
            BigDecimal low,
            BigDecimal high,
            List<ForecastDay> days,
            String revenueBasis) {}

    public record OccupancyForecast(
            Integer cinemaId,
            Integer movieId,
            LocalDate date,
            String method,
            BigDecimal estimate,
            BigDecimal low,
            BigDecimal high,
            int weeksUsed,
            boolean insufficientHistory,
            long scheduledCapacity,
            long expectedTickets) {}

    public record Window(
            int movieId,
            String title,
            int weekday,
            String timeSlot,
            long showtimes,
            long capacity,
            long tickets,
            BigDecimal avgOccupancy,
            long lowSamples,
            long highSamples) {}

    public record Windows(
            LocalDate startDate, LocalDate endDate, Integer cinemaId, List<Window> items) {}

    public record Recommendation(
            String action,
            String reasonKey,
            String confidence,
            Window evidence,
            Integer discountLowPercent,
            Integer discountHighPercent) {}

    public record PromotionEffect(
            long promotionBookings,
            long otherBookings,
            BigDecimal promotionAverageNet,
            BigDecimal otherAverageNet,
            String method) {}

    public record Recommendations(
            Integer cinemaId,
            int weeks,
            List<Recommendation> items,
            Promotions pastPromotions,
            PromotionEffect promotionEffect) {}

    public record Item(String kind, int itemId, String name, long quantity, BigDecimal revenue) {}

    public record Concessions(
            LocalDate startDate,
            LocalDate endDate,
            Integer cinemaId,
            long ticketOrders,
            long ordersWithConcessions,
            BigDecimal attachRate,
            BigDecimal revenue,
            List<Item> items,
            String revenueBasis) {}

    public record Trending(int rank, int movieId, String title, String poster, String status) {}

    public record Policy(
            String version,
            String topic,
            String status,
            @com.fasterxml.jackson.annotation.JsonInclude(
                            com.fasterxml.jackson.annotation.JsonInclude.Include.NON_NULL)
                    String text) {}

    public record MovieFacts(
            int movieId,
            String title,
            String genres,
            int duration,
            String rating,
            String synopsis,
            LocalDate releaseDate,
            String status) {}

    public record ActivePromotion(
            String code, String description, String discountType, BigDecimal discountValue) {}

    public record Brief(
            Integer cinemaId,
            LocalDate startDate,
            LocalDate endDate,
            MovieFacts movie,
            long tickets,
            BigDecimal netRevenue,
            List<Window> bestWindows,
            List<ActivePromotion> activePromotions,
            long upcomingShowtimes,
            String revenueBasis) {}
}

package com.cinezo.dtos.reporting.dashboardnreports;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record OccupancyReportResponseDTO(
        LocalDate startDate, LocalDate endDate, Integer cinemaId, String cinemaName,
        long totalShowtimes, long totalCapacity, long soldSeats, BigDecimal occupancyPercent,
        List<MovieOccupancy> topMovies) {
    public record MovieOccupancy(int movieId, String title, long totalShowtimes,
            long soldSeats, long totalCapacity, BigDecimal occupancyPercent) {}
}

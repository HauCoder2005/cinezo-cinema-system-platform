package com.cinezo.service.reporting;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;

import com.cinezo.dtos.reporting.dashboardnreports.OccupancyReportResponseDTO;
import com.cinezo.dtos.reporting.dashboardnreports.ReportMovieOptionDTO;
import com.cinezo.dtos.reporting.dashboardnreports.RevenueReportResponseDTO;
import com.cinezo.repositories.reporting.DashboardRepository;
import com.cinezo.repositories.reporting.DashboardRepository.CinemaRevenueRankingRow;
import com.cinezo.repositories.reporting.DashboardRepository.DailyRevenueRow;
import com.cinezo.repositories.reporting.DashboardRepository.MovieOptionRow;
import com.cinezo.repositories.reporting.DashboardRepository.MovieRevenueRankingRow;
import com.cinezo.repositories.reporting.DashboardRepository.RevenueSummaryRow;
import com.cinezo.security.AuthUserPrincipal;

@Service
public class DashboardService {

    private final DashboardRepository repository;

    public DashboardService(DashboardRepository repository) {
        this.repository = repository;
    }

    public OccupancyReportResponseDTO getOccupancyReport(Authentication authentication,
            LocalDate startDate, LocalDate endDate, Integer cinemaId) {
        UserScope scope = resolveScope(authentication, cinemaId);
        if (startDate == null || endDate == null || startDate.isAfter(endDate)
                || ChronoUnit.DAYS.between(startDate, endDate) >= 92
                || endDate.equals(LocalDate.MAX)) {
            throw new IllegalArgumentException("Khoảng ngày phải hợp lệ và không quá 92 ngày (bao gồm hai đầu).");
        }
        var rows = repository.findOccupancy(startDate, endDate, scope.cinemaId());
        long showtimes = 0, capacity = 0, sold = 0;
        List<OccupancyReportResponseDTO.MovieOccupancy> movies = new ArrayList<>();
        for (var row : rows) {
            showtimes += row.totalShowtimes();
            capacity += row.totalCapacity();
            sold += row.soldSeats();
            movies.add(new OccupancyReportResponseDTO.MovieOccupancy(row.movieId(), row.title(),
                    row.totalShowtimes(), row.soldSeats(), row.totalCapacity(),
                    DashboardRepository.calcPercent(BigDecimal.valueOf(row.soldSeats()),
                            BigDecimal.valueOf(row.totalCapacity()))));
        }
        var top = movies.stream().sorted(Comparator
                .comparing(OccupancyReportResponseDTO.MovieOccupancy::occupancyPercent).reversed()
                .thenComparingInt(OccupancyReportResponseDTO.MovieOccupancy::movieId)).limit(10).toList();
        String name = scope.cinemaId() == null ? "Toàn chuỗi" : repository.findCinemaName(scope.cinemaId());
        return new OccupancyReportResponseDTO(startDate, endDate, scope.cinemaId(), name,
                showtimes, capacity, sold, DashboardRepository.calcPercent(BigDecimal.valueOf(sold),
                        BigDecimal.valueOf(capacity)), top);
    }

    public RevenueReportResponseDTO getRevenueReport(
        Authentication authentication,
        LocalDate startDate,
        LocalDate endDate,
        Integer cinemaId,
        Integer movieId
    ) {
        UserScope scope = resolveScope(authentication, cinemaId);

        if (startDate != null && endDate != null && startDate.isAfter(endDate)) {
            throw new IllegalArgumentException("Start date must be less than or equal to end date.");
        }

        RevenueSummaryRow summaryRow = repository.findRevenueSummary(
            startDate, endDate, scope.cinemaId(), movieId
        );

        List<DailyRevenueRow> dailyRows = repository.findDailyRevenue(
            startDate, endDate, scope.cinemaId(), movieId
        );

        List<MovieRevenueRankingRow> movieRows = repository.findMovieRevenueRanking(
            startDate, endDate, scope.cinemaId(), movieId
        );

        List<CinemaRevenueRankingRow> cinemaRows = repository.findCinemaRevenueRanking(
            startDate, endDate, scope.cinemaId(), movieId
        );

        RevenueReportResponseDTO.Filter filter = new RevenueReportResponseDTO.Filter(
            startDate, endDate, scope.cinemaId(), movieId
        );

        List<RevenueReportResponseDTO.DailyRevenue> dailyRevenue = mapDailyRevenue(dailyRows);

        List<RevenueReportResponseDTO.MovieRevenueRanking> movieRanking = mapMovieRanking(
            movieRows, summaryRow.getTotalRevenue()
        );

        List<RevenueReportResponseDTO.CinemaRevenueRanking> cinemaRanking = mapCinemaRanking(
            cinemaRows, summaryRow.getTotalRevenue()
        );

        RevenueReportResponseDTO.MovieRevenueRanking lowestMovie =
            movieRanking.isEmpty() ? null : movieRanking.get(0);

        RevenueReportResponseDTO.MovieRevenueRanking topMovie =
            movieRanking.isEmpty() ? null : movieRanking.get(movieRanking.size() - 1);

        RevenueReportResponseDTO.CinemaRevenueRanking lowestCinema =
            cinemaRanking.isEmpty() ? null : cinemaRanking.get(0);

        RevenueReportResponseDTO.CinemaRevenueRanking topCinema =
            cinemaRanking.isEmpty() ? null : cinemaRanking.get(cinemaRanking.size() - 1);

        RevenueReportResponseDTO.Summary summary = new RevenueReportResponseDTO.Summary(
            summaryRow.getTotalRevenue(),
            summaryRow.getTotalTicketsSold(),
            summaryRow.getTotalPaidBookings(),
            summaryRow.getTotalMovies(),
            summaryRow.getTotalCinemas(),
            topMovie,
            lowestMovie,
            topCinema,
            lowestCinema
        );

        RevenueReportResponseDTO response = new RevenueReportResponseDTO();
        response.setFilter(filter);
        response.setSummary(summary);
        response.setDailyRevenue(dailyRevenue);
        response.setMovieRevenueRanking(movieRanking);
        response.setCinemaRevenueRanking(cinemaRanking);

        return response;
    }

    public List<ReportMovieOptionDTO> getReportMovieOptions(
        Authentication authentication,
        Integer cinemaId
    ) {
        UserScope scope = resolveScope(authentication, cinemaId);

        List<MovieOptionRow> rows = repository.findReportMovieOptions(scope.cinemaId());
        List<ReportMovieOptionDTO> result = new ArrayList<>();

        for (MovieOptionRow row : rows) {
            result.add(new ReportMovieOptionDTO(
                row.getMovieId(),
                row.getMovieTitle(),
                row.getPosterUrl()
            ));
        }

        return result;
    }

    private UserScope resolveScope(Authentication authentication, Integer requestedCinemaId) {
        if (authentication == null || !(authentication.getPrincipal() instanceof AuthUserPrincipal principal)) {
            throw new AccessDeniedException("Không có quyền truy cập báo cáo doanh thu");
        }

        String role = principal.role();

        if ("ADMIN".equals(role)) {
            return new UserScope("ADMIN", requestedCinemaId);
        }

        if ("MANAGER".equals(role)) {
            Integer assignedCinemaId = principal.cinemaId();
            if (assignedCinemaId == null) {
                throw new AccessDeniedException("Quản lý chưa được gán rạp");
            }
            if (requestedCinemaId != null && !assignedCinemaId.equals(requestedCinemaId)) {
                throw new AccessDeniedException("Bạn chỉ được xem số liệu chi nhánh của mình");
            }
            return new UserScope("MANAGER", assignedCinemaId);
        }

        throw new AccessDeniedException("Không có quyền truy cập báo cáo doanh thu");
    }

    private List<RevenueReportResponseDTO.DailyRevenue> mapDailyRevenue(List<DailyRevenueRow> rows) {
        if (rows == null || rows.isEmpty()) {
            return Collections.emptyList();
        }

        List<RevenueReportResponseDTO.DailyRevenue> result = new ArrayList<>();
        for (DailyRevenueRow row : rows) {
            result.add(new RevenueReportResponseDTO.DailyRevenue(
                row.getDate(),
                row.getTotalRevenue(),
                row.getTotalTicketsSold(),
                row.getTotalPaidBookings()
            ));
        }

        return result;
    }

    private List<RevenueReportResponseDTO.MovieRevenueRanking> mapMovieRanking(
        List<MovieRevenueRankingRow> rows,
        BigDecimal totalRevenue
    ) {
        if (rows == null || rows.isEmpty()) {
            return Collections.emptyList();
        }

        List<RevenueReportResponseDTO.MovieRevenueRanking> result = new ArrayList<>();
        for (int i = 0; i < rows.size(); i++) {
            MovieRevenueRankingRow row = rows.get(i);

            result.add(new RevenueReportResponseDTO.MovieRevenueRanking(
                i + 1,
                row.getMovieId(),
                row.getMovieTitle(),
                row.getPosterUrl(),
                row.getTotalRevenue(),
                row.getTotalTicketsSold(),
                row.getTotalPaidBookings(),
                DashboardRepository.calcPercent(row.getTotalRevenue(), totalRevenue)
            ));
        }

        return result;
    }

    private List<RevenueReportResponseDTO.CinemaRevenueRanking> mapCinemaRanking(
        List<CinemaRevenueRankingRow> rows,
        BigDecimal totalRevenue
    ) {
        if (rows == null || rows.isEmpty()) {
            return Collections.emptyList();
        }

        List<RevenueReportResponseDTO.CinemaRevenueRanking> result = new ArrayList<>();
        for (int i = 0; i < rows.size(); i++) {
            CinemaRevenueRankingRow row = rows.get(i);

            result.add(new RevenueReportResponseDTO.CinemaRevenueRanking(
                i + 1,
                row.getCinemaId(),
                row.getCinemaName(),
                row.getCinemaImageUrl(),
                row.getTotalRevenue(),
                row.getTotalTicketsSold(),
                row.getTotalPaidBookings(),
                DashboardRepository.calcPercent(row.getTotalRevenue(), totalRevenue)
            ));
        }

        return result;
    }

    private record UserScope(String role, Integer cinemaId) {
    }
}
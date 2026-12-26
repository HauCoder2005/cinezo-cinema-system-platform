package com.cinezo.controllers.admin;

import com.cinezo.common.dtos.ApiResponse;
import com.cinezo.dtos.reporting.BusinessReports.*;
import com.cinezo.service.reporting.BusinessReportService;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/admin/dashboard")
public class BusinessReportController {
    private final BusinessReportService service;

    public BusinessReportController(BusinessReportService service) {
        this.service = service;
    }

    @GetMapping("/reports/promotions")
    public ApiResponse<Promotions> promotions(
            Authentication authentication,
            @RequestParam() @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam() @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @RequestParam(required = false) Integer cinemaId,
            @RequestParam(required = false) String code) {
        return new ApiResponse<>(
                "Success", service.promotions(authentication, startDate, endDate, cinemaId, code));
    }

    @GetMapping("/reports/revenue-forecast")
    public ApiResponse<RevenueForecast> revenueForecast(
            Authentication authentication,
            @RequestParam() int horizonDays,
            @RequestParam(required = false) Integer cinemaId) {
        return new ApiResponse<>(
                "Success", service.revenueForecast(authentication, horizonDays, cinemaId));
    }

    @GetMapping("/reports/occupancy-forecast")
    public ApiResponse<OccupancyForecast> occupancyForecast(
            Authentication authentication,
            @RequestParam() @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam(required = false) Integer cinemaId,
            @RequestParam(required = false) Integer movieId) {
        return new ApiResponse<>(
                "Success", service.occupancyForecast(authentication, date, cinemaId, movieId));
    }

    @GetMapping("/insights/low-occupancy")
    public ApiResponse<Windows> lowOccupancy(
            Authentication authentication,
            @RequestParam() @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam() @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @RequestParam(required = false) Integer cinemaId,
            @RequestParam(defaultValue = "0.3") double threshold) {
        return new ApiResponse<>(
                "Success",
                service.lowOccupancy(authentication, startDate, endDate, cinemaId, threshold));
    }

    @GetMapping("/insights/showtime-recommendations")
    public ApiResponse<Recommendations> showtimeRecommendations(
            Authentication authentication,
            @RequestParam(required = false) Integer cinemaId,
            @RequestParam(defaultValue = "8") int weeks) {
        return new ApiResponse<>(
                "Success", service.recommendations(authentication, cinemaId, weeks, false));
    }

    @GetMapping("/insights/promotion-suggestions")
    public ApiResponse<Recommendations> promotionSuggestions(
            Authentication authentication,
            @RequestParam(required = false) Integer cinemaId,
            @RequestParam(defaultValue = "8") int weeks) {
        return new ApiResponse<>(
                "Success", service.recommendations(authentication, cinemaId, weeks, true));
    }

    @GetMapping("/reports/concessions")
    public ApiResponse<Concessions> concessions(
            Authentication authentication,
            @RequestParam() @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam() @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @RequestParam(required = false) Integer cinemaId) {
        return new ApiResponse<>(
                "Success", service.concessions(authentication, startDate, endDate, cinemaId));
    }
}

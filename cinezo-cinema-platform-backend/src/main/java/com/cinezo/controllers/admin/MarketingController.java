package com.cinezo.controllers.admin;

import com.cinezo.common.dtos.ApiResponse;
import com.cinezo.dtos.reporting.BusinessReports.Brief;
import com.cinezo.dtos.reporting.MarketingDraftRequest;
import com.cinezo.dtos.reporting.MarketingDraftResponse;
import com.cinezo.service.assistant.MarketingDraftService;
import com.cinezo.service.reporting.BusinessReportService;

import jakarta.validation.Valid;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/admin/marketing")
public class MarketingController {
    private final BusinessReportService reports;
    private final MarketingDraftService drafts;

    public MarketingController(BusinessReportService reports, MarketingDraftService drafts) {
        this.reports = reports;
        this.drafts = drafts;
    }

    @GetMapping("/brief")
    public ApiResponse<Brief> brief(
            Authentication auth,
            @RequestParam int movieId,
            @RequestParam(required = false) Integer cinemaId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
                    LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
                    LocalDate endDate) {
        return new ApiResponse<>(
                "Success", reports.brief(auth, movieId, cinemaId, startDate, endDate));
    }

    @PostMapping("/drafts")
    public ApiResponse<MarketingDraftResponse> draft(
            Authentication auth, @Valid @RequestBody MarketingDraftRequest request) {
        return new ApiResponse<>("Success", drafts.draft(auth, request));
    }
}

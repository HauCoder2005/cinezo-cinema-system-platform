package com.cinezo.controllers.admin;

import java.time.LocalDate;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.cinezo.common.dtos.ApiResponse;
import com.cinezo.dtos.reporting.StaffOnShiftReport;
import com.cinezo.service.reporting.StaffOnShiftReportService;

@RestController
@RequestMapping("/api/admin/dashboard/reports")
public class StaffOnShiftReportController {
    private final StaffOnShiftReportService service;

    public StaffOnShiftReportController(StaffOnShiftReportService service) {
        this.service = service;
    }

    @GetMapping("/staff-on-shift")
    public ApiResponse<StaffOnShiftReport> report(Authentication authentication,
            @RequestParam(required = false) Integer cinemaId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return new ApiResponse<>("Success", service.report(authentication, cinemaId, date));
    }
}

package com.cinezo.controllers.client;

import com.cinezo.common.dtos.ApiResponse;
import com.cinezo.dtos.reporting.BusinessReports.*;
import com.cinezo.service.reporting.*;

import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/public")
public class PublicAssistantReadController {
    private final BusinessReportService reports;
    private final PublicAssistantReadService policies;

    public PublicAssistantReadController(
            BusinessReportService reports, PublicAssistantReadService policies) {
        this.reports = reports;
        this.policies = policies;
    }

    @GetMapping("/movies/trending")
    public ApiResponse<List<Trending>> trending(@RequestParam(defaultValue = "10") int limit) {
        return new ApiResponse<>("Success", reports.trending(limit));
    }

    @GetMapping("/policies")
    public ApiResponse<Policy> policy(@RequestParam String topic) {
        return new ApiResponse<>("Success", policies.policy(topic));
    }
}

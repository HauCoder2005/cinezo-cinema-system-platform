package com.cinezo.dtos.reporting;

import java.util.Map;

public record MarketingDraftResponse(
        Map<String, Object> drafts, BusinessReports.Brief brief, String notice, String source) {}

package com.cinezo.service.assistant;

import com.cinezo.config.properties.AssistantProperties;
import com.cinezo.dtos.reporting.*;
import com.cinezo.service.reporting.BusinessReportService;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;

@Service
public class MarketingDraftService {
    private final BusinessReportService reports;
    private final RestClient http;
    private final AssistantProperties properties;

    public MarketingDraftService(
            BusinessReportService reports,
            @Qualifier("assistantRestClient") RestClient http,
            AssistantProperties properties) {
        this.reports = reports;
        this.http = http;
        this.properties = properties;
    }

    public MarketingDraftResponse draft(Authentication auth, MarketingDraftRequest request) {
        var brief = reports.brief(auth, request.movieId(), request.cinemaId(), null, null);
        if (!properties.isEnabled()
                || properties.getInternalToken() == null
                || properties.getInternalToken().isBlank())
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE, "Trợ lý chưa sẵn sàng");
        try {
            var response =
                    http.post()
                            .uri("/v1/marketing/draft")
                            .header("X-Cinezo-Internal-Token", properties.getInternalToken())
                            .body(
                                    Map.of(
                                            "brief",
                                            brief,
                                            "channel",
                                            request.channel(),
                                            "tone",
                                            request.tone() == null ? "friendly" : request.tone()))
                            .retrieve()
                            .body(DraftReply.class);
            if (response == null
                    || response.drafts() == null
                    || response.drafts().isEmpty()
                    || !("model".equals(response.source()) || "template".equals(response.source())))
                throw new RestClientException("Empty draft");
            return new MarketingDraftResponse(
                    response.drafts(),
                    brief,
                    "Bản nháp — cần duyệt trước khi đăng",
                    response.source());
        } catch (RestClientException ex) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE, "Chưa tạo được bản nháp; thử lại sau");
        }
    }

    private record DraftReply(Map<String, Object> drafts, String source) {}
}

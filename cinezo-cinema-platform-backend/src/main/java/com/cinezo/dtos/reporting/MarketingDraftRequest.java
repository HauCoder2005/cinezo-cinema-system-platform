package com.cinezo.dtos.reporting;

import jakarta.validation.constraints.*;

public record MarketingDraftRequest(
        @Min(1) int movieId,
        @Min(1) Integer cinemaId,
        @NotNull @Pattern(regexp = "poster|facebook|sms") String channel,
        @Pattern(regexp = "friendly|exciting|premium") String tone) {}

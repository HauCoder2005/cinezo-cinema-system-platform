package com.cinezo.dtos.assistant;

import java.util.List;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

@JsonIgnoreProperties(ignoreUnknown = true)
public record AssistantChatRequest(
        @NotNull @Size(min = 1, max = 20) List<@NotNull @Valid Message> messages) {
    @JsonIgnoreProperties(ignoreUnknown = true)
    public record Message(
            @NotBlank @Pattern(regexp = "user|assistant") String role,
            @NotBlank @Size(max = 1000) String content) {}
}

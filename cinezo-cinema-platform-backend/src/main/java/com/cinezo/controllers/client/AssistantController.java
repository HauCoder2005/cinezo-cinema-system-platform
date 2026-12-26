package com.cinezo.controllers.client;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.cinezo.common.dtos.ApiResponse;
import com.cinezo.dtos.assistant.AssistantChatRequest;
import com.cinezo.dtos.assistant.AssistantChatResponse;
import com.cinezo.service.auth.AuthService;
import com.cinezo.security.AuthUserPrincipal;
import com.cinezo.service.assistant.AssistantService;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/assistant")
public class AssistantController {
    private final AssistantService assistant;
    private final AuthService auth;

    public AssistantController(AssistantService assistant, AuthService auth) {
        this.assistant = assistant;
        this.auth = auth;
    }

    @PostMapping("/chat")
    public ApiResponse<AssistantChatResponse> chat(@Valid @RequestBody AssistantChatRequest body,
            @AuthenticationPrincipal AuthUserPrincipal principal) {
        if (principal == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }
        String token = auth.assistantToken(principal);
        return new ApiResponse<>("Đã nhận phản hồi từ trợ lý", assistant.chat(principal, body.messages(), token));
    }
}

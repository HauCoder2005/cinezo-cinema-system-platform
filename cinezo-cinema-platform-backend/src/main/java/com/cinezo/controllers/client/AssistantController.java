package com.cinezo.controllers.client;

import org.springframework.http.HttpHeaders;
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
import com.cinezo.security.AuthCookieService;
import com.cinezo.security.AuthUserPrincipal;
import com.cinezo.service.assistant.AssistantService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/assistant")
public class AssistantController {
    private final AssistantService assistant;
    private final AuthCookieService cookies;

    public AssistantController(AssistantService assistant, AuthCookieService cookies) {
        this.assistant = assistant;
        this.cookies = cookies;
    }

    @PostMapping("/chat")
    public ApiResponse<AssistantChatResponse> chat(@Valid @RequestBody AssistantChatRequest body,
            @AuthenticationPrincipal AuthUserPrincipal principal, HttpServletRequest request) {
        if (principal == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }
        String token = cookies.extractCookieValue(request, cookies.getAccessCookieName());
        if (token == null || token.isBlank()) {
            String header = request.getHeader(HttpHeaders.AUTHORIZATION);
            token = header != null && header.startsWith("Bearer ") ? header.substring(7) : null;
        }
        return new ApiResponse<>("Đã nhận phản hồi từ trợ lý", assistant.chat(principal, body.messages(), token));
    }
}

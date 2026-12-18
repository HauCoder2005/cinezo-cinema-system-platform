package com.cinezo.service.assistant;

import java.net.SocketTimeoutException;
import java.net.http.HttpTimeoutException;
import java.util.List;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Semaphore;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.server.ResponseStatusException;

import com.cinezo.config.properties.AssistantProperties;
import com.cinezo.dtos.assistant.AssistantChatRequest.Message;
import com.cinezo.dtos.assistant.AssistantChatResponse;
import com.cinezo.security.AuthUserPrincipal;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;

@Service
public class AssistantService {
    private static final String UNAVAILABLE = "Trợ lý hiện chưa sẵn sàng.";
    private static final String TIMEOUT = "Trợ lý mất nhiều thời gian hơn dự kiến, bạn thử lại nhé.";
    private final RestClient http;
    private final AssistantProperties properties;
    private final ConcurrentHashMap<String, Semaphore> pending = new ConcurrentHashMap<>();

    public AssistantService(@Qualifier("assistantRestClient") RestClient http, AssistantProperties properties) {
        this.http = http;
        this.properties = properties;
    }

    public AssistantChatResponse chat(AuthUserPrincipal principal, List<Message> messages, String accessToken) {
        String agent = switch (principal.role()) {
            case "CLIENT" -> "customer";
            case "ADMIN", "MANAGER", "STAFF" -> "business";
            case null -> null;
            default -> null;
        };
        if (agent == null) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Tài khoản này chưa được dùng trợ lý.");
        }
        Integer branchId = ("MANAGER".equals(principal.role()) || "STAFF".equals(principal.role()))
                ? principal.cinemaId() : null;
        if ("MANAGER".equals(principal.role()) && branchId == null) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Quản lý chưa được gán rạp");
        }
        if (!properties.isEnabled() || properties.getInternalToken() == null
                || properties.getInternalToken().isBlank() || accessToken == null || accessToken.isBlank()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, UNAVAILABLE);
        }
        String email = principal.email();
        pending.compute(email, (key, existing) -> {
            Semaphore semaphore = existing == null ? new Semaphore(1) : existing;
            if (!semaphore.tryAcquire()) {
                throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                        "Bạn đang có câu hỏi chưa trả lời xong.");
            }
            return semaphore;
        });
        try {
            InternalReply response = http.post().uri("/v1/chat")
                    .contentType(MediaType.APPLICATION_JSON)
                    .header("X-Cinezo-Internal-Token", properties.getInternalToken())
                    .body(new InternalRequest(agent, principal.role(), branchId, displayName(principal),
                            true, accessToken, messages))
                    .retrieve().body(InternalReply.class);
            if (response == null || response.reply() == null || response.reply().isBlank()
                    || response.behavior() == null || response.traceId() == null) {
                throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, UNAVAILABLE);
            }
            return new AssistantChatResponse(response.reply(), response.behavior(), response.traceId());
        } catch (RestClientResponseException ex) {
            if (ex.getStatusCode().value() == 422) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Câu hỏi không hợp lệ.");
            }
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, UNAVAILABLE);
        } catch (RestClientException ex) {
            for (Throwable cause = ex; cause != null; cause = cause.getCause()) {
                if (cause instanceof SocketTimeoutException || cause instanceof HttpTimeoutException) {
                    throw new ResponseStatusException(HttpStatus.GATEWAY_TIMEOUT, TIMEOUT);
                }
            }
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, UNAVAILABLE);
        } finally {
            // Acquisition and release/removal are atomic per email; no waiting or stale semaphore entries.
            pending.computeIfPresent(email, (key, semaphore) -> {
                semaphore.release();
                return null;
            });
        }
    }

    private static String displayName(AuthUserPrincipal principal) {
        String name = principal.fullName();
        if (name == null || name.isBlank()) return null;
        return name.strip().codePoints().limit(80)
                .collect(StringBuilder::new, StringBuilder::appendCodePoint, StringBuilder::append).toString();
    }

    private record InternalRequest(String agent, String role,
            @JsonProperty("branch_id") Integer branchId,
            @JsonProperty("display_name") String displayName,
            @JsonProperty("user_id_present") boolean userIdPresent,
            @JsonProperty("access_token") String accessToken, List<Message> messages) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record InternalReply(String reply, String behavior, @JsonProperty("trace_id") String traceId) {}
}

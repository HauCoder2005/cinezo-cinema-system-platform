package com.cinezo.service.assistant;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

import java.net.ConnectException;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

import com.cinezo.config.properties.AssistantProperties;
import com.cinezo.dtos.assistant.AssistantChatRequest.Message;
import com.cinezo.security.AuthUserPrincipal;

class AssistantServiceTest {
    private static final AuthUserPrincipal USER = new AuthUserPrincipal("client@example.test", "CLIENT", null);
    private static final List<Message> MESSAGES = List.of(new Message("user", "Tìm phim"));
    private static final String REPLY = "{\"reply\":\"Có phim\",\"behavior\":\"tool\",\"trace_id\":\"trace\"}";

    @Test
    void sameEmailCannotRunConcurrentlyButAnotherEmailCan() throws Exception {
        RestClient.Builder builder = RestClient.builder().baseUrl("http://assistant.test");
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        AssistantProperties properties = new AssistantProperties();
        properties.setInternalToken("test-internal");
        AssistantService service = new AssistantService(builder.build(), properties);
        CountDownLatch entered = new CountDownLatch(1);
        CountDownLatch release = new CountDownLatch(1);
        server.expect(requestTo("http://assistant.test/v1/chat")).andRespond(request -> {
            entered.countDown();
            try {
                if (!release.await(5, TimeUnit.SECONDS)) throw new java.io.IOException("test timed out");
            } catch (InterruptedException ex) {
                Thread.currentThread().interrupt();
                throw new java.io.IOException(ex);
            }
            return withSuccess(REPLY, MediaType.APPLICATION_JSON).createResponse(request);
        });
        server.expect(requestTo("http://assistant.test/v1/chat"))
                .andRespond(withSuccess(REPLY, MediaType.APPLICATION_JSON));
        server.expect(requestTo("http://assistant.test/v1/chat"))
                .andRespond(withSuccess(REPLY, MediaType.APPLICATION_JSON));
        try (var pool = Executors.newSingleThreadExecutor()) {
            var first = pool.submit(() -> service.chat(USER, MESSAGES, "access"));
            try {
                assertTrue(entered.await(5, TimeUnit.SECONDS));
                ResponseStatusException busy = assertThrows(ResponseStatusException.class,
                        () -> service.chat(USER, MESSAGES, "access"));
                assertEquals(HttpStatus.TOO_MANY_REQUESTS, busy.getStatusCode());
                assertEquals("Bạn đang có câu hỏi chưa trả lời xong.", busy.getReason());
                assertEquals("trace", service.chat(new AuthUserPrincipal("other@example.test", "CLIENT", null),
                        MESSAGES, "other-access").traceId());
            } finally {
                release.countDown();
            }
            assertEquals("trace", first.get(5, TimeUnit.SECONDS).traceId());
            assertEquals("trace", service.chat(USER, MESSAGES, "access").traceId());
        }
        server.verify();
    }

    @Test
    void failureReleasesPermitAndMalformedRepliesAreSanitized() {
        RestClient.Builder builder = RestClient.builder().baseUrl("http://assistant.test");
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        AssistantProperties properties = new AssistantProperties();
        properties.setInternalToken("test-internal");
        AssistantService service = new AssistantService(builder.build(), properties);
        server.expect(requestTo("http://assistant.test/v1/chat"))
                .andRespond(withException(new ConnectException("private-error")));
        server.expect(requestTo("http://assistant.test/v1/chat"))
                .andRespond(withSuccess("{\"private\":\"data\"}", MediaType.APPLICATION_JSON));
        server.expect(requestTo("http://assistant.test/v1/chat"))
                .andRespond(withSuccess(REPLY, MediaType.APPLICATION_JSON));
        for (int i = 0; i < 2; i++) {
            ResponseStatusException failure = assertThrows(ResponseStatusException.class,
                    () -> service.chat(USER, MESSAGES, "access"));
            assertEquals(HttpStatus.SERVICE_UNAVAILABLE, failure.getStatusCode());
            assertEquals("Trợ lý hiện chưa sẵn sàng.", failure.getReason());
            assertNull(failure.getCause());
        }
        assertEquals("trace", service.chat(USER, MESSAGES, "access").traceId());
        server.verify();
    }

    @Test
    void unsupportedRoleUsesGenericForbiddenMessage() {
        AssistantProperties properties = new AssistantProperties();
        AssistantService service = new AssistantService(RestClient.builder().build(), properties);
        var ex = assertThrows(ResponseStatusException.class, () -> service.chat(
                new AuthUserPrincipal("other@test", "OTHER", null), MESSAGES, "access"));
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
        assertEquals("Tài khoản này chưa được dùng trợ lý.", ex.getReason());
    }
}

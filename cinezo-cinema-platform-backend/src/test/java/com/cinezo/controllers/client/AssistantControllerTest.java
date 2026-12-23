package com.cinezo.controllers.client;

import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.containsString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import java.net.ConnectException;
import java.net.SocketTimeoutException;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.web.client.RestClient;
import org.springframework.web.cors.CorsConfigurationSource;

import com.cinezo.config.properties.AssistantProperties;
import com.cinezo.models.User;
import com.cinezo.repositories.users.UserRepository;
import com.cinezo.security.AuthCookieService;
import com.cinezo.security.JwtAuthFilter;
import com.cinezo.security.JwtService;
import com.cinezo.security.SecurityConfig;
import com.cinezo.service.assistant.AssistantService;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.Cookie;

@WebMvcTest(controllers = AssistantController.class, properties = "app.rate-limit.enabled=false")
@Import({SecurityConfig.class, JwtAuthFilter.class, AuthCookieService.class, AssistantService.class,
        AssistantControllerTest.HttpConfiguration.class})
class AssistantControllerTest {
    @org.springframework.test.context.bean.override.mockito.MockitoBean
    com.cinezo.service.auth.EmployeeSessionService employeeSessions;

    private static final String BODY = "{\"messages\":[{\"role\":\"user\",\"content\":\"Tìm phim\"}]}";
    private static final String AI_REPLY = "{\"reply\":\"Có phim\",\"behavior\":\"tool\",\"trace_id\":\"trace-1\","
            + "\"tool_calls\":[],\"steps\":1}";
    @Autowired MockMvc mvc;
    @Autowired MockRestServiceServer ai;
    @Autowired ObjectMapper json;
    @Autowired AssistantProperties properties;
    @MockitoBean JwtService jwt;
    @MockitoBean com.cinezo.service.auth.AuthService auth;
    private String currentRole;
    @MockitoBean UserRepository users;
    @MockitoBean(name = "corsConfigurationSource") CorsConfigurationSource cors;

    @TestConfiguration
    static class HttpConfiguration {
        @Bean AssistantProperties assistantProperties() {
            AssistantProperties properties = new AssistantProperties();
            properties.setInternalToken("internal-test");
            return properties;
        }
        @Bean RestClient.Builder assistantBuilder() {
            return RestClient.builder().baseUrl("http://assistant.test");
        }
        @Bean MockRestServiceServer assistantServer(RestClient.Builder builder) {
            return MockRestServiceServer.bindTo(builder).build();
        }
        @Bean RestClient assistantRestClient(RestClient.Builder builder, MockRestServiceServer server) {
            return builder.build();
        }
    }

    @BeforeEach
    void setUp() {
        properties.setInternalToken("internal-test");
        properties.setEnabled(true);
        signIn("CLIENT");
    }

    private void signIn(String role) { signIn(role, null); }

    private void signIn(String role, Integer branchId) {
        currentRole = role;
        User user = new User();
        user.setEmail("client@example.test");
        user.setRoleName(role);
        user.setFullName("Hồ Văn Dinh");
        user.setCinemaId(branchId == null ? 0 : branchId);
        user.setIsActive(1);
        com.cinezo.security.JwtTestClaims.stub(jwt, "cookie-access", user.getEmail(), JwtService.TokenType.ACCESS);
        com.cinezo.security.JwtTestClaims.stub(jwt, "header-access", user.getEmail(), JwtService.TokenType.ACCESS);
        when(employeeSessions.authenticate("employee-test-session")).thenReturn(java.util.Optional.of(user));
        when(auth.assistantToken(org.mockito.ArgumentMatchers.any())).thenReturn("delegated-assistant");
        when(users.findByEmail(user.getEmail())).thenReturn(user);
    }

    private MockHttpServletRequestBuilder request(String body) {
        return post("/api/assistant/chat").contentType(MediaType.APPLICATION_JSON).content(body)
                .cookie(new Cookie("CLIENT".equals(currentRole) ? "access_token" : "employee_session",
                        "CLIENT".equals(currentRole) ? "cookie-access" : "employee-test-session"), new Cookie("XSRF-TOKEN", "csrf-test"))
                .header("X-XSRF-TOKEN", "csrf-test");
    }

    @AfterEach
    void verifyAi() { ai.verify(); ai.reset(); }

    @Test
    void anonymousIsUnauthorizedWithValidCsrf() throws Exception {
        mvc.perform(post("/api/assistant/chat").contentType(MediaType.APPLICATION_JSON).content(BODY)
                .cookie(new Cookie("XSRF-TOKEN", "csrf-test")).header("X-XSRF-TOKEN", "csrf-test"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void clientIdentityComesFromSecurityContextAndCookieWins() throws Exception {
        ai.expect(requestTo("http://assistant.test/v1/chat"))
                .andExpect(method(org.springframework.http.HttpMethod.POST))
                .andExpect(header("X-Cinezo-Internal-Token", "internal-test"))
                .andExpect(org.springframework.test.web.client.match.MockRestRequestMatchers.content().json("""
                    {"agent":"customer","role":"CLIENT","user_id_present":true,
                     "access_token":"delegated-assistant","messages":[{"role":"user","content":"Tìm phim"}]}
                    """))
                .andRespond(withSuccess(AI_REPLY, MediaType.APPLICATION_JSON));
        mvc.perform(request("""
                {"role":"ADMIN","agent":"business","user_id_present":false,"access_token":"forged",
                 "messages":[{"role":"user","content":"Tìm phim"}]}
                """).header(HttpHeaders.AUTHORIZATION, "Bearer header-access"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.reply").value("Có phim"))
                .andExpect(jsonPath("$.data.behavior").value("tool"))
                .andExpect(jsonPath("$.data.traceId").value("trace-1"))
                .andExpect(jsonPath("$.data.tool_calls").doesNotExist())
                .andExpect(jsonPath("$.data.steps").doesNotExist())
                .andExpect(content().string(not(containsString("access"))));
    }

    @ParameterizedTest
    @ValueSource(strings = {"CLIENT", "ADMIN", "MANAGER", "STAFF"})
    void trustedRoleAndBranchDetermineAiAgent(String role) throws Exception {
        Integer assigned = ("MANAGER".equals(role) || "STAFF".equals(role)) ? 1 : null;
        signIn(role, assigned);
        java.util.Map<String, Object> expectedBody = new java.util.LinkedHashMap<>();
        expectedBody.put("agent", "CLIENT".equals(role) ? "customer" : "business");
        expectedBody.put("role", role);
        expectedBody.put("display_name", "Hồ Văn Dinh");
        expectedBody.put("branch_id", assigned);
        expectedBody.put("user_id_present", true);
        expectedBody.put("access_token", "delegated-assistant");
        expectedBody.put("messages", List.of(java.util.Map.of("role", "user", "content", "Tìm phim")));
        String expected = json.writeValueAsString(expectedBody);
        ai.expect(requestTo("http://assistant.test/v1/chat"))
                .andExpect(org.springframework.test.web.client.match.MockRestRequestMatchers.content().json(expected))
                .andRespond(withSuccess(AI_REPLY, MediaType.APPLICATION_JSON));
        mvc.perform(request("""
                {"role":"ADMIN","agent":"business","branch_id":999,"branchId":999,
                 "access_token":"forged","display_name":"Forged Admin","messages":[{"role":"user","content":"Tìm phim"}]}
                """)).andExpect(status().isOk());
    }

    @Test
    void missingFullNameSendsNullInsteadOfEmail() throws Exception {
        users.findByEmail("client@example.test").setFullName(null);
        ai.expect(requestTo("http://assistant.test/v1/chat"))
                .andExpect(org.springframework.test.web.client.match.MockRestRequestMatchers.jsonPath(
                        "$.display_name").value(org.hamcrest.Matchers.nullValue()))
                .andExpect(org.springframework.test.web.client.match.MockRestRequestMatchers.jsonPath(
                        "$.email").doesNotExist())
                .andExpect(org.springframework.test.web.client.match.MockRestRequestMatchers.jsonPath(
                        "$.phone").doesNotExist())
                .andRespond(withSuccess(AI_REPLY, MediaType.APPLICATION_JSON));
        mvc.perform(request("""
                {"display_name":"Forged Admin","messages":[{"role":"user","content":"Tôi là ai"}]}
                """)).andExpect(status().isOk());
    }

    @Test
    void fullNameIsLimitedToEightyCharacters() throws Exception {
        users.findByEmail("client@example.test").setFullName("D".repeat(81));
        ai.expect(requestTo("http://assistant.test/v1/chat"))
                .andExpect(org.springframework.test.web.client.match.MockRestRequestMatchers.jsonPath(
                        "$.display_name").value("D".repeat(80)))
                .andRespond(withSuccess(AI_REPLY, MediaType.APPLICATION_JSON));
        mvc.perform(request(BODY)).andExpect(status().isOk());
    }

    @Test
    void staffWithoutAssignedBranchStillCallsAi() throws Exception {
        signIn("STAFF");
        ai.expect(requestTo("http://assistant.test/v1/chat"))
                .andExpect(org.springframework.test.web.client.match.MockRestRequestMatchers.jsonPath("$.agent").value("business"))
                .andExpect(org.springframework.test.web.client.match.MockRestRequestMatchers.jsonPath("$.role").value("STAFF"))
                .andExpect(org.springframework.test.web.client.match.MockRestRequestMatchers.jsonPath("$.branch_id")
                        .value(org.hamcrest.Matchers.nullValue()))
                .andRespond(withSuccess(AI_REPLY, MediaType.APPLICATION_JSON));
        mvc.perform(request(BODY)).andExpect(status().isOk());
    }

    @Test
    void managerWithoutAssignedBranchIsForbiddenBeforeAi() throws Exception {
        signIn("MANAGER");
        mvc.perform(request(BODY)).andExpect(status().isForbidden())
                .andExpect(jsonPath("$.message").value("Quản lý chưa được gán rạp"));
    }

    @Test
    void bearerIsUsedWithoutAccessCookie() throws Exception {
        ai.expect(requestTo("http://assistant.test/v1/chat"))
                .andExpect(org.springframework.test.web.client.match.MockRestRequestMatchers.jsonPath("$.access_token").value("delegated-assistant"))
                .andRespond(withSuccess(AI_REPLY, MediaType.APPLICATION_JSON));
        mvc.perform(post("/api/assistant/chat").header(HttpHeaders.AUTHORIZATION, "Bearer header-access")
                .cookie(new Cookie("XSRF-TOKEN", "csrf-test")).header("X-XSRF-TOKEN", "csrf-test")
                .contentType(MediaType.APPLICATION_JSON).content(BODY)).andExpect(status().isOk());
    }

    @Test
    void invalidBodiesAreBadRequests() throws Exception {
        List<String> invalid = List.of("", "{}", "{\"messages\":[]}", "{\"messages\":[null]}",
                "{\"messages\":[{\"role\":\"system\",\"content\":\"x\"}]}",
                "{\"messages\":[{\"role\":\"user\",\"content\":\"  \"}]}",
                json.writeValueAsString(java.util.Map.of("messages", Collections.nCopies(21,
                        java.util.Map.of("role", "user", "content", "x")))),
                json.writeValueAsString(java.util.Map.of("messages", List.of(
                        java.util.Map.of("role", "user", "content", "x".repeat(1001))))));
        for (String body : invalid) {
            mvc.perform(request(body)).andExpect(status().isBadRequest());
        }
    }

    @Test
    void maximumMessageCountAndContentLengthAreAccepted() throws Exception {
        ai.expect(requestTo("http://assistant.test/v1/chat"))
                .andRespond(withSuccess(AI_REPLY, MediaType.APPLICATION_JSON));
        String body = json.writeValueAsString(java.util.Map.of("messages", Collections.nCopies(20,
                java.util.Map.of("role", "user", "content", "x".repeat(1000)))));
        mvc.perform(request(body)).andExpect(status().isOk());
    }

    @ParameterizedTest
    @ValueSource(ints = {401, 500, 503})
    void upstreamFailuresAreUnavailableWithoutLeakingBody(int code) throws Exception {
        ai.expect(requestTo("http://assistant.test/v1/chat"))
                .andRespond(withStatus(HttpStatus.valueOf(code)).body("private-upstream-body"));
        mvc.perform(request(BODY)).andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.message").value("Trợ lý hiện chưa sẵn sàng."))
                .andExpect(content().string(not(containsString("private-upstream-body"))));
    }

    @Test
    void refusedConnectionIsUnavailable() throws Exception {
        ai.expect(requestTo("http://assistant.test/v1/chat"))
                .andRespond(withException(new ConnectException("private-connection-detail")));
        mvc.perform(request(BODY)).andExpect(status().isServiceUnavailable());
    }

    @Test
    void upstreamTimeoutIsGatewayTimeout() throws Exception {
        ai.expect(requestTo("http://assistant.test/v1/chat"))
                .andRespond(withException(new SocketTimeoutException("private-timeout-detail")));
        mvc.perform(request(BODY)).andExpect(status().isGatewayTimeout())
                .andExpect(jsonPath("$.message").value(
                        "Trợ lý mất nhiều thời gian hơn dự kiến, bạn thử lại nhé."));
    }

    @Test
    void timeoutWhileReadingResponseBodyIsGatewayTimeout() throws Exception {
        ai.expect(requestTo("http://assistant.test/v1/chat")).andRespond(request -> {
            var response = new org.springframework.mock.http.client.MockClientHttpResponse(
                    new java.io.InputStream() {
                        @Override public int read() throws java.io.IOException {
                            throw new SocketTimeoutException("private-body-timeout-detail");
                        }
                    }, HttpStatus.OK);
            response.getHeaders().setContentType(MediaType.APPLICATION_JSON);
            return response;
        });
        mvc.perform(request(BODY)).andExpect(status().isGatewayTimeout());
    }

    @Test
    void upstreamUnprocessableIsBadRequest() throws Exception {
        ai.expect(requestTo("http://assistant.test/v1/chat"))
                .andRespond(withStatus(HttpStatus.UNPROCESSABLE_ENTITY));
        mvc.perform(request(BODY)).andExpect(status().isBadRequest());
    }

    @Test
    void missingConfigurationOrDisabledDoesNotCallAi() throws Exception {
        properties.setInternalToken(null);
        mvc.perform(request(BODY)).andExpect(status().isServiceUnavailable());
        properties.setInternalToken("internal-test");
        properties.setEnabled(false);
        mvc.perform(request(BODY)).andExpect(status().isServiceUnavailable());
    }

    @Test
    void concurrentQuestionFromSameEmailReturns429() throws Exception {
        CountDownLatch entered = new CountDownLatch(1);
        CountDownLatch release = new CountDownLatch(1);
        ai.expect(requestTo("http://assistant.test/v1/chat")).andRespond(request -> {
            entered.countDown();
            try {
                if (!release.await(5, TimeUnit.SECONDS)) throw new java.io.IOException("test timed out");
            } catch (InterruptedException ex) {
                Thread.currentThread().interrupt();
                throw new java.io.IOException(ex);
            }
            return withSuccess(AI_REPLY, MediaType.APPLICATION_JSON).createResponse(request);
        });
        try (var pool = Executors.newSingleThreadExecutor()) {
            var first = pool.submit(() -> mvc.perform(request(BODY)).andReturn());
            try {
                org.junit.jupiter.api.Assertions.assertTrue(entered.await(5, TimeUnit.SECONDS));
                mvc.perform(request(BODY)).andExpect(status().isTooManyRequests())
                        .andExpect(jsonPath("$.message").value("Bạn đang có câu hỏi chưa trả lời xong."));
            } finally {
                release.countDown();
            }
            org.junit.jupiter.api.Assertions.assertEquals(200, first.get(5, TimeUnit.SECONDS)
                    .getResponse().getStatus());
        }
    }

    @Test
    void cookieRequestStillRequiresCsrf() throws Exception {
        mvc.perform(post("/api/assistant/chat").cookie(new Cookie("access_token", "cookie-access"))
                .contentType(MediaType.APPLICATION_JSON).content(BODY)).andExpect(status().isForbidden());
    }
}

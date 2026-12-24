package com.cinezo.security;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import java.nio.charset.StandardCharsets;
import java.time.*;
import java.util.*;
import java.util.stream.Stream;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.*;
import org.springframework.boot.test.context.*;
import org.springframework.context.annotation.*;
import org.springframework.http.HttpHeaders;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.*;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import com.cinezo.dtos.assistant.AssistantChatResponse;
import com.cinezo.dtos.users.admin.UpdateUserRequestDTO;
import com.cinezo.models.Otp;
import com.cinezo.models.User;
import com.cinezo.repositories.auth.OtpRepository;
import com.cinezo.repositories.users.UserRepository;
import com.cinezo.service.assistant.AssistantService;
import com.cinezo.service.assistant.MarketingDraftService;
import com.cinezo.service.auth.*;
import com.cinezo.service.booking.BookingService;
import com.cinezo.service.staff.StaffScheduleService;
import com.cinezo.security.JwtService.TokenType;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import jakarta.servlet.http.Cookie;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:hybrid_auth;MODE=MySQL;NON_KEYWORDS=USER;DB_CLOSE_DELAY=-1;DATABASE_TO_LOWER=TRUE",
        "app.rate-limit.enabled=false", "jwt.secret=hybrid-auth-test-key-with-at-least-thirty-two-bytes"
})
@AutoConfigureMockMvc(print = MockMvcPrint.NONE)
@ActiveProfiles("test")
@Import(HybridAuth2026_12_24IntegrationTest.TimeConfiguration.class)
class HybridAuth2026_12_24IntegrationTest {
    private static final String KEY = "hybrid-auth-test-key-with-at-least-thirty-two-bytes";
    private static final Instant START = Instant.parse("2026-12-24T00:00:00Z");
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired UserRepository users;
    @Autowired PasswordEncoder passwords;
    @Autowired JwtService jwt;
    @Autowired AuthService auth;
    @Autowired EmployeeSessionService sessions;
    @Autowired MutableClock clock;
    @Autowired ObjectMapper json;
    @MockitoBean OAuthProviderClient providers;
    @MockitoBean OtpRepository otps;
    @MockitoBean AssistantService assistant;
    @MockitoBean StaffScheduleService schedules;
    @MockitoBean BookingService bookings;
    @MockitoBean MarketingDraftService drafts;

    static class MutableClock extends Clock {
        private Instant now = START;
        void advance(Duration duration) { now = now.plus(duration); }
        @Override public Instant instant() { return now; }
        @Override public ZoneId getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(ZoneId zone) { return this; }
    }

    @TestConfiguration
    static class TimeConfiguration {
        @Bean @Primary MutableClock testClock() { return new MutableClock(); }
    }

    @BeforeEach
    void seed() {
        clock.now = START;
        jdbc.update("DELETE FROM employee_sessions");
        jdbc.update("DELETE FROM oauth_identity");
        jdbc.update("DELETE FROM \"user\"");
        jdbc.update("DELETE FROM role");
        String encoded = passwords.encode("test-password");
        int id = 1;
        for (String role : List.of("ADMIN", "MANAGER", "STAFF", "CLIENT")) {
            int roleId = Map.of("ADMIN", 1, "CLIENT", 2, "STAFF", 3, "MANAGER", 4).get(role);
            jdbc.update("INSERT INTO role (id, name) VALUES (?, ?)", roleId, role);
            jdbc.update("""
                    INSERT INTO "user" (id, role_id, email, full_name, password, is_active, cinema_id, auth_version)
                    VALUES (?, ?, ?, ?, ?, 1, 1, 0)
                    """, id, roleId, role + "@auth.test", role, encoded);
            id++;
        }
        jdbc.update("""
                INSERT INTO "user"(id, role_id, email, full_name, password, is_active)
                VALUES (5, 1, 'operator@auth.test', 'Operator', ?, 1)
                """, encoded);
        when(schedules.getShiftTemplates()).thenReturn(List.of());
        when(assistant.chat(any(), any(), any())).thenReturn(new AssistantChatResponse("Có phim", "tool", "trace"));
    }

    private User user(String role) { return users.findByEmail(role + "@auth.test"); }
    private int countSessions() { return jdbc.queryForObject("SELECT COUNT(*) FROM employee_sessions", Integer.class); }
    private MockHttpServletRequestBuilder csrf(MockHttpServletRequestBuilder request) {
        return request.cookie(new Cookie("XSRF-TOKEN", "csrf-test")).header("X-XSRF-TOKEN", "csrf-test");
    }
    private MvcResult login(String role, Cookie... previous) throws Exception {
        var request = csrf(post("/api/auth/login"));
        if (previous.length > 0) request.cookie(previous);
        return mvc.perform(request.contentType("application/json")
                .content(json.writeValueAsString(Map.of("email", role + "@auth.test", "password", "test-password"))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.role").value(role))
                .andExpect(jsonPath("$.data.accessToken").doesNotExist())
                .andExpect(jsonPath("$.data.refreshToken").doesNotExist()).andReturn();
    }
    private Cookie responseCookie(MvcResult result, String name) {
        Cookie cookie = result.getResponse().getCookie(name);
        assertNotNull(cookie);
        return cookie;
    }
    private Cookie session(String role) throws Exception { return responseCookie(login(role), "employee_session"); }
    private void authenticated(Cookie cookie, int expected) throws Exception {
        mvc.perform(get("/api/users/me").cookie(cookie)).andExpect(status().is(expected));
    }
    private String signed(User user, String type, Integer version) {
        var builder = Jwts.builder().subject(user.getEmail()).issuedAt(Date.from(clock.instant()))
                .expiration(Date.from(clock.instant().plus(Duration.ofDays(7))));
        if (type != null) builder.claim("typ", type);
        if (version != null) builder.claim("ver", version);
        return builder.signWith(Keys.hmacShaKeyFor(KEY.getBytes(StandardCharsets.UTF_8))).compact();
    }

    @ParameterizedTest @ValueSource(strings = {"ADMIN", "MANAGER", "STAFF"})
    void employeeLoginStoresOneSessionWithoutJwt(String role) throws Exception {
        MvcResult result = login(role);
        Cookie sid = responseCookie(result, "employee_session");
        assertEquals(1, countSessions());
        assertEquals(43, sid.getValue().length());
        assertEquals(32, Base64.getUrlDecoder().decode(sid.getValue()).length);
        assertTrue(sid.isHttpOnly());
        assertFalse(sid.getSecure());
        assertEquals("Lax", sid.getAttribute("SameSite"));
        assertEquals("/", sid.getPath());
        assertEquals(8 * 3600, sid.getMaxAge());
        assertEquals(0, responseCookie(result, "access_token").getMaxAge());
        assertEquals(0, responseCookie(result, "refresh_token").getMaxAge());
        String stored = jdbc.queryForObject("SELECT token_hash FROM employee_sessions", String.class);
        assertTrue(stored != null && stored.matches("[a-f0-9]{64}"));
        assertFalse(sid.getValue().equals(stored));
        assertEquals(START, jdbc.queryForObject("SELECT created_at FROM employee_sessions", OffsetDateTime.class).toInstant());
    }

    @Test
    void clientLoginUsesStatelessAccessAndRefresh() throws Exception {
        MvcResult result = login("CLIENT");
        assertEquals(0, countSessions());
        var access = jwt.parseClaims(responseCookie(result, "access_token").getValue(), TokenType.ACCESS);
        var refresh = jwt.parseClaims(responseCookie(result, "refresh_token").getValue(), TokenType.REFRESH);
        assertEquals(START.plusSeconds(900), access.getExpiration().toInstant());
        assertEquals(START.plus(Duration.ofDays(7)), refresh.getExpiration().toInstant());
        assertEquals(0, access.get("ver", Integer.class));
        assertEquals(0, responseCookie(result, "employee_session").getMaxAge());
    }

    @ParameterizedTest @ValueSource(strings = {"ADMIN", "MANAGER", "STAFF"})
    void employeeSessionPreservesApiPermissions(String role) throws Exception {
        Cookie sid = session(role);
        mvc.perform(get("/api/staff/shifts").cookie(sid)).andExpect(status().isOk());
        if (role.equals("STAFF")) {
            mvc.perform(get("/api/users").cookie(sid)).andExpect(status().isForbidden());
        } else {
            mvc.perform(csrf(post("/api/staff/schedule/urgent-requests")).cookie(sid)
                    .contentType("application/json").content("{\"scheduleId\":1,\"type\":\"LEAVE\",\"reason\":\"test\"}"))
                    .andExpect(status().isForbidden());
        }
    }

    @ParameterizedTest @ValueSource(strings = {"ADMIN", "MANAGER", "STAFF"})
    void employeeAccessJwtIsRejectedInCookieAndBearer(String role) throws Exception {
        String token = signed(user(role), "access", 0);
        mvc.perform(get("/api/users/me").cookie(new Cookie("access_token", token))).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/users/me").header(HttpHeaders.AUTHORIZATION, "Bearer " + token)).andExpect(status().isUnauthorized());
        assertThrows(IllegalArgumentException.class, () -> jwt.generateAccessToken(user(role)));
        assertThrows(IllegalArgumentException.class, () -> jwt.generateRefreshToken(user(role)));
    }

    private MvcResult oauth(String role, Cookie... old) throws Exception {
        User user = user(role);
        jdbc.update("INSERT INTO oauth_identity(user_id, provider, provider_subject) VALUES (?, 'google', ?)", user.getId(), role);
        when(providers.validateProvider("google")).thenReturn("google");
        when(providers.exchangeCode("google", "test-code"))
                .thenReturn(new OAuthProviderClient.Profile(role, "ignored@provider.test", "Provider"));
        var request = get("/api/auth/oauth2/google/callback").param("code", "test-code").param("state", "test-state")
                .cookie(new Cookie("oauth_state_google", "test-state"));
        if (old.length > 0) request.cookie(old);
        return mvc.perform(request)
                .andExpect(status().isFound()).andReturn();
    }

    @ParameterizedTest @ValueSource(strings = {"ADMIN", "MANAGER", "STAFF"})
    void linkedEmployeeOAuthUsesSession(String role) throws Exception {
        Cookie old = session(role);
        MvcResult result = oauth(role, old);
        assertEquals(1, countSessions());
        assertTrue(responseCookie(result, "employee_session").getMaxAge() > 0);
        assertEquals(0, responseCookie(result, "access_token").getMaxAge());
        assertEquals(0, responseCookie(result, "refresh_token").getMaxAge());
        authenticated(old, 401);
        authenticated(responseCookie(result, "employee_session"), 200);
    }

    @Test
    void linkedClientOAuthUsesJwtAndDeletesOldEmployeeSession() throws Exception {
        Cookie old = session("ADMIN");
        MvcResult result = oauth("CLIENT", old);
        assertEquals(0, countSessions());
        jwt.parseClaims(responseCookie(result, "access_token").getValue(), TokenType.ACCESS);
        jwt.parseClaims(responseCookie(result, "refresh_token").getValue(), TokenType.REFRESH);
        authenticated(old, 401);
    }

    @ParameterizedTest @ValueSource(strings = {"ADMIN", "MANAGER", "STAFF"})
    void logoutRevokesOnlyThisDeviceAndIsIdempotent(String role) throws Exception {
        Cookie first = session(role), second = session(role);
        assertEquals(2, countSessions());
        for (int i = 0; i < 2; i++) {
            mvc.perform(csrf(post("/api/auth/logout")).cookie(first)).andExpect(status().isOk())
                    .andExpect(cookie().maxAge("employee_session", 0)).andExpect(cookie().maxAge("access_token", 0))
                    .andExpect(cookie().maxAge("refresh_token", 0));
        }
        authenticated(first, 401);
        authenticated(second, 200);
        assertEquals(1, countSessions());
    }

    @ParameterizedTest @ValueSource(strings = {"STAFF", "MANAGER"})
    void clientPromotionRejectsExistingJwt(String role) throws Exception {
        MvcResult result = login("CLIENT");
        jdbc.update("UPDATE \"user\" SET role_id = ? WHERE id = 4", user(role).getRoleId());
        authenticated(responseCookie(result, "access_token"), 401);
        mvc.perform(csrf(post("/api/auth/refresh")).cookie(responseCookie(result, "refresh_token")))
                .andExpect(status().isUnauthorized());
    }

    @ParameterizedTest @ValueSource(strings = {"STAFF", "MANAGER"})
    void employeeDemotionToClientRejectsExistingSession(String role) throws Exception {
        Cookie sid = session(role);
        jdbc.update("UPDATE \"user\" SET role_id = 2 WHERE id = ?", user(role).getId());
        authenticated(sid, 401);
    }

    @Test
    void staffPromotionAndBranchChangeTakeEffectOnSameSession() throws Exception {
        Cookie sid = session("STAFF");
        mvc.perform(get("/api/users").cookie(sid)).andExpect(status().isForbidden());
        jdbc.update("UPDATE \"user\" SET role_id = 4, cinema_id = 9 WHERE id = 3");
        mvc.perform(get("/api/users").cookie(sid)).andExpect(status().isOk());
        mvc.perform(get("/api/users/me").cookie(sid)).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.role").value("MANAGER")).andExpect(jsonPath("$.data.cinemaId").value(9));
    }

    @Test
    void refreshIssuesOnlyNewAccessAndNeverRotatesRefresh() throws Exception {
        Cookie refresh = responseCookie(login("CLIENT"), "refresh_token");
        clock.advance(Duration.ofMinutes(16));
        MvcResult result = mvc.perform(csrf(post("/api/auth/refresh")).cookie(refresh)).andExpect(status().isOk()).andReturn();
        assertEquals(1, result.getResponse().getHeaders(HttpHeaders.SET_COOKIE).size());
        assertNull(result.getResponse().getCookie("refresh_token"));
        jwt.parseClaims(responseCookie(result, "access_token").getValue(), TokenType.ACCESS);
        jwt.parseClaims(refresh.getValue(), TokenType.REFRESH);
    }

    @Test
    void tokenTypesMissingClaimsAndExpiredTokensAreRejected() throws Exception {
        MvcResult result = login("CLIENT");
        String access = responseCookie(result, "access_token").getValue();
        String refresh = responseCookie(result, "refresh_token").getValue();
        assertThrows(RuntimeException.class, () -> jwt.parseClaims(refresh, TokenType.ACCESS));
        assertThrows(RuntimeException.class, () -> jwt.parseClaims(access, TokenType.REFRESH));
        authenticated(new Cookie("access_token", refresh), 401);
        mvc.perform(get("/api/users/me").header("Authorization", "Bearer " + refresh)).andExpect(status().isUnauthorized());
        for (String token : List.of(access, signed(user("CLIENT"), null, 0), signed(user("CLIENT"), "access", null))) {
            mvc.perform(csrf(post("/api/auth/refresh")).cookie(new Cookie("refresh_token", token))).andExpect(status().isUnauthorized());
        }
        authenticated(new Cookie("access_token", signed(user("CLIENT"), null, 0)), 401);
        authenticated(new Cookie("access_token", signed(user("CLIENT"), "access", null)), 401);
        clock.advance(Duration.ofDays(7));
        mvc.perform(csrf(post("/api/auth/refresh")).cookie(new Cookie("refresh_token", refresh))).andExpect(status().isUnauthorized());
    }

    @Test
    void sessionPresencePreventsBearerFallbackAndRequiresCsrf() throws Exception {
        String bearer = jwt.generateAccessToken(user("CLIENT"));
        for (String raw : List.of("", "invalid")) {
            mvc.perform(get("/api/users/me").cookie(new Cookie("employee_session", raw))
                    .header("Authorization", "Bearer " + bearer)).andExpect(status().isUnauthorized());
            mvc.perform(post("/api/bookings/calculate").cookie(new Cookie("employee_session", raw))
                    .header("Authorization", "Bearer " + bearer)).andExpect(status().isForbidden());
        }
    }

    @ParameterizedTest @ValueSource(strings = {"ADMIN", "MANAGER", "STAFF", "CLIENT"})
    void assistantJwtIsBearerOnlyAndLimitedToSafeMethods(String role) throws Exception {
        String token = jwt.generateAssistantToken(user(role));
        assertEquals(START.plusSeconds(300), jwt.parseClaims(token, TokenType.ASSISTANT).getExpiration().toInstant());
        authenticated(new Cookie("access_token", token), 401);
        mvc.perform(get("/api/users/me").header("Authorization", "Bearer " + token)).andExpect(status().isOk());
        for (var request : List.of(post("/api/bookings/create"), post("/api/auth/logout"),
                put("/api/users/me"), delete("/api/movies/delete-movies/1"))) {
            mvc.perform(request.header("Authorization", "Bearer " + token).contentType("application/json").content("{}"))
                    .andExpect(status().isForbidden());
        }
        mvc.perform(post("/api/bookings/calculate").header("Authorization", "Bearer " + token)
                .contentType("application/json").content("{\"showtimeId\":1,\"seatIds\":[1]}"))
                .andExpect(status().isOk());
        mvc.perform(post("/api/admin/marketing/drafts").header("Authorization", "Bearer " + token)
                .contentType("application/json").content("{\"movieId\":1,\"channel\":\"sms\"}"))
                .andExpect(status().is(AccountRoles.isEmployee(role) && !role.equals("STAFF") ? 200 : 403));
        clock.advance(Duration.ofMinutes(5));
        mvc.perform(get("/api/users/me").header("Authorization", "Bearer " + token)).andExpect(status().isUnauthorized());
    }

    @ParameterizedTest @ValueSource(strings = {"ADMIN", "MANAGER", "STAFF", "CLIENT"})
    void zobotReceivesNewAssistantJwtForEveryRole(String role) throws Exception {
        MvcResult signedIn = login(role);
        Cookie credential = responseCookie(signedIn, AccountRoles.isEmployee(role) ? "employee_session" : "access_token");
        mvc.perform(csrf(post("/api/assistant/chat")).cookie(credential).contentType("application/json")
                .content("{\"messages\":[{\"role\":\"user\",\"content\":\"Phim nào đang chiếu?\"}]}"))
                .andExpect(status().isOk());
        var token = org.mockito.ArgumentCaptor.forClass(String.class);
        var principal = org.mockito.ArgumentCaptor.forClass(AuthUserPrincipal.class);
        verify(assistant).chat(principal.capture(), any(), token.capture());
        assertEquals(role, principal.getValue().role());
        var claims = jwt.parseClaims(token.getValue(), TokenType.ASSISTANT);
        assertEquals(user(role).getEmail(), claims.getSubject());
        assertEquals(0, claims.get("ver", Integer.class));
        assertFalse(credential.getValue().equals(token.getValue()));
    }

    @Test
    void idleAbsoluteExpiryAndTouchAreControlledByClock() throws Exception {
        Cookie sid = session("STAFF");
        authenticated(sid, 200);
        clock.advance(Duration.ofMinutes(5));
        authenticated(sid, 200);
        assertEquals(START, lastSeen());
        clock.advance(Duration.ofSeconds(1));
        authenticated(sid, 200);
        assertEquals(clock.instant(), lastSeen());
        var touched = lastSeen();
        clock.advance(Duration.ofMinutes(4));
        authenticated(sid, 200);
        assertEquals(touched, lastSeen());
        clock.advance(Duration.ofMinutes(26));
        authenticated(sid, 401);
        sessions.deleteExpired();
        assertEquals(0, countSessions());
        sid = session("STAFF");
        for (int i = 0; i < 47; i++) {
            clock.advance(Duration.ofMinutes(10));
            authenticated(sid, 200);
        }
        clock.advance(Duration.ofMinutes(10));
        authenticated(sid, 401);
        sessions.deleteExpired();
        assertEquals(0, countSessions());
    }

    private Instant lastSeen() {
        return jdbc.queryForObject("SELECT last_seen_at FROM employee_sessions", OffsetDateTime.class).toInstant();
    }

    static Stream<Arguments> revocations() {
        return Stream.of("password", "forgot", "admin-reset", "lock-unlock").flatMap(operation ->
                Stream.of("ADMIN", "MANAGER", "STAFF", "CLIENT").map(role -> Arguments.of(operation, role)));
    }

    @ParameterizedTest @MethodSource("revocations")
    void authVersionRevokesEveryCredentialAfterAccountChanges(String operation, String role) throws Exception {
        User target = user(role);
        int id = target.getId(), actualRole = target.getRoleId();
        // Exercise all four real credential types against the same account/version, on each allowed role group.
        jdbc.update("UPDATE \"user\" SET role_id = 2 WHERE id = ?", id);
        target = users.findById(id);
        String access = jwt.generateAccessToken(target), refresh = jwt.generateRefreshToken(target);
        authenticated(new Cookie("access_token", access), 200);
        jdbc.update("UPDATE \"user\" SET role_id = 3 WHERE id = ?", id);
        String session = sessions.create(users.findById(id), null, null);
        authenticated(new Cookie("employee_session", session), 200);
        jdbc.update("UPDATE \"user\" SET role_id = ? WHERE id = ?", actualRole, id);
        String delegated = jwt.generateAssistantToken(users.findById(id));
        Otp otp = new Otp(target.getEmail(), "654321", Otp.OtpPurpose.TWO_FACTOR, LocalDateTime.now().plusMinutes(5));
        when(otps.findLatestValid(eq(target.getEmail()), any())).thenReturn(Optional.of(otp));
        Cookie credential = new Cookie(AccountRoles.isEmployee(role) ? "employee_session" : "access_token",
                AccountRoles.isEmployee(role) ? session : access);
        switch (operation) {
            case "password" -> mvc.perform(csrf(post("/api/auth/password/verify")).cookie(credential)
                    .contentType("application/json").content("{\"otp\":\"654321\",\"newPassword\":\"changed-password\"}"))
                    .andExpect(status().isOk());
            case "forgot" -> mvc.perform(csrf(post("/api/auth/forgot/verify")).contentType("application/json")
                    .content(json.writeValueAsString(Map.of("email", target.getEmail(), "otp", "654321", "newPassword", "changed-password"))))
                    .andExpect(status().isOk());
            case "admin-reset" -> mvc.perform(csrf(put("/api/users/" + id)).cookie(operatorSession())
                    .contentType("application/json").content(json.writeValueAsString(Map.of("password", "admin-reset"))))
                    .andExpect(status().isOk());
            case "lock-unlock" -> {
                Cookie operator = operatorSession();
                mvc.perform(csrf(put("/api/users/" + id + "/lock")).cookie(operator)).andExpect(status().isOk());
                mvc.perform(csrf(put("/api/users/" + id + "/unlock")).cookie(operator)).andExpect(status().isOk());
            }
            default -> fail("Unexpected operation");
        }
        assertEquals(1, users.findById(id).getAuthVersion());
        mvc.perform(get("/api/users/me").header("Authorization", "Bearer " + delegated)).andExpect(status().isUnauthorized());
        jdbc.update("UPDATE \"user\" SET role_id = 2 WHERE id = ?", id);
        authenticated(new Cookie("access_token", access), 401);
        mvc.perform(csrf(post("/api/auth/refresh")).cookie(new Cookie("refresh_token", refresh))).andExpect(status().isUnauthorized());
        jdbc.update("UPDATE \"user\" SET role_id = 3 WHERE id = ?", id);
        authenticated(new Cookie("employee_session", session), 401);
    }

    private Cookie operatorSession() {
        return new Cookie("employee_session", sessions.create(users.findByEmail("operator@auth.test"), null, null));
    }

    @ParameterizedTest @ValueSource(strings = {"ADMIN", "MANAGER", "STAFF", "CLIENT"})
    void passwordLoginDeletesPresentedSessionRegardlessOfNewRole(String role) throws Exception {
        Cookie old = operatorSession(), otherDevice = operatorSession();
        MvcResult result = login(role, old);
        authenticated(old, 401);
        authenticated(otherDevice, 200);
        assertEquals(AccountRoles.isEmployee(role) ? 2 : 1, countSessions());
        if (AccountRoles.isEmployee(role)) authenticated(responseCookie(result, "employee_session"), 200);
        else authenticated(responseCookie(result, "access_token"), 200);
    }

    @Test
    void profileUpdatesDoNotRevokeAndPasswordPlusLockIncrementsOnlyOnce() throws Exception {
        User employee = user("STAFF");
        Cookie sid = session("STAFF");
        var update = new UpdateUserRequestDTO(); update.setFullName("New name"); users.updateUser(employee.getId(), update);
        assertEquals(0, users.findById(employee.getId()).getAuthVersion());
        authenticated(sid, 200);
        update.setPassword("new-password-hash"); update.setIsActive(0); users.updateUser(employee.getId(), update);
        assertEquals(1, users.findById(employee.getId()).getAuthVersion());
    }

    @Test
    void unknownAndNullRolesCannotSignIn() {
        User unknown = user("CLIENT"); unknown.setRoleName("EMPLOYEE");
        assertThrows(com.cinezo.service.auth.exceptions.AuthException.class, () -> auth.signIn(unknown, null, null, null));
        unknown.setRoleName(null);
        assertThrows(com.cinezo.service.auth.exceptions.AuthException.class, () -> auth.signIn(unknown, null, null, null));
        assertEquals(0, countSessions());
    }
}

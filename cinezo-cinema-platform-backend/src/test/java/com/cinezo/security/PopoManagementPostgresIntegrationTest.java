package com.cinezo.security;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.MockMvcPrint;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

import com.cinezo.repositories.users.UserRepository;
import com.cinezo.service.auth.EmployeeSessionService;
import com.cinezo.service.pricing.VoucherService;
import com.cinezo.dtos.pricing.VoucherRequest;
import com.cinezo.models.Enum.DiscountType;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.Cookie;

/** Real HTTP security, JDBC and V1–V4 in an isolated PostgreSQL schema. */
@EnabledIfEnvironmentVariable(named = "PG_TEST_DB_URL", matches = "jdbc:postgresql://.*")
@SpringBootTest(properties = {"spring.sql.init.mode=never", "spring.flyway.enabled=true",
        "spring.flyway.locations=classpath:db/migration/postgresql", "app.rate-limit.enabled=false"})
@AutoConfigureMockMvc(print = MockMvcPrint.NONE)
@ActiveProfiles("test")
@Transactional
class PopoManagementPostgresIntegrationTest {
    private static final String SCHEMA = "popo_" + UUID.randomUUID().toString().replace("-", "");
    private static JdbcTemplate setup;
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired UserRepository users;
    @Autowired EmployeeSessionService sessions;
    @Autowired PasswordEncoder passwords;
    @Autowired ObjectMapper json;
    @Autowired VoucherService vouchers;
    @Autowired PlatformTransactionManager transactions;

    @DynamicPropertySource
    static void postgres(DynamicPropertyRegistry properties) {
        String url = System.getenv("PG_TEST_DB_URL");
        var source = new DriverManagerDataSource(url, System.getenv("PG_TEST_DB_USERNAME"),
                System.getenv("PG_TEST_DB_PASSWORD"));
        setup = new JdbcTemplate(source);
        setup.execute("CREATE SCHEMA " + SCHEMA);
        properties.add("spring.datasource.url", () -> url + (url.contains("?") ? "&" : "?") + "currentSchema=" + SCHEMA);
        properties.add("spring.datasource.username", () -> System.getenv("PG_TEST_DB_USERNAME"));
        properties.add("spring.datasource.password", () -> System.getenv("PG_TEST_DB_PASSWORD"));
        properties.add("spring.datasource.driver-class-name", () -> "org.postgresql.Driver");
        properties.add("spring.flyway.default-schema", () -> SCHEMA);
    }

    @AfterAll
    static void removeOnlyThisTestsSchema() {
        if (setup != null) setup.execute("DROP SCHEMA " + SCHEMA + " CASCADE");
    }

    @BeforeEach
    void actors() {
        jdbc.update("INSERT INTO cinema(id, name) VALUES (100, 'Test cinema'), (101, 'Other cinema')");
        for (String role : new String[]{"ADMIN", "CLIENT", "STAFF", "MANAGER"}) {
            jdbc.update("""
                    INSERT INTO "user"(role_id, cinema_id, full_name, email, password, is_active, position)
                    SELECT id, 100, ?, ?, ?, 1, ? FROM role WHERE name = ?
                    """, role, role + "@popo.test", passwords.encode("test-password"),
                    role.equals("MANAGER") ? "MANAGER" : role.equals("STAFF") ? "TICKET_SELLER" : null, role);
        }
        assertEquals(Map.of(1, "ADMIN", 2, "CLIENT", 3, "STAFF", 4, "MANAGER"),
                jdbc.query("SELECT id, name FROM role", rs -> {
                    var roles = new java.util.HashMap<Integer, String>();
                    while (rs.next()) roles.put(rs.getInt(1), rs.getString(2));
                    return roles;
                }));
    }

    private Cookie actor(String role) {
        var user = users.findByEmail(role + "@popo.test");
        return new Cookie(role.equals("CLIENT") ? "access_token" : "employee_session",
                role.equals("CLIENT") ? jwt.generateAccessToken(user) : sessions.create(user, null, null));
    }

    @Autowired JwtService jwt;

    private MockHttpServletRequestBuilder csrf(MockHttpServletRequestBuilder request) {
        return request.cookie(new Cookie("XSRF-TOKEN", "test-csrf")).header("X-XSRF-TOKEN", "test-csrf");
    }

    private int id(String role) { return users.findByEmail(role + "@popo.test").getId(); }

    @ParameterizedTest
    @ValueSource(strings = {"MANAGER", "STAFF"})
    void createAndEditEmployeeUsingNamesThenLogin(String role) throws Exception {
        String email = "new-" + role + "@popo.test";
        var data = Map.of("fullName", "New employee", "email", email, "password", "new-password",
                "role", role, "cinemaId", 100, "position", "TICKET_SELLER");
        mvc.perform(csrf(multipart("/api/users/manage").file(new MockMultipartFile("data", "", "application/json",
                json.writeValueAsBytes(data)))).cookie(actor("ADMIN"))).andExpect(status().isCreated());
        var saved = users.findByEmail(email);
        assertNotNull(saved);
        assertEquals(role, saved.getRoleName());
        assertEquals(role.equals("MANAGER") ? 4 : 3, saved.getRoleId());
        assertTrue(passwords.matches("new-password", saved.getPassword()));
        assertEquals(role.equals("MANAGER") ? "MANAGER" : "TICKET_SELLER", saved.getPosition().name());
        var edit = Map.of("fullName", "Edited employee", "role", role, "position", "TICKET_CHECKER",
                "password", "edited-password", "cinemaId", 100);
        mvc.perform(csrf(multipart("/api/users/manage/" + saved.getId()).file(new MockMultipartFile("data", "",
                "application/json", json.writeValueAsBytes(edit))).with(r -> { r.setMethod("PUT"); return r; }))
                .cookie(actor("ADMIN"))).andExpect(status().isOk());
        saved = users.findByEmail(email);
        assertEquals(role, saved.getRoleName());
        assertTrue(passwords.matches("edited-password", saved.getPassword()));
        mvc.perform(csrf(post("/api/auth/login")).contentType("application/json")
                .content(json.writeValueAsBytes(Map.of("email", email, "password", "edited-password"))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.role").value(role))
                .andExpect(cookie().exists("employee_session"))
                .andExpect(cookie().maxAge("access_token", 0));
    }

    @Test
    void jsonPasswordUpdateHashesAndLockedLoginExplainsReason() throws Exception {
        mvc.perform(csrf(put("/api/users/" + id("STAFF"))).cookie(actor("ADMIN"))
                .contentType("application/json").content("{\"password\":\"plain-new-password\",\"role\":\"STAFF\"}"))
                .andExpect(status().isOk());
        var saved = users.findById(id("STAFF"));
        assertTrue(passwords.matches("plain-new-password", saved.getPassword()));
        assertNotEquals("plain-new-password", saved.getPassword());
        mvc.perform(csrf(put("/api/users/" + saved.getId() + "/lock")).cookie(actor("ADMIN")))
                .andExpect(status().isOk());
        mvc.perform(csrf(post("/api/auth/login")).contentType("application/json")
                .content("{\"email\":\"STAFF@popo.test\",\"password\":\"plain-new-password\"}"))
                .andExpect(status().isUnauthorized()).andExpect(jsonPath("$.message").value("Tài khoản đã bị khóa"));
    }

    @Test
    void staffAndCustomerListsSeparateV1Roles() throws Exception {
        mvc.perform(get("/api/users").param("roleId", "4").cookie(actor("ADMIN")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].role").value("MANAGER"));
        mvc.perform(get("/api/users/staffs").cookie(actor("ADMIN")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.meta.total").value(2))
                .andExpect(jsonPath("$.data[?(@.role == 'CLIENT')]").isEmpty());
        mvc.perform(get("/api/users/customers").cookie(actor("ADMIN")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.meta.total").value(1))
                .andExpect(jsonPath("$.data[0].role").value("CLIENT"));
        mvc.perform(get("/api/users/staffs").cookie(actor("MANAGER")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.meta.total").value(1))
                .andExpect(jsonPath("$.data[0].role").value("STAFF"));
    }

    @Test
    void managerCannotPromoteMoveOrLockAnotherManager() throws Exception {
        for (var body : new String[]{"{\"role\":\"MANAGER\"}", "{\"cinemaId\":101}"}) {
            mvc.perform(csrf(put("/api/users/" + id("STAFF"))).cookie(actor("MANAGER"))
                    .contentType("application/json").content(body)).andExpect(status().isForbidden());
        }
        jdbc.update("UPDATE \"user\" SET cinema_id = 101 WHERE id = ?", id("STAFF"));
        mvc.perform(csrf(put("/api/users/" + id("STAFF") + "/lock")).cookie(actor("MANAGER")))
                .andExpect(status().isForbidden());
        mvc.perform(csrf(put("/api/users/" + id("MANAGER") + "/lock")).cookie(actor("MANAGER")))
                .andExpect(status().isForbidden());
    }

    @ParameterizedTest
    @ValueSource(strings = {"ADMIN", "CLIENT"})
    void employeeRequestsRejectNonEmployeeRoles(String role) throws Exception {
        mvc.perform(csrf(post("/api/users")).cookie(actor("ADMIN")).contentType("application/json")
                .content(json.writeValueAsBytes(Map.of("role", role)))).andExpect(status().isBadRequest());
        mvc.perform(csrf(put("/api/users/" + id("STAFF"))).cookie(actor("ADMIN")).contentType("application/json")
                .content(json.writeValueAsBytes(Map.of("role", role)))).andExpect(status().isBadRequest());
    }

    private Map<String, String> voucherFields(String code) {
        var fields = new java.util.HashMap<String, String>();
        fields.putAll(Map.of("code", code, "description", "Ưu đãi khách hàng", "discount_type", "PERCENT",
                "discount_value", "10", "min_order_amount", "100000", "start_at", "2020-01-01",
                "end_at", "2099-01-01", "usage_limit", "10"));
        return fields;
    }

    private MockHttpServletRequestBuilder voucherForm(String method, String path, Map<String, String> fields) {
        var request = multipart(path).with(r -> { r.setMethod(method); return r; });
        fields.forEach(request::param);
        return csrf(request);
    }

    private int createVoucher(String code) throws Exception {
        var result = mvc.perform(voucherForm("POST", "/api/vouchers", voucherFields(code)).cookie(actor("ADMIN")))
                .andExpect(status().isCreated()).andReturn();
        return json.readTree(result.getResponse().getContentAsString()).path("data").path("id").asInt();
    }

    @ParameterizedTest
    @ValueSource(strings = {"ADMIN", "MANAGER", "STAFF", "CLIENT"})
    void voucherCrudIsRestrictedToAdminAndManager(String role) throws Exception {
        int voucher = createVoucher("INITIAL");
        boolean allowed = role.equals("ADMIN") || role.equals("MANAGER");
        mvc.perform(get("/api/vouchers").cookie(actor(role)))
                .andExpect(status().is(allowed ? 200 : 403));
        mvc.perform(get("/api/vouchers/" + voucher).cookie(actor(role)))
                .andExpect(status().is(allowed ? 200 : 403));
        mvc.perform(voucherForm("POST", "/api/vouchers", voucherFields("SECOND")).cookie(actor(role)))
                .andExpect(status().is(allowed ? 201 : 403));
        mvc.perform(voucherForm("PUT", "/api/vouchers/" + voucher, voucherFields("EDITED")).cookie(actor(role)))
                .andExpect(status().is(allowed ? 200 : 403));
        mvc.perform(csrf(delete("/api/vouchers/" + voucher)).cookie(actor(role)))
                .andExpect(status().is(allowed ? 200 : 403));
        mvc.perform(get("/api/vouchers/offers").cookie(actor(role))).andExpect(status().isOk());
        mvc.perform(get("/api/vouchers/check").param("code", allowed ? "SECOND" : "INITIAL")
                .param("price", "150000").cookie(actor(role))).andExpect(status().isOk());
    }

    @Test
    void voucherPaginationDatesCaseInsensitiveCodeAndProtectedUsage() throws Exception {
        int first = createVoucher("summer");
        mvc.perform(get("/api/vouchers").param("page", "1").param("perPage", "1").cookie(actor("ADMIN")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.meta.total").value(1))
                .andExpect(jsonPath("$.data[0].startAt").value("2020-01-01T00:00:00"))
                .andExpect(jsonPath("$.data[0].endAt").value("2099-01-01T23:59:59"))
                .andExpect(jsonPath("$.data[0].usedCount").value(0));
        mvc.perform(voucherForm("POST", "/api/vouchers", voucherFields("SuMmEr")).cookie(actor("ADMIN")))
                .andExpect(status().isConflict());
        int second = createVoucher("WINTER");
        mvc.perform(voucherForm("PUT", "/api/vouchers/" + second, voucherFields("sUmMeR")).cookie(actor("ADMIN")))
                .andExpect(status().isConflict());
        for (String field : new String[]{"used_count", "usedCount"}) {
            var fields = voucherFields("ATTACK"); fields.put(field, "9");
            mvc.perform(voucherForm("POST", "/api/vouchers", fields).cookie(actor("ADMIN")))
                    .andExpect(status().isBadRequest());
            mvc.perform(voucherForm("PUT", "/api/vouchers/" + first, fields).cookie(actor("ADMIN")))
                    .andExpect(status().isBadRequest());
        }
        mvc.perform(get("/api/vouchers").param("perPage", "1").cookie(actor("ADMIN")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.meta.total").value(2))
                .andExpect(jsonPath("$.data.length()").value(1));
        mvc.perform(get("/api/vouchers").param("search", "summ").cookie(actor("ADMIN")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.meta.total").value(1));
        mvc.perform(get("/api/vouchers/check").param("code", "sUmMeR").param("price", "150000"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.discountAmount").value(15000));
        mvc.perform(get("/api/vouchers/offers")).andExpect(status().isOk());
        mvc.perform(get("/api/vouchers")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/public/vouchers")).andExpect(status().isNotFound());
    }

    @ParameterizedTest
    @CsvSource({"PERCENT,0", "PERCENT,0.5", "PERCENT,101", "AMOUNT,0", "AMOUNT,-1"})
    void invalidVoucherDiscountIsRejected(String type, String value) throws Exception {
        var fields = voucherFields("BAD"); fields.put("discount_type", type); fields.put("discount_value", value);
        mvc.perform(voucherForm("POST", "/api/vouchers", fields).cookie(actor("ADMIN")))
                .andExpect(status().isBadRequest());
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM voucher", Integer.class));
    }

    @Test
    void invalidDatesMinimumAndUsedLimitAreRejectedAndExpiredVouchersStayOutOfOffers() throws Exception {
        int voucher = createVoucher("USED");
        jdbc.update("UPDATE voucher SET used_count = 3 WHERE id = ?", voucher);
        for (var change : new String[][]{{"usage_limit", "2"}, {"min_order_amount", "-1"},
                {"end_at", "2019-01-01"}, {"end_at", "bad-date"}}) {
            var fields = voucherFields("USED"); fields.put(change[0], change[1]);
            mvc.perform(voucherForm("PUT", "/api/vouchers/" + voucher, fields).cookie(actor("ADMIN")))
                    .andExpect(status().isBadRequest());
        }
        mvc.perform(csrf(delete("/api/vouchers/" + voucher)).cookie(actor("ADMIN")))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.message")
                        .value("Không thể xóa mã giảm giá đã có đơn hàng sử dụng"));
        var fields = voucherFields("EXPIRED"); fields.put("end_at", "2020-01-02");
        mvc.perform(voucherForm("POST", "/api/vouchers", fields).cookie(actor("ADMIN"))).andExpect(status().isCreated());
        mvc.perform(get("/api/vouchers/check").param("code", "EXPIRED").param("price", "150000"))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/vouchers/offers")).andExpect(status().isOk())
                .andExpect(jsonPath("$.data[?(@.code == 'EXPIRED')]").isEmpty());
        assertEquals(3, jdbc.queryForObject("SELECT used_count FROM voucher WHERE id = ?", Integer.class, voucher));
    }

    @Test
    void voucherReferencedByAnOrderCannotBeDeletedEvenBeforeUsageCounterIncrements() throws Exception {
        int voucher = createVoucher("ORDERED");
        int movie = jdbc.queryForObject("INSERT INTO movie(title, duration_minutes) VALUES ('Test', 100) RETURNING id", Integer.class);
        int room = jdbc.queryForObject("INSERT INTO room(cinema_id, name, total_seats) VALUES (100, 'R1', 10) RETURNING id", Integer.class);
        int showtime = jdbc.queryForObject("""
                INSERT INTO showtime(movie_id, room_id, start_time, end_time, base_price)
                VALUES (?, ?, '2099-01-01 10:00:00', '2099-01-01 12:00:00', 100000) RETURNING id
                """, Integer.class, movie, room);
        jdbc.update("INSERT INTO booking(showtime_id, voucher_id, total_price) VALUES (?, ?, 90000)", showtime, voucher);
        mvc.perform(csrf(delete("/api/vouchers/" + voucher)).cookie(actor("ADMIN")))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.message")
                        .value("Không thể xóa mã giảm giá đã có đơn hàng sử dụng"));
        assertTrue(jdbc.queryForObject("SELECT COUNT(*) FROM voucher WHERE id = ?", Integer.class, voucher) == 1);
    }

    @ParameterizedTest
    @CsvSource({"PERCENT,1", "PERCENT,100", "AMOUNT,0.01"})
    void discountBoundariesAndVietnamDateWindow(String type, String amount) throws Exception {
        var fields = voucherFields("BOUNDARY");
        fields.put("discount_type", type); fields.put("discount_value", amount);
        fields.put("min_order_amount", "0");
        fields.put("start_at", "2099-01-01T00:00:00Z"); fields.put("end_at", "2099-01-01");
        mvc.perform(voucherForm("POST", "/api/vouchers", fields).cookie(actor("ADMIN")))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.data.startAt").value("2099-01-01T07:00:00"))
                .andExpect(jsonPath("$.data.endAt").value("2099-01-01T23:59:59"));
        mvc.perform(get("/api/vouchers/offers")).andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].status").value("UPCOMING"))
                .andExpect(jsonPath("$.data[0].startAt").value("2099-01-01T07:00:00+07:00"));
        jdbc.update("UPDATE voucher SET used_count = usage_limit WHERE code = 'BOUNDARY'");
        mvc.perform(get("/api/vouchers/offers")).andExpect(status().isOk())
                .andExpect(jsonPath("$.data").isEmpty());
    }

    @Test
    void concurrentCaseVariantsCreateOnlyOneVoucher() throws Exception {
        var workers = Executors.newFixedThreadPool(2);
        var start = new CountDownLatch(1);
        String code = "RACE_" + UUID.randomUUID().toString().replace("-", "");
        try {
            var tasks = java.util.stream.Stream.of(code.toLowerCase(java.util.Locale.ROOT), code)
                    .map(variant -> workers.submit(() -> {
                        assertTrue(start.await(5, TimeUnit.SECONDS));
                        try {
                            vouchers.create(new VoucherRequest(variant, "Test", DiscountType.PERCENT,
                                    java.math.BigDecimal.TEN, java.math.BigDecimal.ZERO,
                                    "2020-01-01", "2099-01-01", 10));
                            return 201;
                        } catch (ResponseStatusException ex) {
                            return ex.getStatusCode().value();
                        }
                    })).toList();
            start.countDown();
            var statuses = new java.util.ArrayList<Integer>();
            for (var task : tasks) statuses.add(task.get(10, TimeUnit.SECONDS));
            statuses.sort(Integer::compareTo);
            assertEquals(java.util.List.of(201, 409), statuses);
            assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM voucher WHERE lower(code) = lower(?)",
                    Integer.class, code));
        } finally {
            workers.shutdownNow();
            assertTrue(workers.awaitTermination(5, TimeUnit.SECONDS));
            // Worker transactions committed independently; clean only this test's unique code.
            var cleanup = new TransactionTemplate(transactions);
            cleanup.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
            cleanup.executeWithoutResult(status -> jdbc.update("DELETE FROM voucher WHERE lower(code) = lower(?)", code));
        }
    }
}

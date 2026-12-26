package com.cinezo.controllers.admin;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.stream.Stream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.web.cors.CorsConfigurationSource;
import com.cinezo.controllers.client.PublicAssistantReadController;
import com.cinezo.dtos.reporting.BusinessReports.*;
import com.cinezo.repositories.reporting.BusinessReportRepository;
import com.cinezo.repositories.users.UserRepository;
import com.cinezo.security.*;
import com.cinezo.service.reporting.*;
import com.cinezo.service.assistant.MarketingDraftService;
@WebMvcTest({BusinessReportController.class,MarketingController.class,PublicAssistantReadController.class})
@Import({SecurityConfig.class,JwtAuthFilter.class,AuthCookieService.class,BusinessReportService.class,PublicAssistantReadService.class})
class BusinessReports2026_12_23ControllerTest {
    @org.springframework.test.context.bean.override.mockito.MockitoBean
    com.cinezo.service.auth.EmployeeSessionService employeeSessions;

    @Autowired MockMvc mvc;
    @Autowired BusinessReportService reports;
    @MockitoBean BusinessReportRepository repository;
    @MockitoBean MarketingDraftService drafts;
    @MockitoBean JwtService jwtService;
    @MockitoBean UserRepository userRepository;
    @MockitoBean(name="corsConfigurationSource") CorsConfigurationSource cors;
    static Stream<String> paths() { return Stream.of(
        "/api/admin/dashboard/reports/promotions", "/api/admin/dashboard/reports/revenue-forecast",
        "/api/admin/dashboard/reports/occupancy-forecast", "/api/admin/dashboard/insights/low-occupancy",
        "/api/admin/dashboard/insights/showtime-recommendations", "/api/admin/dashboard/insights/promotion-suggestions",
        "/api/admin/dashboard/reports/concessions", "/api/admin/marketing/brief"); }
    org.springframework.test.web.servlet.request.RequestPostProcessor actor(String role) {
        String token="test-"+role,email=role+"@test";
        var user=new com.cinezo.models.User(); user.setEmail(email); user.setRoleName(role);user.setCinemaId(1);user.setIsActive(1);
        com.cinezo.security.JwtTestClaims.stub(jwtService, token, email, "CLIENT".equals(role) ? JwtService.TokenType.ACCESS : JwtService.TokenType.ASSISTANT);
        when(userRepository.findByEmail(email)).thenReturn(user);
        return r->{r.addHeader("Authorization","Bearer "+token);return r;};
    }
    org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder request(String path) {
        return get(path).param("startDate","2026-12-01").param("endDate","2026-12-15")
            .param("horizonDays","7").param("date",LocalDate.now(java.time.ZoneId.of("Asia/Ho_Chi_Minh")).toString()).param("movieId","10");
    }
    @BeforeEach void setup() {
        when(jwtService.parseClaims(eq("invalid"),any())).thenThrow(new io.jsonwebtoken.JwtException("Invalid"));
        when(drafts.draft(any(),any())).thenAnswer(invocation->{
            org.springframework.security.core.Authentication auth=invocation.getArgument(0);
            com.cinezo.dtos.reporting.MarketingDraftRequest req=invocation.getArgument(1);
            var facts=reports.brief(auth,req.movieId(),req.cinemaId(),null,null);
            return new com.cinezo.dtos.reporting.MarketingDraftResponse(java.util.Map.of("text","Phim A"),facts,"Bản nháp — cần duyệt trước khi đăng","template");
        });
        when(repository.totals(any(),any(),any(),any())).thenReturn(new BusinessReportRepository.PaidTotals(0,0,BigDecimal.ZERO,BigDecimal.ZERO,BigDecimal.ZERO));
        when(repository.orders(any(),any(),any())).thenReturn(new BusinessReportRepository.Orders(0,0));
        when(repository.movie(10)).thenReturn(new MovieFacts(10,"Phim A","Drama",90,"T13","Tóm tắt",null,"NOW_SHOWING"));
    }
    @ParameterizedTest @MethodSource("paths") void reportRolesAndScope(String path) throws Exception {
        mvc.perform(request(path)).andExpect(status().isUnauthorized());
        for(String role:List.of("STAFF","CLIENT")) mvc.perform(request(path).with(actor(role))).andExpect(status().isForbidden());
        mvc.perform(request(path).with(actor("MANAGER")).param("cinemaId","2")).andExpect(status().isForbidden());
        mvc.perform(request(path).with(actor("MANAGER"))).andExpect(status().isOk()).andExpect(jsonPath("$.data.cinemaId").value(1));
        mvc.perform(request(path).with(actor("ADMIN"))).andExpect(status().isOk()).andExpect(jsonPath("$.data.cinemaId").isEmpty());
        mvc.perform(request(path).with(actor("ADMIN")).param("cinemaId","2")).andExpect(status().isOk()).andExpect(jsonPath("$.data.cinemaId").value(2));
    }
    @ParameterizedTest @MethodSource("paths") void invalidInputs(String path) throws Exception {
        var req=request(path).with(actor("ADMIN"));
        if(path.contains("revenue-forecast")) req.param("horizonDays","0");
        else if(path.contains("occupancy-forecast")) req.param("date","2020-01-01");
        else if(path.contains("recommendations")||path.contains("suggestions")) req.param("weeks","9");
        else req.param("endDate","2026-01-01");
        // Replace existing parameter values, not append.
        req.with(r->{ if(path.contains("revenue-forecast")) r.setParameter("horizonDays","0");
            else if(path.contains("occupancy-forecast")) r.setParameter("date","2020-01-01");
            else if(path.contains("recommendations")||path.contains("suggestions")) r.setParameter("weeks","9");
            else r.setParameter("endDate","2026-01-01");return r; });
        mvc.perform(req).andExpect(status().isBadRequest());
    }
    @Test void publicValidationAndWhitelistedPayload() throws Exception {
        when(repository.trending(any(),eq(10))).thenReturn(List.of(new Trending(1,10,"Phim A","poster","NOW_SHOWING")));
        mvc.perform(get("/api/public/movies/trending")).andExpect(status().isOk()).andExpect(jsonPath("$.data[0].rank").value(1))
            .andExpect(jsonPath("$.data[0].sold").doesNotExist()).andExpect(jsonPath("$.data[0].revenue").doesNotExist());
        mvc.perform(get("/api/public/movies/trending").param("limit","21")).andExpect(status().isBadRequest());
        for(String topic:List.of("refund_exchange","age_rating","food_and_drink","membership_points","payment_methods","ticket_pickup","other"))
            mvc.perform(get("/api/public/policies").param("topic",topic)).andExpect(status().isOk()).andExpect(jsonPath("$.data.status").value("DRAFT"));
        mvc.perform(get("/api/public/policies").param("topic","missing")).andExpect(status().isBadRequest());
    }
    @Test void draftSecurityAndValidation() throws Exception {
        String body="{\"movieId\":10,\"channel\":\"sms\"}";
        mvc.perform(post("/api/admin/marketing/drafts").header("Authorization","Bearer invalid").contentType("application/json").content(body)).andExpect(status().isUnauthorized());
        for(String role:List.of("STAFF","CLIENT")) mvc.perform(post("/api/admin/marketing/drafts").with(actor(role)).contentType("application/json").content(body)).andExpect(status().isForbidden());
        mvc.perform(post("/api/admin/marketing/drafts").with(actor("ADMIN")).contentType("application/json").content("{\"movieId\":0,\"channel\":\"bad\"}")).andExpect(status().isBadRequest());
        mvc.perform(post("/api/admin/marketing/drafts").with(actor("MANAGER")).contentType("application/json")
            .content("{\"movieId\":10,\"cinemaId\":2,\"channel\":\"sms\"}")).andExpect(status().isForbidden());
        mvc.perform(post("/api/admin/marketing/drafts").with(actor("MANAGER")).contentType("application/json").content(body))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.brief.cinemaId").value(1));
        for(String role:List.of("ADMIN","MANAGER")) mvc.perform(post("/api/admin/marketing/drafts").with(actor(role)).contentType("application/json").content(body)).andExpect(status().isOk());
    }
}

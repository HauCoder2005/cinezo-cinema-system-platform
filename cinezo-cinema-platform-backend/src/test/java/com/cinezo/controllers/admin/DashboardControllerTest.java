package com.cinezo.controllers.admin;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.cors.CorsConfigurationSource;

import com.cinezo.models.User;
import com.cinezo.repositories.reporting.DashboardRepository;
import com.cinezo.repositories.reporting.DashboardRepository.MovieOptionRow;
import com.cinezo.repositories.reporting.DashboardRepository.RevenueSummaryRow;
import com.cinezo.repositories.users.UserRepository;
import com.cinezo.security.AuthCookieService;
import com.cinezo.security.JwtAuthFilter;
import com.cinezo.security.JwtService;
import com.cinezo.security.SecurityConfig;
import com.cinezo.service.reporting.DashboardService;

@WebMvcTest(DashboardController.class)
@Import({SecurityConfig.class, JwtAuthFilter.class, AuthCookieService.class, DashboardService.class})
class DashboardControllerTest {

    private static final String MANAGER_TOKEN = "manager-branch-1-token";

    @Autowired
    MockMvc mvc;

    @MockitoBean
    DashboardRepository dashboardRepository;

    @MockitoBean
    JwtService jwtService;

    @MockitoBean
    UserRepository userRepository;

    @MockitoBean(name = "corsConfigurationSource")
    CorsConfigurationSource corsConfigurationSource;

    @BeforeEach
    void setUp() {
        User manager = new User();
        manager.setEmail("manager1@cinezo.test");
        manager.setRoleName("MANAGER");
        manager.setCinemaId(1);
        manager.setIsActive(1);

        when(jwtService.validateToken(MANAGER_TOKEN)).thenReturn(true);
        when(jwtService.getEmail(MANAGER_TOKEN)).thenReturn(manager.getEmail());
        when(userRepository.findByEmail(manager.getEmail())).thenReturn(manager);
    }

    private void stubRevenueForCinema1() {
        when(dashboardRepository.findRevenueSummary(any(), any(), eq(1), any()))
            .thenReturn(new RevenueSummaryRow(BigDecimal.valueOf(250000), 2, 1, 1, 1));
        when(dashboardRepository.findDailyRevenue(any(), any(), eq(1), any())).thenReturn(List.of());
        when(dashboardRepository.findMovieRevenueRanking(any(), any(), eq(1), any())).thenReturn(List.of());
        when(dashboardRepository.findCinemaRevenueRanking(any(), any(), eq(1), any())).thenReturn(List.of());
    }

    @Test
    void revenueReport_managerBranch1RequestsBranch5_returns403() throws Exception {
        mvc.perform(get("/api/admin/dashboard/reports/revenue")
                .param("cinemaId", "5")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + MANAGER_TOKEN))
            .andExpect(status().isForbidden())
            .andExpect(jsonPath("$.code").value("FORBIDDEN"))
            .andExpect(jsonPath("$.statusCode").value(403));

        verifyNoInteractions(dashboardRepository);
    }

    @Test
    void revenueReport_managerBranch1RequestsBranch1_returns200() throws Exception {
        stubRevenueForCinema1();

        mvc.perform(get("/api/admin/dashboard/reports/revenue")
                .param("cinemaId", "1")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + MANAGER_TOKEN))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.filter.cinemaId").value(1))
            .andExpect(jsonPath("$.data.summary.totalRevenue").value(250000));

        verify(dashboardRepository).findRevenueSummary(isNull(), isNull(), eq(1), isNull());
    }

    @Test
    void revenueReport_managerBranch1WithoutCinemaId_returns200ScopedToBranch1() throws Exception {
        stubRevenueForCinema1();

        mvc.perform(get("/api/admin/dashboard/reports/revenue")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + MANAGER_TOKEN))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.filter.cinemaId").value(1));

        verify(dashboardRepository).findRevenueSummary(isNull(), isNull(), eq(1), isNull());
    }

    @Test
    void overview_managerBranch1RequestsBranch5_returns403() throws Exception {
        mvc.perform(get("/api/admin/dashboard/overview")
                .param("cinemaId", "5")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + MANAGER_TOKEN))
            .andExpect(status().isForbidden());

        verifyNoInteractions(dashboardRepository);
    }

    @Test
    void movieOptions_managerBranch1RequestsBranch5_returns403() throws Exception {
        mvc.perform(get("/api/admin/dashboard/reports/movie-options")
                .param("cinemaId", "5")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + MANAGER_TOKEN))
            .andExpect(status().isForbidden());

        verifyNoInteractions(dashboardRepository);
    }

    @Test
    void movieOptions_managerBranch1RequestsBranch1_returns200() throws Exception {
        when(dashboardRepository.findReportMovieOptions(eq(1)))
            .thenReturn(List.of(new MovieOptionRow(10, "Phim A", "/a.jpg")));

        mvc.perform(get("/api/admin/dashboard/reports/movie-options")
                .param("cinemaId", "1")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + MANAGER_TOKEN))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data[0].movieId").value(10));

        verify(dashboardRepository).findReportMovieOptions(eq(1));
    }
}

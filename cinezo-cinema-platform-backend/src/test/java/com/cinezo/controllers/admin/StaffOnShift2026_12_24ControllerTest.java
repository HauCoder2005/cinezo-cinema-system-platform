package com.cinezo.controllers.admin;

import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import java.time.*;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.*;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.cors.CorsConfigurationSource;

import com.cinezo.models.User;
import com.cinezo.repositories.staff.ScheduleRepository;
import com.cinezo.repositories.staff.ScheduleRepository.StaffOnShiftRow;
import com.cinezo.repositories.users.UserRepository;
import com.cinezo.security.*;
import com.cinezo.service.auth.EmployeeSessionService;
import com.cinezo.service.reporting.StaffOnShiftReportService;

@WebMvcTest(StaffOnShiftReportController.class)
@Import({SecurityConfig.class, AuthCookieService.class, JwtAuthFilter.class,
        StaffOnShiftReportService.class, StaffOnShift2026_12_24ControllerTest.TimeConfiguration.class})
class StaffOnShift2026_12_24ControllerTest {
    private static final String PATH = "/api/admin/dashboard/reports/staff-on-shift";
    @Autowired MockMvc mvc;
    @MockitoBean ScheduleRepository schedules;
    @MockitoBean JwtService jwt;
    @MockitoBean UserRepository users;
    @MockitoBean EmployeeSessionService employeeSessions;
    @MockitoBean(name="corsConfigurationSource") CorsConfigurationSource cors;

    @TestConfiguration
    static class TimeConfiguration {
        @Bean @Primary Clock reportClock() { return Clock.fixed(Instant.parse("2026-12-23T18:00:00Z"), ZoneOffset.UTC); }
    }

    @BeforeEach
    void setup() {
        when(schedules.findStaffOnShift(eq(1), any(), anySet())).thenReturn(List.of(new StaffOnShiftRow(
                3, 10, "Ca đêm", LocalTime.of(20, 0), LocalTime.of(2, 0), "An", "TICKET_SELLER")));
    }

    private String actor(String role) {
        String email = role + "@test", token = "assistant-" + role;
        var user = new User(); user.setEmail(email); user.setRoleName(role); user.setCinemaId(1); user.setIsActive(1);
        when(users.findByEmail(email)).thenReturn(user);
        JwtTestClaims.stub(jwt, token, email, JwtService.TokenType.ASSISTANT);
        return "Bearer " + token;
    }

    @ParameterizedTest @ValueSource(strings = {"ADMIN", "MANAGER", "STAFF", "CLIENT"})
    void onlyManagementCanReadRosterAndSchemaHasNoAccountData(String role) throws Exception {
        var request = get(PATH).param("cinemaId", "1").param("date", "2026-12-23").header("Authorization", actor(role));
        if (role.equals("STAFF") || role.equals("CLIENT")) {
            mvc.perform(request).andExpect(status().isForbidden());
            verifyNoInteractions(schedules);
        } else {
            mvc.perform(request).andExpect(status().isOk()).andExpect(jsonPath("$.data.cinemaId").value(1))
                    .andExpect(jsonPath("$.data.shifts[0].onNow").value(true))
                    .andExpect(jsonPath("$.data.shifts[0].staff[0].fullName").value("An"))
                    .andExpect(jsonPath("$.data.shifts[0].staff[0].phone").doesNotExist())
                    .andExpect(jsonPath("$.data.shifts[0].staff[0].email").doesNotExist())
                    .andExpect(jsonPath("$.data.shifts[0].staff[0].avatar").doesNotExist())
                    .andExpect(jsonPath("$.data.shifts[0].staff[0].id").doesNotExist());
            verify(schedules).findStaffOnShift(1, LocalDate.of(2026, 12, 23), AccountRoles.EMPLOYEE_ROLES);
            verifyNoMoreInteractions(schedules);
        }
    }

    @Test
    void adminNeedsCinemaButManagerDefaultsToOwnCinemaAndVietnamDate() throws Exception {
        mvc.perform(get(PATH).header("Authorization", actor("ADMIN"))).andExpect(status().isBadRequest());
        verifyNoInteractions(schedules);
        mvc.perform(get(PATH).header("Authorization", actor("MANAGER"))).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.cinemaId").value(1)).andExpect(jsonPath("$.data.date").value("2026-12-24"));
    }

    @Test
    void crossCinemaManagerInvalidDateAndAnonymousAreBlocked() throws Exception {
        mvc.perform(get(PATH).param("cinemaId", "2").header("Authorization", actor("MANAGER"))).andExpect(status().isForbidden());
        mvc.perform(get(PATH).param("cinemaId", "0").header("Authorization", actor("ADMIN"))).andExpect(status().isBadRequest());
        mvc.perform(get(PATH).param("date", "invalid").header("Authorization", actor("MANAGER"))).andExpect(status().isBadRequest());
        mvc.perform(get(PATH)).andExpect(status().isUnauthorized());
        verifyNoInteractions(schedules);
    }
}

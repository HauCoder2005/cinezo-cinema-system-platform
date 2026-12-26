package com.cinezo.controllers.admin;

import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.cors.CorsConfigurationSource;

import com.cinezo.models.User;
import com.cinezo.repositories.users.UserRepository;
import com.cinezo.repositories.booking.BookingAssistantRepository;
import com.cinezo.security.*;
import com.cinezo.service.booking.BookingService;
import com.cinezo.service.booking.BookingAssistantService;
import com.cinezo.service.staff.StaffScheduleService;
import com.cinezo.service.users.UserService;
import com.cinezo.dtos.booking.BookingAssistantResponse.Concession;

@WebMvcTest(BookingAdminController.class)
@Import({SecurityConfig.class, JwtAuthFilter.class, AuthCookieService.class, BookingAssistantService.class})
class BookingAdminAssistantControllerTest {
    @org.springframework.test.context.bean.override.mockito.MockitoBean
    com.cinezo.service.auth.EmployeeSessionService employeeSessions;

    @Autowired MockMvc mvc;
    @MockitoBean BookingAssistantRepository bookings;
    @MockitoBean BookingService bookingService;
    @MockitoBean UserService userService;
    @MockitoBean StaffScheduleService staffScheduleService;
    @MockitoBean JwtService jwt;
    @MockitoBean UserRepository users;
    @MockitoBean(name = "corsConfigurationSource") CorsConfigurationSource cors;

    @BeforeEach
    void setup() {
        com.cinezo.security.JwtTestClaims.stub(jwt, "access", "staff@test", com.cinezo.security.JwtService.TokenType.ASSISTANT);
    }

    private void role(String role, Integer cinemaId) {
        User user = new User();
        user.setEmail("staff@test"); user.setIsActive(1); user.setRoleName(role);
        user.setCinemaId(cinemaId == null ? 0 : cinemaId);
        when(users.findByEmail(user.getEmail())).thenReturn(user);
    }

    @ParameterizedTest
    @CsvSource({"ADMIN,2", "MANAGER,1", "STAFF,1"})
    void authorizedRolesGetReducedBooking(String role, int cinemaId) throws Exception {
        role(role, 1);
        Integer scope = "ADMIN".equals(role) ? null : 1;
        var now = LocalDateTime.of(2026, 12, 17, 18, 0);
        when(bookings.findByCode("BK123", scope)).thenReturn(new BookingAssistantRepository.Header(
                5, "BK123", "PAID", "Phim A", cinemaId, "Cinezo Nguyễn Huệ", "Phòng 1", now,
                new BigDecimal("150000"), now.minusDays(1), "Nguyễn Văn An"));
        when(bookings.findSeats(5)).thenReturn(List.of("A1", "A2"));
        when(bookings.findConcessions(5)).thenReturn(List.of(new Concession("Combo A", 1, BigDecimal.TEN)));
        mvc.perform(get("/api/admin/bookings/assistant/BK123").header("Authorization", "Bearer access"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.bookingCode").value("BK123"))
                .andExpect(jsonPath("$.data.paymentStatus").value("PAID"))
                .andExpect(jsonPath("$.data.maskedCustomerName").value("Ng*** V** A"))
                .andExpect(jsonPath("$.data.seats[0]").value("A1"))
                .andExpect(jsonPath("$.data.combos[0].name").value("Combo A"))
                .andExpect(jsonPath("$.data.email").doesNotExist())
                .andExpect(jsonPath("$.data.phone").doesNotExist())
                .andExpect(jsonPath("$.data.ticketCode").doesNotExist())
                .andExpect(jsonPath("$.data.paymentMethod").doesNotExist())
                .andExpect(content().string(not(containsString("Nguyễn Văn An"))))
                .andExpect(content().string(not(containsString("staff@test"))));
        verify(bookings).findByCode("BK123", scope);
    }

    @ParameterizedTest
    @ValueSource(strings = {"MANAGER", "STAFF"})
    void otherCinemaAndMissingCodeBothReturn404(String role) throws Exception {
        role(role, 1);
        for (String code : List.of("OTHER_BRANCH", "MISSING")) {
            mvc.perform(get("/api/admin/bookings/assistant/" + code).header("Authorization", "Bearer access"))
                    .andExpect(status().isNotFound()).andExpect(jsonPath("$.message").value("Booking not found"));
            verify(bookings).findByCode(code, 1);
        }
        verify(bookings, never()).findSeats(anyInt());
        verify(bookings, never()).findConcessions(anyInt());
    }

    @Test
    void adminMissingBookingIs404() throws Exception {
        role("ADMIN", null);
        mvc.perform(get("/api/admin/bookings/assistant/MISSING").header("Authorization", "Bearer access"))
                .andExpect(status().isNotFound());
        verify(bookings).findByCode("MISSING", null);
    }

    @Test
    void clientIsForbidden() throws Exception {
        role("CLIENT", null);
        mvc.perform(get("/api/admin/bookings/assistant/BK123").header("Authorization", "Bearer access"))
                .andExpect(status().isForbidden());
        verifyNoInteractions(bookings);
    }

    @ParameterizedTest
    @ValueSource(strings = {"MANAGER", "STAFF"})
    void missingCinemaFailsClosed(String role) throws Exception {
        role(role, null);
        mvc.perform(get("/api/admin/bookings/assistant/BK123").header("Authorization", "Bearer access"))
                .andExpect(status().isNotFound());
        verifyNoInteractions(bookings);
    }
}

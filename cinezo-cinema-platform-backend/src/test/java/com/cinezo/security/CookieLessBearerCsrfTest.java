package com.cinezo.security;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.cors.CorsConfigurationSource;

import com.cinezo.models.User;
import com.cinezo.repositories.users.UserRepository;
import jakarta.servlet.http.Cookie;

@WebMvcTest(CookieLessBearerCsrfTest.CalculationProbe.class)
@Import({SecurityConfig.class, JwtAuthFilter.class, AuthCookieService.class,
        CookieLessBearerCsrfTest.CalculationProbe.class})
class CookieLessBearerCsrfTest {
    @org.springframework.test.context.bean.override.mockito.MockitoBean
    com.cinezo.service.auth.EmployeeSessionService employeeSessions;

    @Autowired MockMvc mvc;
    @MockitoBean JwtService jwt;
    @MockitoBean UserRepository users;
    @MockitoBean(name = "corsConfigurationSource") CorsConfigurationSource cors;

    @RestController
    static class CalculationProbe {
        @PostMapping("/api/bookings/calculate")
        ResponseEntity<Void> calculate() { return ResponseEntity.noContent().build(); }
    }

    @BeforeEach
    void setUp() {
        when(jwt.parseClaims(org.mockito.ArgumentMatchers.eq("invalid"), org.mockito.ArgumentMatchers.any())).thenThrow(new io.jsonwebtoken.JwtException("Invalid"));
        User user = new User();
        user.setEmail("client@example.test");
        user.setRoleName("CLIENT");
        user.setIsActive(1);
        com.cinezo.security.JwtTestClaims.stub(jwt, "signed", user.getEmail(), com.cinezo.security.JwtService.TokenType.ACCESS);
        when(users.findByEmail(user.getEmail())).thenReturn(user);
    }

    @Test
    void bearerOnlyCalculationDoesNotRequireCsrf() throws Exception {
        mvc.perform(post("/api/bookings/calculate").header(HttpHeaders.AUTHORIZATION, "Bearer signed"))
                .andExpect(status().isNoContent());
    }

    @Test
    void cookieEvenWithBearerStillRequiresCsrf() throws Exception {
        mvc.perform(post("/api/bookings/calculate").cookie(new Cookie("access_token", "signed"))
                .header(HttpHeaders.AUTHORIZATION, "Bearer signed"))
                .andExpect(status().isForbidden());
    }

    @Test
    void emptyAccessCookieAlsoRequiresCsrf() throws Exception {
        mvc.perform(post("/api/bookings/calculate").cookie(new Cookie("access_token", ""))
                .header(HttpHeaders.AUTHORIZATION, "Bearer signed"))
                .andExpect(status().isForbidden());
    }

    @Test
    void cookieWithMatchingCsrfWorks() throws Exception {
        mvc.perform(post("/api/bookings/calculate")
                .cookie(new Cookie("access_token", "signed"), new Cookie("XSRF-TOKEN", "test-xsrf"))
                .header("X-XSRF-TOKEN", "test-xsrf"))
                .andExpect(status().isNoContent());
    }

    @Test
    void csrfExemptionDoesNotAuthenticateAnInvalidBearer() throws Exception {
        mvc.perform(post("/api/bookings/calculate").header(HttpHeaders.AUTHORIZATION, "Bearer invalid"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void matcherUsesConfiguredAccessCookieName() {
        AuthCookieService cookies = com.cinezo.security.TestAuthCookies.create();
        org.springframework.test.util.ReflectionTestUtils.setField(
                org.springframework.test.util.ReflectionTestUtils.getField(cookies, "properties"), "accessName", "custom_access");
        CookieLessBearerRequestMatcher matcher = new CookieLessBearerRequestMatcher(cookies);
        org.springframework.mock.web.MockHttpServletRequest request =
                new org.springframework.mock.web.MockHttpServletRequest();
        request.addHeader(HttpHeaders.AUTHORIZATION, "Bearer signed");
        org.junit.jupiter.api.Assertions.assertTrue(matcher.matches(request));
        request.setCookies(new Cookie("custom_access", "signed"));
        org.junit.jupiter.api.Assertions.assertFalse(matcher.matches(request));
    }

    @Test
    void nonBearerDoesNotBypassCsrf() throws Exception {
        mvc.perform(post("/api/bookings/calculate").header(HttpHeaders.AUTHORIZATION, "Basic signed"))
                .andExpect(status().isForbidden());
    }
}

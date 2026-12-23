package com.cinezo.controllers.client;

import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.cors.CorsConfigurationSource;

import com.cinezo.repositories.users.UserRepository;
import com.cinezo.security.AuthCookieService;
import com.cinezo.security.JwtAuthFilter;
import com.cinezo.security.JwtService;
import com.cinezo.security.SecurityConfig;
import com.cinezo.service.payment.PaymentEnvironment;

@WebMvcTest(value = AppInfoController.class, properties = {
        "vnpay.payUrl=https://sandbox.vnpayment.vn/paymentv2/vpcpay.html", "momo.endpoint="
})
@Import({SecurityConfig.class, JwtAuthFilter.class, AuthCookieService.class, PaymentEnvironment.class})
class AppInfo2026_12_18ControllerTest {
    @org.springframework.test.context.bean.override.mockito.MockitoBean
    com.cinezo.service.auth.EmployeeSessionService employeeSessions;

    @Autowired MockMvc mvc;
    @MockitoBean JwtService jwt;
    @MockitoBean UserRepository users;
    @MockitoBean(name = "corsConfigurationSource") CorsConfigurationSource cors;

    @Test
    void anonymousReadReturnsOnlyComputedModeAndCannotBeOverriddenByClient() throws Exception {
        mvc.perform(get("/api/public/app-info").param("PAYMENT_MODE", "live"))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(jsonPath("$.data.paymentMode").value("sandbox"))
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(content().string(not(containsString("hashSecret"))))
                .andExpect(content().string(not(containsString("secret-key"))))
                .andExpect(content().string(not(containsString("payUrl"))));
    }
}

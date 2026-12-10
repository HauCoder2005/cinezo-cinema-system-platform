package com.cinezo.controller;

import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.redirectedUrlPattern;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import com.cinezo.controllers.client.PaymentController;
import com.cinezo.service.booking.BookingService;
import com.cinezo.service.payment.PaymentService;

class PaymentRedirectConfigurationTest {

    @Test
    void returnRedirectUsesConfiguredFrontendUrl() throws Exception {
        PaymentService paymentService = mock(PaymentService.class);
        when(paymentService.handleIpn(anyMap())).thenReturn("INVALID_SIGNATURE");
        PaymentController controller = new PaymentController(paymentService, mock(BookingService.class));
        ReflectionTestUtils.setField(controller, "paymentResultUrl", "https://front.example/payment-result");

        MockMvcBuilders.standaloneSetup(controller).build()
                .perform(get("/api/payment/vnpay/return").param("vnp_TxnRef", "BK1"))
                .andExpect(status().is3xxRedirection())
                .andExpect(redirectedUrlPattern("https://front.example/payment-result?status=failed*"));
    }
}

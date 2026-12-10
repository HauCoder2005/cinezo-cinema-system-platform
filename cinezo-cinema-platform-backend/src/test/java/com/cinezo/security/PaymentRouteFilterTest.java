package com.cinezo.security;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;

import com.cinezo.repositories.users.UserRepository;

class PaymentRouteFilterTest {

    private final JwtAuthFilter filter = new JwtAuthFilter(
            mock(JwtService.class), mock(AuthCookieService.class), mock(UserRepository.class));

    @Test
    void onlyProviderReturnAndIpnSkipJwtFilter() {
        assertTrue(skips("/api/payment/vnpay/return"));
        assertTrue(skips("/api/payment/momo/return"));
        assertTrue(skips("/api/payment/ipn"));
        assertTrue(skips("/api/payment/momo/ipn"));
        assertFalse(skips("/api/payment/create-url"));
        assertFalse(skips("/api/payment/retry"));
        assertFalse(skips("/api/payment/unknown"));
    }

    private boolean skips(String path) {
        MockHttpServletRequest request = new MockHttpServletRequest("POST", path);
        request.setServletPath(path);
        return filter.shouldNotFilter(request);
    }
}

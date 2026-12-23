package com.cinezo.security.ratelimit;

import static org.junit.jupiter.api.Assertions.*;

import com.cinezo.security.AuthUserPrincipal;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.time.*;
import java.util.List;

class RateLimit2026_12_23Test {
    static class MutableClock extends Clock {
        Instant now = Instant.parse("2026-12-23T00:00:00Z");

        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        public Clock withZone(ZoneId zone) {
            return this;
        }

        public Instant instant() {
            return now;
        }
    }

    MutableClock clock = new MutableClock();
    RateLimitProperties properties = new RateLimitProperties();
    BoundedRateLimiter limiter = new BoundedRateLimiter(100, clock);
    RequestRateLimitFilter filter = new RequestRateLimitFilter(limiter, properties, true);

    @AfterEach
    void clearUser() {
        SecurityContextHolder.clearContext();
    }

    void user(String id) {
        SecurityContextHolder.getContext()
                .setAuthentication(
                        new UsernamePasswordAuthenticationToken(
                                new AuthUserPrincipal(id, "MANAGER", 1), null, List.of()));
    }

    MockHttpServletResponse call(String path, String xff) throws Exception {
        var request = new MockHttpServletRequest("POST", path);
        request.setRemoteAddr("172.20.0.1");
        if (xff != null) request.addHeader("X-Forwarded-For", xff);
        var response = new MockHttpServletResponse();
        filter.doFilter(
                request,
                response,
                (r, s) -> ((jakarta.servlet.http.HttpServletResponse) s).setStatus(200));
        return response;
    }

    @Test
    void rightMostForwardedIpPreventsSpoofedLeftValuesAndExpires() throws Exception {
        for (int i = 0; i < 10; i++)
            assertEquals(
                    200, call("/api/auth/login", "198.51.100." + i + ", 203.0.113.8").getStatus());
        var blocked = call("/api/auth/login", "192.0.2.99, 203.0.113.8");
        assertEquals(429, blocked.getStatus());
        assertEquals("60", blocked.getHeader("Retry-After"));
        assertTrue(blocked.getContentAsString().contains("RATE_LIMITED"));
        clock.now = clock.now.plusSeconds(60);
        assertEquals(200, call("/api/auth/login", "203.0.113.8").getStatus());
    }

    @Test
    void missingXffSkipsIpLimitsButNeverUserLimits() throws Exception {
        for (int i = 0; i < 130; i++)
            assertEquals(200, call("/api/public/movies", null).getStatus());
        user("first@test");
        for (int i = 0; i < 6; i++)
            assertEquals(200, call("/api/assistant/chat", null).getStatus());
        assertEquals(429, call("/api/assistant/chat", null).getStatus());
        user("second@test");
        assertEquals(200, call("/api/assistant/chat", null).getStatus());
    }

    @Test
    void dailyAndMarketingQuotasUseSameBoundedMechanism() throws Exception {
        user("manager@test");
        for (int minute = 0; minute < 10; minute++) {
            for (int i = 0; i < 6; i++)
                assertEquals(200, call("/api/assistant/chat", null).getStatus());
            clock.now = clock.now.plusSeconds(61);
        }
        assertEquals(429, call("/api/assistant/chat", null).getStatus());
        for (int i = 0; i < 10; i++)
            assertEquals(200, call("/api/admin/marketing/drafts", null).getStatus());
        assertEquals(429, call("/api/admin/marketing/drafts", null).getStatus());
    }

    @Test
    void configuredLimitsAndCallbacks() throws Exception {
        properties.getRegistration().setLimit(1);
        assertEquals(200, call("/api/auth/register/send-otp", "203.0.113.1").getStatus());
        assertEquals(429, call("/api/auth/register/send-otp", "203.0.113.1").getStatus());
        for (int i = 0; i < 130; i++)
            assertEquals(200, call("/api/payment/momo/ipn", "203.0.113.1").getStatus());
        for (int i = 0; i < 30; i++)
            assertEquals(200, call("/api/auth/refresh", "203.0.113.1").getStatus());
        assertEquals(429, call("/api/auth/refresh", "203.0.113.1").getStatus());
        for (int i = 0; i < 120; i++)
            assertEquals(200, call("/api/public/movies", "203.0.113.1").getStatus());
        assertEquals(429, call("/api/public/movies", "203.0.113.1").getStatus());
    }

    @Test
    void nonProdIgnoresSpoofedHeadersAndProdUsesLastHeader() throws Exception {
        filter = new RequestRateLimitFilter(limiter, properties, false);
        for (int i = 0; i < 10; i++)
            assertEquals(200, call("/api/auth/login", "203.0.113." + i).getStatus());
        assertEquals(429, call("/api/auth/login", "192.0.2.10").getStatus());
        var request = new MockHttpServletRequest("GET", "/api/public/movies");
        request.addHeader("X-Forwarded-For", "198.51.100.1");
        request.addHeader("X-Forwarded-For", "198.51.100.2, 203.0.113.7");
        filter = new RequestRateLimitFilter(limiter, properties, true);
        assertEquals("203.0.113.7", filter.clientIp(request));
        assertNull(filter.clientIp(new MockHttpServletRequest()));
    }

    @Test
    void boundedKeysFailClosedAndExpireWithoutEvictingActiveCounters() {
        var small = new BoundedRateLimiter(1, clock);
        var rule = new RateLimitProperties.Rule(10, Duration.ofMinutes(1));
        assertEquals(0, small.consume(List.of(new BoundedRateLimiter.Quota("a", rule))));
        assertEquals(60, small.consume(List.of(new BoundedRateLimiter.Quota("b", rule))));
        assertEquals(1, small.keyCount());
        clock.now = clock.now.plusSeconds(61);
        assertEquals(0, small.consume(List.of(new BoundedRateLimiter.Quota("b", rule))));
        assertEquals(1, small.keyCount());
    }
}

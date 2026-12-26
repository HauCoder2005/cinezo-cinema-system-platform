package com.cinezo.security;

import java.time.Duration;

public final class TestAuthCookies {
    private TestAuthCookies() {}
    public static AuthCookieService create() {
        return new AuthCookieService(new AuthCookieProperties(), 900_000, 604_800_000, Duration.ofHours(8));
    }
}

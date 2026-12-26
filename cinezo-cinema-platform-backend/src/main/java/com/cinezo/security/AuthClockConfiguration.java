package com.cinezo.security;

import java.time.Clock;

import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class AuthClockConfiguration {
    @Bean
    @ConditionalOnMissingBean(Clock.class)
    public Clock authClock() {
        return Clock.systemUTC();
    }
}

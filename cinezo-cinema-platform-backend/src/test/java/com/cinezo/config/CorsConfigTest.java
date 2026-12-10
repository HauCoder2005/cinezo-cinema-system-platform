package com.cinezo.config;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.cors.CorsConfiguration;

import com.cinezo.config.properties.CorsProperties;

class CorsConfigTest {

    @Test
    void acceptsConfiguredOriginAndRejectsLocalhostInProduction() {
        CorsConfig config = new CorsConfig(new CorsProperties(
                List.of("https://cinezo.example"), List.of()));
        CorsConfiguration cors = config.corsConfigurationSource()
                .getCorsConfiguration(new MockHttpServletRequest("GET", "/api/movies"));

        assertEquals("https://cinezo.example", cors.checkOrigin("https://cinezo.example"));
        assertNull(cors.checkOrigin("http://localhost:3000"));
    }

    @Test
    void rejectsMissingAllowedOrigins() {
        assertThrows(IllegalArgumentException.class,
                () -> new CorsProperties(List.of(), List.of()));
    }
}

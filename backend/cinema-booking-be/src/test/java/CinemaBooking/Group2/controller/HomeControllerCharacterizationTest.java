package CinemaBooking.Group2.controller;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import CinemaBooking.Group2.controllers.client.HomeController;
import CinemaBooking.Group2.ultis.GlobalExceptionHandler;

import static org.hamcrest.Matchers.is;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@ActiveProfiles("test")
class HomeControllerCharacterizationTest {

    @Autowired
    private HomeController homeController;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(homeController)
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    @Test
    @DisplayName("Characterization: GET /api/public/banner returns successful ApiResponse structure")
    void testGetPublicBannerContract() throws Exception {
        mockMvc.perform(get("/api/public/banner"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message", is("success")))
                .andExpect(jsonPath("$.data").exists());
    }

    @Test
    @DisplayName("Characterization: GET /api/public/banner/0 returns 204 NO_CONTENT with message")
    void testGetBannerIdZeroContract() throws Exception {
        mockMvc.perform(get("/api/public/banner/0"))
                .andExpect(status().isNoContent())
                .andExpect(jsonPath("$.message", is("Banner id shouldn't be 0")));
    }
}

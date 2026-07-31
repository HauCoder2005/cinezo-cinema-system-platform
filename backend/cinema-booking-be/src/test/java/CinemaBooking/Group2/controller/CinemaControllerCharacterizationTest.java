package CinemaBooking.Group2.controller;

import java.time.LocalDateTime;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import CinemaBooking.Group2.controllers.admin.CinemaController;
import CinemaBooking.Group2.dtos.cinema.CinemaResponseDTO;
import CinemaBooking.Group2.service.CinemaService;
import CinemaBooking.Group2.ultis.GlobalExceptionHandler;

import static org.hamcrest.Matchers.is;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class CinemaControllerCharacterizationTest {

    private CinemaService cinemaService;
    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        cinemaService = Mockito.mock(CinemaService.class);
        CinemaController controller = new CinemaController(cinemaService);

        mockMvc = MockMvcBuilders.standaloneSetup(controller)
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    private CinemaResponseDTO mockCinemaResponse() {
        return new CinemaResponseDTO(1, "CGV Center", "123 Street", "0123456789", "Description", 1, "/media/cgv.png", LocalDateTime.now());
    }

    @Test
    @DisplayName("Characterization: GET /api/cinemas returns 200 OK with ApiResponse")
    void testGetAdminCinemasContract() throws Exception {
        when(cinemaService.getAllPagedIncludingInactiveWithSearch(anyInt(), anyInt(), any()))
                .thenReturn(List.of(mockCinemaResponse()));
        when(cinemaService.countAllCinemasIncludingInactiveWithSearch(any()))
                .thenReturn(1L);

        mockMvc.perform(get("/api/cinemas"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message", is("Success")))
                .andExpect(jsonPath("$.data").exists())
                .andExpect(jsonPath("$.meta.total", is(1)));
    }

    @Test
    @DisplayName("Characterization: GET /api/public/cinemas returns 200 OK with ApiResponse")
    void testGetPublicCinemasContract() throws Exception {
        when(cinemaService.getAllPagedWithSearch(anyInt(), anyInt(), any()))
                .thenReturn(List.of(mockCinemaResponse()));
        when(cinemaService.countAllActiveCinemasWithSearch(any()))
                .thenReturn(1L);

        mockMvc.perform(get("/api/public/cinemas"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message", is("Success")))
                .andExpect(jsonPath("$.data").exists());
    }

    @Test
    @DisplayName("Characterization: DELETE /api/cinemas/{id} returns 200 OK for deactivation")
    void testDeactivateCinemaContract() throws Exception {
        doNothing().when(cinemaService).deactivate(1);

        mockMvc.perform(delete("/api/cinemas/1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message", is("Cinema deactivated")));
    }

    @Test
    @DisplayName("Characterization: PUT /api/cinemas/{id}/activate returns 200 OK for activation")
    void testActivateCinemaContract() throws Exception {
        doNothing().when(cinemaService).activate(1);

        mockMvc.perform(put("/api/cinemas/1/activate"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message", is("Cinema activated")));
    }
}

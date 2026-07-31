package CinemaBooking.Group2.controller;

import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import CinemaBooking.Group2.controllers.admin.MovieController;
import CinemaBooking.Group2.controllers.client.MoviePublicController;
import CinemaBooking.Group2.dtos.movie.MoviePublicDtos;
import CinemaBooking.Group2.service.MovieService;
import CinemaBooking.Group2.service.ShowtimeService;
import CinemaBooking.Group2.ultis.GlobalExceptionHandler;

import static org.hamcrest.Matchers.is;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class MovieControllerCharacterizationTest {

    private MovieService movieService;
    private ShowtimeService showtimeService;
    private MockMvc mockPublicMvc;
    private MockMvc mockAdminMvc;

    @BeforeEach
    void setUp() {
        movieService = Mockito.mock(MovieService.class);
        showtimeService = Mockito.mock(ShowtimeService.class);

        MoviePublicController publicController = new MoviePublicController(movieService, showtimeService);
        MovieController adminController = new MovieController(movieService);

        mockPublicMvc = MockMvcBuilders.standaloneSetup(publicController)
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
        mockAdminMvc = MockMvcBuilders.standaloneSetup(adminController)
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    @Test
    @DisplayName("Characterization: GET /api/public/movies returns 200 OK with ApiResponse structure")
    void testGetPublicMoviesContract() throws Exception {
        when(movieService.getAllMovieCommingSoon(anyInt(), anyInt(), any(), any(), any()))
                .thenReturn(List.of(new MoviePublicDtos()));

        mockPublicMvc.perform(get("/api/public/movies"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message", is("Success")))
                .andExpect(jsonPath("$.data").exists());
    }

    @Test
    @DisplayName("Characterization: GET /api/movies returns 200 OK for admin list")
    void testGetAdminMoviesContract() throws Exception {
        when(movieService.getAllMovieCommingSoon(anyInt(), anyInt(), any(), any(), any()))
                .thenReturn(List.of(new MoviePublicDtos()));

        mockAdminMvc.perform(get("/api/movies"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message", is("Success")))
                .andExpect(jsonPath("$.data").exists());
    }

    @Test
    @DisplayName("Characterization: GET /api/public/movie-detail/{id} for non-existent ID returns 404 NOT_FOUND")
    void testGetPublicMovieNotFoundContract() throws Exception {
        when(movieService.getMovieDetailById(999999)).thenReturn(null);

        mockPublicMvc.perform(get("/api/public/movie-detail/999999"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message", is("Movie not found")));
    }
}

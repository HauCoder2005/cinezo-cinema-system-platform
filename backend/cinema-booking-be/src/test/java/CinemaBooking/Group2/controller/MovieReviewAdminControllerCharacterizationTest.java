package CinemaBooking.Group2.controller;

import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import CinemaBooking.Group2.controllers.admin.MovieReviewAdminController;
import CinemaBooking.Group2.dtos.ApiResponse;
import CinemaBooking.Group2.dtos.movie_review.admin.AdminReviewMovieOptionDto;
import CinemaBooking.Group2.dtos.movie_review.admin.AdminReviewRowDto;
import CinemaBooking.Group2.service.MovieReviewAdminService;
import CinemaBooking.Group2.ultis.GlobalExceptionHandler;

import static org.hamcrest.Matchers.is;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class MovieReviewAdminControllerCharacterizationTest {

    private MovieReviewAdminService service;
    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        service = Mockito.mock(MovieReviewAdminService.class);
        MovieReviewAdminController controller = new MovieReviewAdminController(service);

        mockMvc = MockMvcBuilders.standaloneSetup(controller)
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    @Test
    @DisplayName("Characterization: GET /api/admin/movie-reviews returns 200 OK")
    void testListReviewsContract() throws Exception {
        ApiResponse<List<AdminReviewRowDto>> mockResponse = new ApiResponse<>("Success", List.of());
        when(service.getAllReviews(any(), anyInt(), anyInt())).thenReturn(mockResponse);

        mockMvc.perform(get("/api/admin/movie-reviews"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message", is("Success")));
    }

    @Test
    @DisplayName("Characterization: GET /api/admin/movie-reviews/movies returns 200 OK")
    void testGetMoviesHaveReviewsContract() throws Exception {
        ApiResponse<List<AdminReviewMovieOptionDto>> mockResponse = new ApiResponse<>("Success", List.of());
        when(service.getMoviesHaveReviews()).thenReturn(mockResponse);

        mockMvc.perform(get("/api/admin/movie-reviews/movies"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message", is("Success")));
    }

    @Test
    @DisplayName("Characterization: PATCH /api/admin/movie-reviews/{id}/toggle-hidden returns 200 OK")
    void testToggleHiddenContract() throws Exception {
        ApiResponse<Object> mockResponse = new ApiResponse<>("Review hidden state toggled successfully", null);
        when(service.toggleHidden(1)).thenReturn(mockResponse);

        mockMvc.perform(patch("/api/admin/movie-reviews/1/toggle-hidden"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message", is("Review hidden state toggled successfully")));
    }

    @Test
    @DisplayName("Characterization: PATCH /api/admin/movie-reviews/{id}/hide returns 200 OK")
    void testHideContract() throws Exception {
        ApiResponse<Object> mockResponse = new ApiResponse<>("Review hidden successfully", null);
        when(service.setHidden(eq(1), eq(true))).thenReturn(mockResponse);

        mockMvc.perform(patch("/api/admin/movie-reviews/1/hide"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message", is("Review hidden successfully")));
    }

    @Test
    @DisplayName("Characterization: PATCH /api/admin/movie-reviews/{id}/unhide returns 200 OK")
    void testUnhideContract() throws Exception {
        ApiResponse<Object> mockResponse = new ApiResponse<>("Review unhidden successfully", null);
        when(service.setHidden(eq(1), eq(false))).thenReturn(mockResponse);

        mockMvc.perform(patch("/api/admin/movie-reviews/1/unhide"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message", is("Review unhidden successfully")));
    }

    @Test
    @DisplayName("Characterization: PATCH /api/admin/movie-reviews/{id}/hide for non-existent review returns 404 NOT_FOUND")
    void testHideNotFoundContract() throws Exception {
        ApiResponse<Object> mockResponse = new ApiResponse<>("REVIEW_NOT_FOUND", null);
        when(service.setHidden(eq(999), eq(true))).thenReturn(mockResponse);

        mockMvc.perform(patch("/api/admin/movie-reviews/999/hide"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message", is("REVIEW_NOT_FOUND")));
    }
}

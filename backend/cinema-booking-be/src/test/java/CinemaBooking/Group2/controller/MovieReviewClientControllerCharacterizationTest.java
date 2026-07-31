package CinemaBooking.Group2.controller;

import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import CinemaBooking.Group2.controllers.client.MovieReviewClientController;
import CinemaBooking.Group2.dtos.movie_review.admin.MovieReviewDtos;
import CinemaBooking.Group2.dtos.movie_review.client.MovieReviewClientDtos;
import CinemaBooking.Group2.dtos.movie_review.client.RatingSummaryDtos;
import CinemaBooking.Group2.service.MovieReviewService;
import CinemaBooking.Group2.ultis.GlobalExceptionHandler;

import static org.hamcrest.Matchers.is;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class MovieReviewClientControllerCharacterizationTest {

    private MovieReviewService movieReviewService;
    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        movieReviewService = Mockito.mock(MovieReviewService.class);
        MovieReviewClientController controller = new MovieReviewClientController(movieReviewService);

        mockMvc = MockMvcBuilders.standaloneSetup(controller)
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    @Test
    @DisplayName("Characterization: GET /api/client/reviews returns 200 OK")
    void testGetAllReviewsContract() throws Exception {
        when(movieReviewService.getAllReviewClient(anyInt(), anyInt())).thenReturn(List.of(new MovieReviewClientDtos()));

        mockMvc.perform(get("/api/client/reviews"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message", is("OK")))
                .andExpect(jsonPath("$.data").exists());
    }

    @Test
    @DisplayName("Characterization: GET /api/client/reviews/{movie_id}/rating returns 200 OK")
    void testGetRatingContract() throws Exception {
        RatingSummaryDtos ratingSummary = new RatingSummaryDtos(1, 4.5f, 10L);
        when(movieReviewService.countRatingAverage(1)).thenReturn(ratingSummary);

        mockMvc.perform(get("/api/client/reviews/1/rating"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message", is("SUCCESS")))
                .andExpect(jsonPath("$.data").exists());
    }

    @Test
    @DisplayName("Characterization: GET /api/client/reviews/{movie_id}/can-review returns 200 OK with boolean status")
    void testCanReviewContract() throws Exception {
        when(movieReviewService.canReview(10, 1)).thenReturn(true);

        mockMvc.perform(get("/api/client/reviews/1/can-review").param("userId", "10"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message", is("SUCCESS")))
                .andExpect(jsonPath("$.data.canReview", is(true)));
    }

    @Test
    @DisplayName("Characterization: POST /api/client/reviews/create-comment returns 201 Created")
    void testCreateCommentContract() throws Exception {
        MovieReviewDtos reviewDto = new MovieReviewDtos();
        when(movieReviewService.createReview(eq(10), eq(1), eq(5), anyString())).thenReturn(reviewDto);

        mockMvc.perform(post("/api/client/reviews/create-comment")
                        .param("userId", "10")
                        .param("movieId", "1")
                        .param("rating", "5")
                        .param("comment", "Great movie!"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.message", is("CREATE REVIEW SUCCESS.")));
    }

    @Test
    @DisplayName("Characterization: GET /api/client/reviews/{movie_id}/comment returns 200 OK with pagination meta")
    void testGetAllCommentContract() throws Exception {
        when(movieReviewService.getAllCommentById(eq(1), anyInt(), anyInt())).thenReturn(List.of(new MovieReviewClientDtos()));
        when(movieReviewService.countAllCommentByMovieId(1)).thenReturn(1L);

        mockMvc.perform(get("/api/client/reviews/1/comment"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message", is("SUCCESS")))
                .andExpect(jsonPath("$.data").exists())
                .andExpect(jsonPath("$.meta.total", is(1)));
    }
}

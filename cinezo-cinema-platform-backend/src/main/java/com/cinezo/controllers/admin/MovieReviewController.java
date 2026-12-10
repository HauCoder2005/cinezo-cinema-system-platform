package com.cinezo.controllers.admin;


import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;

import com.cinezo.common.dtos.ApiResponse;
import com.cinezo.dtos.movies.movie_review.admin.MovieReviewDtos;
import com.cinezo.service.movies.MovieReviewService;

@Controller
@RequestMapping("/api/admin/reviews")
public class MovieReviewController {

    private final MovieReviewService movieReviewService;

    public MovieReviewController(MovieReviewService movieReviewService) {
        this.movieReviewService = movieReviewService;
    }

    @GetMapping({"", "/"})
    public ResponseEntity<ApiResponse<List<MovieReviewDtos>>> getAllReviews() {
        List<MovieReviewDtos> reviews = movieReviewService.getAllReview();
        return ResponseEntity.ok(new ApiResponse<>("GET ALL REVIEWS SUCCESS.", reviews));
    }
}
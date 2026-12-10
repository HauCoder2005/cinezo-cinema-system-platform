package com.cinezo.service.movies;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import com.cinezo.dtos.movies.MovieEditDtos;
import com.cinezo.models.Movie;
import com.cinezo.repositories.movies.MovieRepository;
import com.cinezo.service.media.PublicMediaUrl;

class MovieServiceTest {

    @Test
    void patchKeepsExistingAgeRatingAndReadsMovieOnce() {
        MovieRepository repository = mock(MovieRepository.class);
        Movie existing = new Movie();
        existing.setId(5);
        existing.setTitle("Existing");
        existing.setAgeRating("T13");
        existing.setDurationMinutes(120);
        when(repository.findById(5)).thenReturn(existing);
        when(repository.updateMovieById(eq(5), any(Movie.class))).thenReturn(true);

        MovieService service = new MovieService(repository, new PublicMediaUrl("/media"));
        MovieEditDtos patch = new MovieEditDtos();
        patch.setTitle("Updated");

        var response = service.updateMovie(5, patch, null, null);

        ArgumentCaptor<Movie> saved = ArgumentCaptor.forClass(Movie.class);
        verify(repository).findById(5);
        verify(repository).updateMovieById(eq(5), saved.capture());
        assertEquals("Updated", saved.getValue().getTitle());
        assertEquals("T13", saved.getValue().getAgeRating());
        assertEquals(120, saved.getValue().getDurationMinutes());
        assertEquals("T13", response.getAgeRating());
    }

    @Test
    void listUsesSameMediaUrlRulesForAdminAndPublic() {
        MovieRepository repository = mock(MovieRepository.class);
        Movie movie = new Movie();
        movie.setPosterUrl("https://cdn.example/poster.jpg");
        movie.setBannerUrl("movie/banners/banner.jpg");
        when(repository.getAllMovieAdmin(1, 10, null, null)).thenReturn(List.of(movie));
        when(repository.getAllMovieCommingSoon(1, 10, null, null, null)).thenReturn(List.of(movie));
        MovieService service = new MovieService(repository, new PublicMediaUrl("/media"));

        var admin = service.getAllMovieAdmin(1, 10, null, null).getFirst();
        var publicMovie = service.getAllMovieCommingSoon(1, 10, null, null, null).getFirst();

        assertEquals("https://cdn.example/poster.jpg", admin.getPosterUrl());
        assertEquals("/media/movie/banners/banner.jpg", admin.getBannerUrl());
        assertEquals(admin.getPosterUrl(), publicMovie.getPosterUrl());
        assertEquals(admin.getBannerUrl(), publicMovie.getBannerUrl());
    }
}

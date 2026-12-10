package com.cinezo.repositories.movies;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;

import com.cinezo.models.Movie;

class MovieSearchTest {

    @Test
    void preparesVietnameseTitleAndEscapesLikeWildcards() {
        assertNull(SearchLogicMovie.prepare("  "));
        var term = SearchLogicMovie.prepare("  Đường %_  ");
        assertEquals("%duong !%!_%", term.contains());
        assertEquals("đường !%!_%", term.rawPrefix());
    }

    @Test
    @SuppressWarnings({"unchecked", "rawtypes"})
    void listAndCountUseSameSearchPredicateBeforePagination() {
        JdbcTemplate jdbc = org.mockito.Mockito.mock(JdbcTemplate.class);
        MovieRepository repository = new MovieRepository(jdbc);
        when(jdbc.query(anyString(), any(RowMapper.class), any(Object[].class))).thenReturn(List.of());
        when(jdbc.queryForObject(anyString(), org.mockito.ArgumentMatchers.eq(Long.class),
                any(Object[].class))).thenReturn(0L);

        repository.getAllMovieCommingSoon(2, 10, "Đường", null, Movie.MovieStatus.NOW_SHOWING);
        repository.countMoviesComingSoonNowShowing("Đường", null, Movie.MovieStatus.NOW_SHOWING);

        ArgumentCaptor<String> listSql = ArgumentCaptor.forClass(String.class);
        ArgumentCaptor<Object[]> listArgs = ArgumentCaptor.forClass(Object[].class);
        verify(jdbc).query(listSql.capture(), any(RowMapper.class), listArgs.capture());
        ArgumentCaptor<String> countSql = ArgumentCaptor.forClass(String.class);
        ArgumentCaptor<Object[]> countArgs = ArgumentCaptor.forClass(Object[].class);
        verify(jdbc).queryForObject(countSql.capture(), org.mockito.ArgumentMatchers.eq(Long.class),
                countArgs.capture());

        assertTrue(listSql.getValue().contains("LIKE ? ESCAPE '!'"));
        assertTrue(listSql.getValue().contains("ORDER BY CASE"));
        assertTrue(countSql.getValue().contains("LIKE ? ESCAPE '!'"));
        assertFalse(listSql.getValue().contains("IN (?, ?)"));
        assertFalse(countSql.getValue().contains("IN (?, ?)"));
        assertEquals("NOW_SHOWING", listArgs.getValue()[0]);
        assertEquals("%duong%", listArgs.getValue()[1]);
        assertEquals("%duong%", countArgs.getValue()[1]);
        assertEquals(10, listArgs.getValue()[5]);
        assertEquals(10, listArgs.getValue()[6]);
    }

    @Test
    void endedFilter_returnsEmptyWithoutQueryingPublicMovieList() {
        JdbcTemplate jdbc = org.mockito.Mockito.mock(JdbcTemplate.class);
        MovieRepository repository = new MovieRepository(jdbc);

        assertTrue(repository.getAllMovieCommingSoon(1, 10, null, null, Movie.MovieStatus.ENDED).isEmpty());
        assertEquals(0, repository.countMoviesComingSoonNowShowing(null, null, Movie.MovieStatus.ENDED));
        org.mockito.Mockito.verifyNoInteractions(jdbc);
    }

    @Test
    @SuppressWarnings({"unchecked", "rawtypes"})
    void unfilteredPublicList_keepsBothVisibleStatusesAndStatusOrdering() {
        JdbcTemplate jdbc = org.mockito.Mockito.mock(JdbcTemplate.class);
        MovieRepository repository = new MovieRepository(jdbc);
        when(jdbc.query(anyString(), any(RowMapper.class), any(Object[].class))).thenReturn(List.of());

        repository.getAllMovieCommingSoon(1, 15, null, null, null);

        ArgumentCaptor<String> sql = ArgumentCaptor.forClass(String.class);
        ArgumentCaptor<Object[]> args = ArgumentCaptor.forClass(Object[].class);
        verify(jdbc).query(sql.capture(), any(RowMapper.class), args.capture());
        assertTrue(sql.getValue().contains("IN (?, ?)"));
        assertTrue(sql.getValue().contains("WHEN 'NOW_SHOWING' THEN 0 ELSE 1 END"));
        assertEquals("COMING_SOON", args.getValue()[0]);
        assertEquals("NOW_SHOWING", args.getValue()[1]);
    }
}

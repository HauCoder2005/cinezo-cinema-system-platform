package com.cinezo.service.media;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import org.junit.jupiter.api.Test;

class PublicMediaUrlTest {

    @Test
    void resolvesStoredPathsWithoutDuplicatingPrefixOrChangingCdnUrls() {
        PublicMediaUrl urls = new PublicMediaUrl("/media/");

        assertEquals("/media/movie/posters/a.jpg", urls.resolve("movie/posters/a.jpg"));
        assertEquals("/media/movie/posters/a.jpg", urls.resolve("/media/movie/posters/a.jpg"));
        assertEquals("/media/movie/posters/a.jpg", urls.resolve("media/movie/posters/a.jpg"));
        assertEquals("https://cdn.example/a.jpg", urls.resolve("https://cdn.example/a.jpg"));
        assertNull(urls.resolve(null));
    }
}

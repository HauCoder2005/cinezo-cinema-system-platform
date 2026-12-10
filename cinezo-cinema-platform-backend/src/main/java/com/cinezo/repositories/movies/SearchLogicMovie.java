package com.cinezo.repositories.movies;

import java.text.Normalizer;
import java.util.Locale;

/** Prepares movie title search terms for MySQL's accent-insensitive collation. */
public final class SearchLogicMovie {

    private SearchLogicMovie() {
    }

    public static SearchTerm prepare(String keyword) {
        if (keyword == null || keyword.isBlank()) {
            return null;
        }
        String raw = keyword.strip().replaceAll("\\s+", " ").toLowerCase(Locale.ROOT);
        String ascii = Normalizer.normalize(raw, Normalizer.Form.NFD)
                .replaceAll("\\p{M}+", "")
                .replace('đ', 'd');
        return new SearchTerm("%" + escape(ascii) + "%",
                escape(raw) + "%", escape(ascii) + "%", "% " + escape(ascii) + "%");
    }

    private static String escape(String value) {
        return value.replace("!", "!!").replace("%", "!%").replace("_", "!_");
    }

    public record SearchTerm(String contains, String rawPrefix, String asciiPrefix, String word) {
    }
}

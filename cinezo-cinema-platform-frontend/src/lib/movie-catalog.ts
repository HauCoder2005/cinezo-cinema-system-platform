import { getGenreLabel, normalizeMovieStatus } from "@/constants/movie";
import type { IMoviePublic } from "@/types/data/movie-public";

export interface GenreOption {
  value: string;
  label: string;
}

export function extractMovieArray(payload: unknown): IMoviePublic[] {
  if (Array.isArray(payload)) return payload as IMoviePublic[];
  const record = payload as { data?: unknown } | null | undefined;
  if (Array.isArray(record?.data)) return record.data as IMoviePublic[];
  const nested = record?.data as { data?: unknown } | null | undefined;
  if (Array.isArray(nested?.data)) return nested.data as IMoviePublic[];
  return [];
}

export function partitionMoviesByStatus(movies: IMoviePublic[]): {
  nowShowing: IMoviePublic[];
  comingSoon: IMoviePublic[];
} {
  const nowShowing: IMoviePublic[] = [];
  const comingSoon: IMoviePublic[] = [];

  for (const movie of movies) {
    const status = normalizeMovieStatus(movie.status);
    if (status === "NOW_SHOWING") {
      nowShowing.push(movie);
    } else if (status === "COMING_SOON" || status === "UPCOMING") {
      comingSoon.push(movie);
    }
  }

  return { nowShowing, comingSoon };
}

export function extractGenreOptions(movies: IMoviePublic[]): GenreOption[] {
  const map = new Map<string, string>();
  for (const movie of movies) {
    if (!movie.genre) continue;
    const key = String(movie.genre).trim().toUpperCase();
    if (!key || map.has(key)) continue;
    map.set(key, getGenreLabel(key) ?? key);
  }
  return Array.from(map.entries()).map(([value, label]) => ({ value, label }));
}

export function filterMoviesByCriteria(
  movies: IMoviePublic[],
  selectedGenre: string,
  searchQuery: string,
): IMoviePublic[] {
  const normalizedGenre = selectedGenre.trim().toUpperCase();
  const normalizedQuery = searchQuery.trim().toLowerCase();

  if (!normalizedGenre && !normalizedQuery) {
    return movies;
  }

  return movies.filter((movie) => {
    if (normalizedGenre) {
      const movieGenre = String(movie.genre ?? "").trim().toUpperCase();
      if (movieGenre !== normalizedGenre) return false;
    }

    if (normalizedQuery) {
      const titleMatch = String(movie.title ?? "").toLowerCase().includes(normalizedQuery);
      const genreMatch = String(getGenreLabel(movie.genre) ?? "")
        .toLowerCase()
        .includes(normalizedQuery);
      return titleMatch || genreMatch;
    }

    return true;
  });
}

"use client";

import { useCallback, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useDebounce } from "use-debounce";
import { MoviePublic, IMoviePublic } from "@/types/data/movie-public";
import { Banner, IBanner } from "@/types/data/home";
import { IPost, Post } from "@/types/data/post";
import { getGenreLabel, MovieStatusTab } from "@/constants/movie";
import {
  extractGenreOptions,
  extractMovieArray,
  filterMoviesByCriteria,
  partitionMoviesByStatus,
  type GenreOption,
} from "@/lib/movie-catalog";
import type { HomePageInitialData } from "@/lib/server-api";

export interface HeroSlideItem {
  id: string;
  movieId?: number;
  isWideBanner: boolean;
  imageUrl?: string | null;
  backdropUrl?: string | null;
  title: string;
  subtitle: string;
  href: string;
  cta: string;
  ageRating?: string | null;
  durationMinutes?: number | null;
  genreLabel?: string | null;
  format?: string | null;
  language?: string | null;
  director?: string | null;
  cast?: string | null;
  releaseDate?: string | null;
  trailerUrl?: string | null;
}

export type GenreChipOption = GenreOption;

export function useHomeCatalog(initialData?: HomePageInitialData) {
  const [activeTab, setActiveTab] = useState<MovieStatusTab>("NOW_SHOWING");
  const [selectedGenre, setSelectedGenre] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch] = useDebounce(searchQuery, 220);

  const moviesQuery = useQuery({
    ...MoviePublic.getAllMovieStatus(),
    initialData: initialData?.movies ?? undefined,
  });
  const bannersQuery = useQuery({
    ...Banner.objects.paginateQueryFactory(),
    initialData: initialData?.banners ?? undefined,
  });
  const postsQuery = useQuery({
    ...Post.getPosts(),
    initialData: initialData?.posts ?? undefined,
  });

  const allMovies: IMoviePublic[] = useMemo(
    () => extractMovieArray(moviesQuery.data),
    [moviesQuery.data],
  );

  const banners: IBanner[] = useMemo(() => {
    const raw = bannersQuery.data?.data;
    return Array.isArray(raw) ? raw : [];
  }, [bannersQuery.data]);

  const posts: IPost[] = useMemo(() => {
    const raw = postsQuery.data?.data;
    return Array.isArray(raw) ? raw.slice(0, 3) : [];
  }, [postsQuery.data]);

  const { nowShowing, comingSoon } = useMemo(
    () => partitionMoviesByStatus(allMovies),
    [allMovies],
  );

  const activeSource = activeTab === "NOW_SHOWING" ? nowShowing : comingSoon;

  const availableGenres: GenreChipOption[] = useMemo(
    () => extractGenreOptions(activeSource),
    [activeSource],
  );

  const matchingMovies = useMemo(
    () => filterMoviesByCriteria(activeSource, selectedGenre, debouncedSearch),
    [activeSource, selectedGenre, debouncedSearch],
  );

  const displayedMovies = useMemo(() => matchingMovies.slice(0, 12), [matchingMovies]);

  const heroSlides: HeroSlideItem[] = useMemo(() => {
    if (banners.length > 0) {
      return banners.map((b, idx) => ({
        id: `banner-${b.id ?? idx}`,
        isWideBanner: true,
        imageUrl: b.imageUrl,
        title: b.title || "Ưu đãi & Phim Bom Tấn Tại Cinezo",
        subtitle:
          "Đặt vé trực tuyến siêu tốc — Chọn ghế đẹp nhất, nhận mã QR vào rạp tức thì.",
        href: b.linkUrl || "/movies",
        cta: "Đặt vé ngay",
      }));
    }

    const pool = nowShowing.length > 0 ? nowShowing.slice(0, 5) : allMovies.slice(0, 5);
    return pool.map((m) => ({
      id: `movie-${m.id}`,
      movieId: m.id,
      isWideBanner: false,
      imageUrl: m.posterUrl,
      backdropUrl: m.bannerUrl?.trim() || null,
      title: m.title,
      subtitle:
        m.shortDescription ||
        m.description ||
        "Trải nghiệm màn ảnh sắc nét và âm thanh sống động tại hệ thống rạp Cinezo.",
      href: `/movies/${m.id}`,
      cta: "Mua vé ngay",
      ageRating: m.agerating,
      durationMinutes: m.durationMinutes,
      genreLabel: getGenreLabel(m.genre),
      format: m.format || null,
      language: m.language || null,
      director: m.director || null,
      cast: m.cast || null,
      releaseDate: m.releaseDate || null,
      trailerUrl: m.trailerUrl || null,
    }));
  }, [banners, nowShowing, allMovies]);

  const handleTabChange = useCallback((nextTab: MovieStatusTab) => {
    setActiveTab(nextTab);
    setSelectedGenre("");
  }, []);

  const clearFilters = useCallback(() => {
    setSearchQuery("");
    setSelectedGenre("");
  }, []);

  const hasActiveFilters = Boolean(searchQuery.trim() || selectedGenre);

  return {
    activeTab,
    setActiveTab: handleTabChange,
    selectedGenre,
    setSelectedGenre,
    searchQuery,
    setSearchQuery,
    clearFilters,
    hasActiveFilters,
    availableGenres,
    displayedMovies,
    totalMatchingCount: matchingMovies.length,
    nowShowingCount: nowShowing.length,
    comingSoonCount: comingSoon.length,
    heroSlides,
    posts,
    allMovies,
    isLoadingMovies: moviesQuery.isLoading,
    isErrorMovies: moviesQuery.isError,
    refetchMovies: moviesQuery.refetch,
  };
}

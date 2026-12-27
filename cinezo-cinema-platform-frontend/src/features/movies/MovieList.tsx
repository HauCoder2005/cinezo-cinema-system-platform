"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useDebounce } from "use-debounce";
import type { IPaginateResponse } from "@/types/core/api-types";
import { MoviePublic, IMoviePublic } from "@/types/data/movie-public";
import { useQuickBooking } from "@/hooks/useQuickBooking";
import { PageContainer } from "@/components/ui/SectionWindow";
import MovieCard from "@/components/common/MovieCard";
import {
  ClientPagination,
  ClientSearchInput,
  ClientStateBox,
  MovieStatusTabs,
} from "@/components/common/client";
import { MovieStatusTab } from "@/constants/movie";
import {
  extractGenreOptions,
  extractMovieArray,
  filterMoviesByCriteria,
  partitionMoviesByStatus,
} from "@/lib/movie-catalog";
import { IconChevronDown } from "@/components/icons/CinezoIcons";

const QuickBookingModal = dynamic(() => import("@/features/home/QuickBookingModal"));

interface CinemaListProps {
  initialMoviesData?: IPaginateResponse<IMoviePublic> | null;
  initialQuery?: {
    status?: string;
    genre?: string;
    title?: string;
    page?: number;
    perPage?: number;
  };
}

export default function CinemaList({
  initialMoviesData,
  initialQuery,
}: CinemaListProps) {
  const pathname = usePathname();
  const quickBooking = useQuickBooking();
  const { openForMovie } = quickBooking;

  const initialTab: MovieStatusTab =
    String(initialQuery?.status || "NOW_SHOWING").toUpperCase() === "COMING_SOON"
      ? "COMING_SOON"
      : "NOW_SHOWING";

  const [currentTab, setCurrentTab] = useState<MovieStatusTab>(initialTab);
  const [selectedGenre, setSelectedGenre] = useState(
    String(initialQuery?.genre || "").toUpperCase(),
  );
  const [titleInput, setTitleInput] = useState(initialQuery?.title || "");
  const [page, setPage] = useState(Math.max(1, initialQuery?.page ?? 1));
  const perPage = Math.max(1, initialQuery?.perPage ?? 12);
  const [debouncedTitle] = useDebounce(titleInput, 260);

  const syncUrl = useCallback(
    (next: {
      status?: MovieStatusTab;
      genre?: string;
      title?: string;
      page?: number;
    }) => {
      const qs = new URLSearchParams();
      const status = next.status ?? currentTab;
      const genre = next.genre ?? selectedGenre;
      const title = next.title ?? debouncedTitle.trim();
      const targetPage = next.page ?? page;

      if (status && status !== "NOW_SHOWING") qs.set("status", status);
      if (genre) qs.set("genre", genre);
      if (title) qs.set("title", title);
      if (targetPage > 1) qs.set("page", String(targetPage));
      if (perPage !== 12) qs.set("perPage", String(perPage));

      const queryStr = qs.toString();
      if (typeof window !== "undefined") {
        window.history.replaceState(
          null,
          "",
          queryStr ? `${pathname}?${queryStr}` : pathname,
        );
      }
    },
    [currentTab, debouncedTitle, page, pathname, perPage, selectedGenre],
  );

  const isFirstSearchEffect = useRef(true);
  useEffect(() => {
    if (isFirstSearchEffect.current) {
      isFirstSearchEffect.current = false;
      return;
    }
    syncUrl({ title: debouncedTitle.trim(), page: 1 });
  }, [debouncedTitle]); // eslint-disable-line react-hooks/exhaustive-deps

  const { data, isLoading, isError, refetch } = useQuery({
    ...MoviePublic.getAllMovieStatus(),
    initialData: initialMoviesData ?? undefined,
  });

  const allMovies: IMoviePublic[] = useMemo(() => extractMovieArray(data), [data]);

  const { nowShowing, comingSoon } = useMemo(
    () => partitionMoviesByStatus(allMovies),
    [allMovies],
  );

  const tabSource = currentTab === "NOW_SHOWING" ? nowShowing : comingSoon;

  const availableGenres = useMemo(() => extractGenreOptions(tabSource), [tabSource]);

  const filteredMovies = useMemo(
    () => filterMoviesByCriteria(tabSource, selectedGenre, debouncedTitle),
    [tabSource, selectedGenre, debouncedTitle],
  );

  const totalPages = Math.max(1, Math.ceil(filteredMovies.length / perPage));
  const safePage = Math.min(page, totalPages);

  const paginatedMovies = useMemo(() => {
    const start = (safePage - 1) * perPage;
    return filteredMovies.slice(start, start + perPage);
  }, [filteredMovies, safePage, perPage]);

  const handleTabChange = useCallback(
    (nextTab: MovieStatusTab) => {
      setCurrentTab(nextTab);
      setSelectedGenre("");
      setPage(1);
      syncUrl({ status: nextTab, genre: "", page: 1 });
    },
    [syncUrl],
  );

  const handleGenreChange = useCallback(
    (genre: string) => {
      setSelectedGenre(genre);
      setPage(1);
      syncUrl({ genre, page: 1 });
    },
    [syncUrl],
  );

  const handleClearFilters = useCallback(() => {
    setTitleInput("");
    setSelectedGenre("");
    setPage(1);
    syncUrl({ genre: "", title: "", page: 1 });
  }, [syncUrl]);

  const handlePageChange = useCallback(
    (nextPage: number) => {
      setPage(nextPage);
      syncUrl({ page: nextPage });
    },
    [syncUrl],
  );

  const handleBookById = useCallback(
    (movieId: number | string) => {
      const target = paginatedMovies.find((m) => m.id === Number(movieId));
      if (target) {
        openForMovie(target);
      }
    },
    [openForMovie, paginatedMovies],
  );

  const hasActiveFilters = Boolean(selectedGenre || titleInput.trim());

  return (
    <main className="min-h-[calc(100vh-120px)] bg-[var(--cz-canvas)] py-5 sm:py-10">
      <PageContainer>
        <MovieStatusTabs
          activeTab={currentTab}
          onTabChange={handleTabChange}
          nowShowingCount={nowShowing.length}
          comingSoonCount={comingSoon.length}
          order="showing-first"
          ariaLabel="Danh mục phim"
          size="md"
        />

        {/* Single Minimal Filter Row */}
        <div className="mt-4 flex flex-col gap-2.5 sm:mt-6 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
          <div className="flex flex-wrap items-center gap-3">
            {/* Compact Genre Dropdown */}
            <div className="relative">
              <select
                value={selectedGenre}
                onChange={(e) => handleGenreChange(e.target.value)}
                aria-label="Lọc theo thể loại"
                style={{ appearance: "none", WebkitAppearance: "none", MozAppearance: "none" }}
                className="h-10 appearance-none rounded-[6px] border border-[var(--cz-border-strong)] bg-[var(--cz-window)] pl-3.5 pr-9 text-sm font-semibold text-[var(--cz-text)] transition-colors focus:border-[var(--cz-brand-blue)] focus:outline-none"
              >
                <option value="">Tất cả thể loại</option>
                {availableGenres.map((g) => (
                  <option key={g.value} value={g.value}>
                    {g.label}
                  </option>
                ))}
              </select>
              <IconChevronDown
                size={15}
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[var(--cz-text-muted)]"
              />
            </div>

            {!isLoading && !isError && (
              <span className="text-sm font-medium text-[var(--cz-text-muted)]">
                {filteredMovies.length} phim
              </span>
            )}

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="text-sm font-bold text-[var(--cz-brand-blue)] hover:underline"
              >
                Xóa lọc
              </button>
            )}
          </div>

          <ClientSearchInput
            value={titleInput}
            onChange={setTitleInput}
            placeholder="Tìm tên phim..."
            ariaLabel="Tìm kiếm phim"
            clearAriaLabel="Xóa từ khóa"
            size="sm"
            surface="window"
            className="w-full sm:w-72"
          />
        </div>

        {/* Movie Grid */}
        <div className="mt-5 sm:mt-7">
          {isLoading ? (
            <div className="grid grid-cols-2 gap-3.5 sm:gap-5 md:grid-cols-3 lg:grid-cols-4 lg:gap-7">
              {Array.from({ length: 8 }).map((_, idx) => (
                <div
                  key={idx}
                  className="aspect-[2/3] animate-pulse rounded-[14px] bg-[var(--cz-subtle)]"
                />
              ))}
            </div>
          ) : isError ? (
            <ClientStateBox
              variant="error"
              title="Không thể tải danh sách phim"
              actionLabel="Thử lại"
              actionTone="blue"
              onAction={() => refetch()}
            />
          ) : paginatedMovies.length === 0 ? (
            <ClientStateBox
              variant="empty"
              title="Không tìm thấy phim phù hợp"
              actionLabel={hasActiveFilters ? "Đặt lại bộ lọc" : undefined}
              onAction={hasActiveFilters ? handleClearFilters : undefined}
            />
          ) : (
            <>
              <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-6 sm:gap-y-9 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-7 lg:gap-y-10">
                {paginatedMovies.map((movie, idx) => (
                  <MovieCard
                    key={movie.id}
                    id={movie.id}
                    title={movie.title}
                    posterUrl={movie.posterUrl}
                    genre={movie.genre}
                    durationMinutes={movie.durationMinutes}
                    status={movie.status}
                    ageRating={movie.agerating ?? (movie as any).ageRating}
                    priority={idx < 4}
                    onBookClick={handleBookById}
                  />
                ))}
              </div>

              <ClientPagination
                page={safePage}
                totalPages={totalPages}
                onPageChange={handlePageChange}
                ariaLabel="Phân trang danh sách phim"
              />
            </>
          )}
        </div>
      </PageContainer>

      {quickBooking.isOpen && (
        <QuickBookingModal
          movie={quickBooking.selectedMovie}
          isOpen={quickBooking.isOpen}
          isLoading={quickBooking.isLoading}
          isError={quickBooking.isError}
          onRetry={() => quickBooking.refetch()}
          availableDates={quickBooking.availableDates}
          activeDateKey={quickBooking.activeDateKey}
          onSelectDate={quickBooking.setSelectedDateKey}
          cinemaGroups={quickBooking.cinemaGroups}
          onSelectShowtime={quickBooking.handleSelectShowtime}
          onClose={quickBooking.closeModal}
        />
      )}
    </main>
  );
}

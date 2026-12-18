"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useDebounce } from "use-debounce";
import type { IPaginateResponse } from "@/types/core/api-types";
import { MoviePublic, IMoviePublic } from "@/types/data/movie-public";
import { useQuickBooking } from "@/hooks/useQuickBooking";
import { PageContainer } from "@/components/ui/SectionWindow";
import MovieCard from "@/components/common/MovieCard";
import { MovieStatusTab } from "@/constants/movie";
import {
  extractGenreOptions,
  extractMovieArray,
  filterMoviesByCriteria,
  partitionMoviesByStatus,
} from "@/lib/movie-catalog";
import {
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
  IconClose,
  IconReset,
  IconSearch,
} from "@/components/icons/CinezoIcons";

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
  const router = useRouter();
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
      router.replace(queryStr ? `${pathname}?${queryStr}` : pathname, { scroll: false });
    },
    [currentTab, debouncedTitle, page, pathname, perPage, router, selectedGenre],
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
    <main className="min-h-[calc(100vh-120px)] bg-[var(--cz-canvas)] py-8 sm:py-10">
      <PageContainer>
        {/* Ultra-clean Beta-style Centered Status Tabs */}
        <div
          role="tablist"
          aria-label="Danh mục phim"
          className="flex flex-wrap items-center justify-center gap-8 border-b border-[var(--cz-border)] sm:gap-14"
        >
          <button
            type="button"
            role="tab"
            aria-selected={currentTab === "NOW_SHOWING"}
            onClick={() => handleTabChange("NOW_SHOWING")}
            className={`relative pb-3.5 font-heading text-xl font-bold uppercase tracking-wide transition-colors sm:text-2xl lg:text-[28px] ${
              currentTab === "NOW_SHOWING"
                ? "text-[var(--cz-brand-blue)]"
                : "text-[var(--cz-text-muted)] hover:text-[var(--cz-text)]"
            }`}
          >
            Phim đang chiếu
            <span className="ml-1.5 text-sm font-bold opacity-70 sm:text-base">
              ({nowShowing.length})
            </span>
            {currentTab === "NOW_SHOWING" && (
              <span className="absolute inset-x-0 -bottom-[1px] h-[3.5px] rounded-t-[2px] bg-[var(--cz-brand-blue)]" />
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={currentTab === "COMING_SOON"}
            onClick={() => handleTabChange("COMING_SOON")}
            className={`relative pb-3.5 font-heading text-xl font-bold uppercase tracking-wide transition-colors sm:text-2xl lg:text-[28px] ${
              currentTab === "COMING_SOON"
                ? "text-[var(--cz-brand-blue)]"
                : "text-[var(--cz-text-muted)] hover:text-[var(--cz-text)]"
            }`}
          >
            Phim sắp chiếu
            <span className="ml-1.5 text-sm font-bold opacity-70 sm:text-base">
              ({comingSoon.length})
            </span>
            {currentTab === "COMING_SOON" && (
              <span className="absolute inset-x-0 -bottom-[1px] h-[3.5px] rounded-t-[2px] bg-[var(--cz-brand-blue)]" />
            )}
          </button>
        </div>

        {/* Single Minimal Filter Row */}
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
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

          {/* Compact Search Input */}
          <div className="relative w-full sm:w-72">
            <IconSearch
              size={16}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--cz-text-subtle)]"
            />
            <input
              type="search"
              value={titleInput}
              onChange={(e) => setTitleInput(e.target.value)}
              placeholder="Tìm tên phim..."
              aria-label="Tìm kiếm phim"
              className="h-10 w-full rounded-[6px] border border-[var(--cz-border-strong)] bg-[var(--cz-window)] pl-9 pr-8 text-sm font-medium text-[var(--cz-text)] placeholder:text-[var(--cz-text-subtle)] focus:border-[var(--cz-brand-blue)] focus:outline-none"
            />
            {titleInput && (
              <button
                type="button"
                onClick={() => setTitleInput("")}
                aria-label="Xóa từ khóa"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-[4px] p-1 text-[var(--cz-text-muted)] hover:bg-[var(--cz-subtle)]"
              >
                <IconClose size={14} />
              </button>
            )}
          </div>
        </div>

        {/* Movie Grid */}
        <div className="mt-7">
          {isLoading ? (
            <div className="grid grid-cols-2 gap-5 md:grid-cols-3 lg:grid-cols-4 lg:gap-7">
              {Array.from({ length: 8 }).map((_, idx) => (
                <div
                  key={idx}
                  className="aspect-[2/3] animate-pulse rounded-[14px] bg-[var(--cz-subtle)]"
                />
              ))}
            </div>
          ) : isError ? (
            <div className="rounded-[8px] border border-[var(--cz-border)] bg-[var(--cz-window)] py-16 text-center">
              <p className="font-heading text-xl font-bold text-[var(--cz-text)]">
                Không thể tải danh sách phim
              </p>
              <button
                type="button"
                onClick={() => refetch()}
                className="mt-4 inline-flex items-center gap-2 rounded-[6px] bg-[var(--cz-brand-blue-fill)] px-5 py-2.5 text-sm font-bold text-white hover:bg-[var(--cz-brand-blue-fill-hover)]"
              >
                <IconReset size={16} />
                Thử lại
              </button>
            </div>
          ) : paginatedMovies.length === 0 ? (
            <div className="rounded-[8px] border border-dashed border-[var(--cz-border-strong)] bg-[var(--cz-window)] py-16 text-center">
              <p className="font-heading text-lg font-bold text-[var(--cz-text)]">
                Không tìm thấy phim phù hợp
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="mt-4 rounded-[6px] border border-[var(--cz-brand-blue)] px-5 py-2 text-sm font-bold text-[var(--cz-brand-blue)] hover:border-[var(--cz-brand-blue-fill)] hover:bg-[var(--cz-brand-blue-fill)] hover:text-white"
                >
                  Đặt lại bộ lọc
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-x-5 gap-y-9 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-7 lg:gap-y-10">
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

              {totalPages > 1 && (
                <nav
                  aria-label="Phân trang danh sách phim"
                  className="mt-12 flex items-center justify-center gap-2"
                >
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => handlePageChange(safePage - 1)}
                    className="inline-flex h-10 items-center gap-1 rounded-[6px] border border-[var(--cz-border-strong)] bg-[var(--cz-window)] px-3.5 text-sm font-bold text-[var(--cz-text)] transition-colors hover:border-[var(--cz-brand-blue)] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <IconChevronLeft size={16} />
                    Trước
                  </button>

                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => handlePageChange(p)}
                      className={`inline-flex h-10 w-10 items-center justify-center rounded-[6px] border text-sm font-bold transition-colors ${
                        p === safePage
                          ? "border-[var(--cz-brand-blue-fill)] bg-[var(--cz-brand-blue-fill)] text-white"
                          : "border-[var(--cz-border-strong)] bg-[var(--cz-window)] text-[var(--cz-text)] hover:border-[var(--cz-brand-blue)]"
                      }`}
                    >
                      {p}
                    </button>
                  ))}

                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => handlePageChange(safePage + 1)}
                    className="inline-flex h-10 items-center gap-1 rounded-[6px] border border-[var(--cz-border-strong)] bg-[var(--cz-window)] px-3.5 text-sm font-bold text-[var(--cz-text)] transition-colors hover:border-[var(--cz-brand-blue)] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    Sau
                    <IconChevronRight size={16} />
                  </button>
                </nav>
              )}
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

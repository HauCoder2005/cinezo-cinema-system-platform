"use client";

import React, { memo, useCallback } from "react";
import Link from "next/link";
import type { IMoviePublic } from "@/types/data/movie-public";
import type { GenreChipOption } from "@/hooks/useHomeCatalog";
import type { MovieStatusTab } from "@/constants/movie";
import MovieCard from "@/components/common/MovieCard";
import {
  IconChevronRight,
  IconClose,
  IconReset,
  IconSearch,
} from "@/components/icons/CinezoIcons";

interface MovieCatalogSectionProps {
  activeTab: MovieStatusTab;
  onTabChange: (_tab: MovieStatusTab) => void;
  nowShowingCount: number;
  comingSoonCount: number;
  selectedGenre: string;
  onGenreChange: (_genre: string) => void;
  availableGenres: GenreChipOption[];
  searchQuery: string;
  onSearchChange: (_value: string) => void;
  hasActiveFilters: boolean;
  onClearFilters: () => void;
  movies: IMoviePublic[];
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  onQuickBook: (_movie: IMoviePublic) => void;
}

function MovieCatalogSectionInner({
  activeTab,
  onTabChange,
  nowShowingCount,
  comingSoonCount,
  selectedGenre,
  onGenreChange,
  availableGenres,
  searchQuery,
  onSearchChange,
  hasActiveFilters,
  onClearFilters,
  movies,
  isLoading,
  isError,
  onRetry,
  onQuickBook,
}: MovieCatalogSectionProps) {
  const handleBookById = useCallback(
    (movieId: number | string) => {
      const target = movies.find((m) => m.id === Number(movieId));
      if (target) {
        onQuickBook(target);
      }
    },
    [movies, onQuickBook],
  );

  return (
    <section aria-label="Danh mục phim">
      <div className="flex flex-col items-center">
        {/* Centered Beta-style Status Tabs */}
        <div
          role="tablist"
          aria-label="Trạng thái phim"
          className="flex flex-wrap items-center justify-center gap-6 border-b border-[var(--cz-border)] sm:gap-14"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "COMING_SOON"}
            onClick={() => onTabChange("COMING_SOON")}
            className={`relative pb-4 font-heading text-xl font-bold uppercase tracking-wide transition-colors sm:text-2xl lg:text-[30px] ${
              activeTab === "COMING_SOON"
                ? "text-[var(--cz-brand-blue)]"
                : "text-[var(--cz-text-muted)] hover:text-[var(--cz-text)]"
            }`}
          >
            Phim sắp chiếu
            <span className="ml-2 text-sm font-bold opacity-75 sm:text-base">
              ({comingSoonCount})
            </span>
            {activeTab === "COMING_SOON" && (
              <span className="absolute inset-x-0 -bottom-[1px] h-[4px] rounded-t-[2px] bg-[var(--cz-brand-blue)]" />
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "NOW_SHOWING"}
            onClick={() => onTabChange("NOW_SHOWING")}
            className={`relative pb-4 font-heading text-xl font-bold uppercase tracking-wide transition-colors sm:text-2xl lg:text-[30px] ${
              activeTab === "NOW_SHOWING"
                ? "text-[var(--cz-brand-blue)]"
                : "text-[var(--cz-text-muted)] hover:text-[var(--cz-text)]"
            }`}
          >
            Phim đang chiếu
            <span className="ml-2 text-sm font-bold opacity-75 sm:text-base">
              ({nowShowingCount})
            </span>
            {activeTab === "NOW_SHOWING" && (
              <span className="absolute inset-x-0 -bottom-[1px] h-[4px] rounded-t-[2px] bg-[var(--cz-brand-blue)]" />
            )}
          </button>
        </div>

        {/* Genre Filter Chips & Debounced Search */}
        <div className="mt-7 flex w-full flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          {/* Dynamic Genre Chips */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onGenreChange("")}
              className={`rounded-[6px] border px-3.5 py-2 text-xs font-bold transition-colors sm:text-sm ${
                selectedGenre === ""
                  ? "border-[var(--cz-brand-blue-fill)] bg-[var(--cz-brand-blue-fill)] text-white"
                  : "border-[var(--cz-border-strong)] bg-[var(--cz-window)] text-[var(--cz-text-muted)] hover:border-[var(--cz-brand-blue)] hover:text-[var(--cz-text)]"
              }`}
            >
              Tất cả thể loại
            </button>
            {availableGenres.map((genre) => {
              const active = selectedGenre === genre.value;
              return (
                <button
                  key={genre.value}
                  type="button"
                  onClick={() => onGenreChange(active ? "" : genre.value)}
                  className={`rounded-[6px] border px-3.5 py-2 text-xs font-bold transition-colors sm:text-sm ${
                    active
                      ? "border-[var(--cz-brand-blue-fill)] bg-[var(--cz-brand-blue-fill)] text-white"
                      : "border-[var(--cz-border-strong)] bg-[var(--cz-window)] text-[var(--cz-text-muted)] hover:border-[var(--cz-brand-blue)] hover:text-[var(--cz-text)]"
                  }`}
                >
                  {genre.label}
                </button>
              );
            })}
          </div>

          {/* Search Input */}
          <div className="relative w-full shrink-0 lg:w-80">
            <IconSearch
              size={17}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--cz-text-subtle)]"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Tìm tên phim hoặc thể loại..."
              aria-label="Tìm nhanh tên phim"
              className="w-full rounded-[6px] border border-[var(--cz-border-strong)] bg-[var(--cz-window)] py-2.5 pl-10 pr-9 text-sm font-medium text-[var(--cz-text)] placeholder:text-[var(--cz-text-subtle)] focus:border-[var(--cz-brand-blue)] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                aria-label="Xóa từ khóa tìm kiếm"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-[4px] p-1 text-[var(--cz-text-muted)] hover:bg-[var(--cz-elevated)] hover:text-[var(--cz-text)]"
              >
                <IconClose size={15} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Movie Grid States */}
      <div className="mt-8">
        {isLoading ? (
          <div className="grid grid-cols-2 gap-5 md:grid-cols-3 lg:grid-cols-4 lg:gap-7">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="aspect-[2/3] animate-pulse rounded-[8px] bg-[var(--cz-subtle)]"
              />
            ))}
          </div>
        ) : isError ? (
          <div className="rounded-[8px] border border-[var(--cz-danger)]/30 bg-[var(--cz-window)] py-14 text-center">
            <p className="font-heading text-lg font-bold text-[var(--cz-text)]">
              Không thể tải danh sách phim
            </p>
            <p className="mt-1.5 text-sm text-[var(--cz-text-muted)]">
              Vui lòng kiểm tra kết nối máy chủ rồi thử lại.
            </p>
            <button
              type="button"
              onClick={onRetry}
              className="mt-5 inline-flex items-center gap-2 rounded-[6px] bg-[var(--cz-accent)] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[var(--cz-accent-hover)]"
            >
              <IconReset size={16} />
              Tải lại ngay
            </button>
          </div>
        ) : movies.length === 0 ? (
          <div className="rounded-[8px] border border-dashed border-[var(--cz-border-strong)] bg-[var(--cz-window)] py-16 text-center">
            <p className="font-heading text-lg font-bold text-[var(--cz-text)]">
              Không tìm thấy phim phù hợp.
            </p>
            <p className="mt-1.5 text-sm text-[var(--cz-text-muted)]">
              Thử đổi từ khóa, thể loại hoặc chuyển giữa mục Phim đang chiếu và Phim sắp chiếu.
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={onClearFilters}
                className="mt-5 inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--cz-brand-blue)] px-5 py-2 text-sm font-bold text-[var(--cz-brand-blue)] transition-colors hover:bg-[var(--cz-brand-blue-fill)] hover:border-[var(--cz-brand-blue-fill)] hover:text-white"
              >
                Xóa bộ lọc
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-x-4 gap-y-9 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-7 lg:gap-y-11">
              {movies.map((movie, idx) => (
                <MovieCard
                  key={movie.id}
                  id={movie.id}
                  title={movie.title}
                  posterUrl={movie.posterUrl}
                  genre={movie.genre}
                  durationMinutes={movie.durationMinutes}
                  status={movie.status}
                  ageRating={movie.agerating}
                  priority={idx < 4}
                  onBookClick={handleBookById}
                />
              ))}
            </div>

            <div className="mt-12 flex justify-center">
              <Link
                href="/movies"
                className="inline-flex min-h-[46px] items-center gap-2 rounded-[6px] border-2 border-[var(--cz-brand-blue)] px-8 py-3 text-sm font-bold uppercase tracking-wide text-[var(--cz-brand-blue)] transition-colors hover:bg-[var(--cz-brand-blue-fill)] hover:border-[var(--cz-brand-blue-fill)] hover:text-white sm:text-[15px]"
              >
                Xem toàn bộ danh sách phim
                <IconChevronRight size={17} />
              </Link>
            </div>
          </>
        )}
      </div>
    </section>
  );
}

const MovieCatalogSection = memo(MovieCatalogSectionInner);
export default MovieCatalogSection;

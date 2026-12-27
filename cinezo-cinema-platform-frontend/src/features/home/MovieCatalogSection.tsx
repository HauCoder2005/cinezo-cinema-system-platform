"use client";

import React, { memo, useCallback } from "react";
import Link from "next/link";
import type { IMoviePublic } from "@/types/data/movie-public";
import type { GenreChipOption } from "@/hooks/useHomeCatalog";
import type { MovieStatusTab } from "@/constants/movie";
import MovieCard from "@/components/common/MovieCard";
import {
  ClientFilterChips,
  ClientSearchInput,
  ClientStateBox,
  MovieStatusTabs,
} from "@/components/common/client";
import { IconChevronRight } from "@/components/icons/CinezoIcons";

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
        <MovieStatusTabs
          activeTab={activeTab}
          onTabChange={onTabChange}
          nowShowingCount={nowShowingCount}
          comingSoonCount={comingSoonCount}
          order="coming-first"
          ariaLabel="Trạng thái phim"
        />

        <div className="mt-4 flex w-full flex-col gap-3 sm:mt-7 sm:gap-4 lg:flex-row lg:items-center lg:justify-between">
          <ClientFilterChips
            options={availableGenres}
            value={selectedGenre}
            onChange={onGenreChange}
            allLabel="Tất cả thể loại"
            surface="window"
            size="md"
          />

          <ClientSearchInput
            value={searchQuery}
            onChange={onSearchChange}
            placeholder="Tìm tên phim hoặc thể loại..."
            ariaLabel="Tìm nhanh tên phim"
            clearAriaLabel="Xóa từ khóa tìm kiếm"
            className="w-full shrink-0 lg:w-80"
            surface="window"
          />
        </div>
      </div>

      {/* Movie Grid States */}
      <div className="mt-5 sm:mt-8">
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
          <ClientStateBox
            variant="error"
            title="Không thể tải danh sách phim"
            description="Vui lòng kiểm tra kết nối máy chủ rồi thử lại."
            actionLabel="Tải lại ngay"
            onAction={onRetry}
          />
        ) : movies.length === 0 ? (
          <ClientStateBox
            variant="empty"
            title="Không tìm thấy phim phù hợp."
            description="Thử đổi từ khóa, thể loại hoặc chuyển giữa mục Phim đang chiếu và Phim sắp chiếu."
            actionLabel={hasActiveFilters ? "Xóa bộ lọc" : undefined}
            onAction={hasActiveFilters ? onClearFilters : undefined}
          />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-6 sm:gap-y-9 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-7 lg:gap-y-11">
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

            <div className="mt-8 flex justify-center sm:mt-12">
              <Link
                href="/movies"
                className="inline-flex min-h-[42px] items-center gap-2 rounded-[6px] border-2 border-[var(--cz-brand-blue)] px-6 py-2.5 text-xs font-bold uppercase tracking-wide text-[var(--cz-brand-blue)] transition-colors hover:bg-[var(--cz-brand-blue-fill)] hover:border-[var(--cz-brand-blue-fill)] hover:text-white sm:min-h-[46px] sm:px-8 sm:py-3 sm:text-[15px]"
              >
                <span className="sm:hidden">Xem tất cả phim</span>
                <span className="hidden sm:inline">Xem toàn bộ danh sách phim</span>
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

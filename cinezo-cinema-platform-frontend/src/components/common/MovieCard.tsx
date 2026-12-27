"use client";

import React, { memo } from "react";
import Link from "next/link";
import { IconTicket } from "@/components/icons/CinezoIcons";
import ResilientImage from "@/components/common/ResilientImage";
import {
  getAgeRatingBadgeClass,
  getGenreLabel,
  normalizeMovieStatus,
} from "@/constants/movie";

export interface MovieCardProps {
  id: number | string;
  title: string;
  posterUrl?: string | null;
  genre?: string | null;
  durationMinutes?: number | null;
  status?: string | null;
  ageRating?: string | null;
  priority?: boolean;
  onBookClick?: (_id: number | string) => void;
  className?: string;
}

function MovieCardInner({
  id,
  title,
  posterUrl,
  genre,
  durationMinutes,
  status = "NOW_SHOWING",
  ageRating,
  priority = false,
  onBookClick,
  className = "",
}: MovieCardProps) {
  const isNowShowing = normalizeMovieStatus(status) === "NOW_SHOWING";
  const genreLabel = getGenreLabel(genre);

  return (
    <article className={`group flex h-full flex-col ${className}`}>
      {/* Friendly Beta-style floating rounded poster */}
      <Link
        href={`/movies/${id}`}
        className="relative block aspect-[2/3] w-full overflow-hidden rounded-[14px] bg-[var(--cz-subtle)] shadow-[0_6px_18px_rgba(1,81,152,0.12)] transition-transform duration-200 group-hover:-translate-y-1"
      >
        <ResilientImage
          key={posterUrl ?? `movie-${id}`}
          src={posterUrl}
          alt={title}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : undefined}
          className="h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.03]"
        />

        {/* Cute pastel-vivid Age Rating Badge */}
        {ageRating && (
          <span
            className={`pointer-events-none absolute left-2 top-2 rounded-[5px] px-2 py-0.5 font-mono text-[11px] font-extrabold shadow-sm sm:left-3 sm:top-3 sm:rounded-[6px] sm:px-2.5 sm:text-xs ${getAgeRatingBadgeClass(
              ageRating,
            )}`}
          >
            {ageRating}
          </span>
        )}

        {/* Beta-style diagonal HOT corner ribbon for Now Showing */}
        {isNowShowing ? (
          <span className="pointer-events-none absolute -right-7 top-3.5 rotate-45 bg-[linear-gradient(90deg,#FF4D5E_0%,#FF7A45_100%)] px-8 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white shadow-sm sm:text-[11px]">
            HOT
          </span>
        ) : (
          <span className="pointer-events-none absolute right-2 top-2 rounded-[5px] bg-[#F6D04D] px-2 py-0.5 text-[11px] font-bold text-slate-900 shadow-sm sm:right-3 sm:top-3 sm:rounded-[6px] sm:px-2.5 sm:text-xs">
            Sắp chiếu
          </span>
        )}
      </Link>

      {/* Clean, low-friction Beta-style Movie Info */}
      <div className="mt-2.5 flex flex-1 flex-col sm:mt-3.5">
        <Link
          href={`/movies/${id}`}
          className="truncate font-heading text-[14.5px] font-bold leading-snug text-[var(--cz-brand-blue)] transition-colors hover:text-[var(--cz-accent)] sm:text-[18px]"
          title={title}
        >
          {title}
        </Link>

        {/* Mobile: concise single-line metadata without verbose field labels */}
        {(genreLabel || (durationMinutes && durationMinutes > 0)) && (
          <p className="mt-1 truncate text-xs font-medium text-[var(--cz-text-muted)] tabular-nums sm:hidden">
            {[
              genreLabel,
              durationMinutes && durationMinutes > 0 ? `${durationMinutes}p` : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        )}

        {/* Desktop: original detailed metadata */}
        <div className="mt-1.5 hidden space-y-0.5 text-sm text-[var(--cz-text-muted)] sm:block">
          {genreLabel && (
            <p className="truncate">
              <span className="font-bold text-[var(--cz-text)]">Thể loại:</span> {genreLabel}
            </p>
          )}
          {durationMinutes && durationMinutes > 0 && (
            <p className="tabular-nums">
              <span className="font-bold text-[var(--cz-text)]">Thời lượng:</span>{" "}
              {durationMinutes} phút
            </p>
          )}
        </div>

        {/* Iconic Beta-inspired Sky-Blue Gradient MUA VÉ CTA with coral-pink ticket icon */}
        <div className="mt-auto pt-2.5 sm:pt-3.5">
          {onBookClick && isNowShowing ? (
            <button
              type="button"
              onClick={() => onBookClick(id)}
              className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-[6px] bg-[linear-gradient(90deg,#0A64A7_0%,#258DCF_52%,#3DB1F3_100%)] px-3 py-1.5 text-xs font-extrabold uppercase tracking-wider text-white shadow-sm transition-transform hover:brightness-105 active:scale-[0.99] sm:min-h-[42px] sm:gap-2.5 sm:px-4 sm:py-2 sm:text-sm"
            >
              <IconTicket size={15} className="-rotate-12 text-[#FFE066] sm:h-[18px] sm:w-[18px]" />
              Mua vé
            </button>
          ) : (
            <Link
              href={`/movies/${id}`}
              className={`inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-[6px] px-3 py-1.5 text-xs font-extrabold uppercase tracking-wider text-white shadow-sm transition-transform hover:brightness-105 active:scale-[0.99] sm:min-h-[42px] sm:gap-2.5 sm:px-4 sm:py-2 sm:text-sm ${
                isNowShowing
                  ? "bg-[linear-gradient(90deg,#0A64A7_0%,#258DCF_52%,#3DB1F3_100%)]"
                  : "bg-[linear-gradient(90deg,#FF4D5E_0%,#FF7583_100%)]"
              }`}
            >
              <IconTicket size={15} className="-rotate-12 text-[#FFE066] sm:h-[18px] sm:w-[18px]" />
              {isNowShowing ? (
                "Mua vé"
              ) : (
                <>
                  <span className="sm:hidden">Chi tiết</span>
                  <span className="hidden sm:inline">Xem chi tiết</span>
                </>
              )}
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}

const MovieCard = memo(MovieCardInner);
export default MovieCard;

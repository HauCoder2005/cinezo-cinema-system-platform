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
        className="relative block aspect-[2/3] w-full overflow-hidden rounded-[14px] bg-[var(--cz-subtle)] shadow-[0_6px_18px_rgba(1,81,152,0.12)] transition-all duration-300 group-hover:-translate-y-1 group-hover:shadow-[0_14px_28px_rgba(1,81,152,0.20)]"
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
            className={`pointer-events-none absolute left-3 top-3 rounded-[6px] px-2.5 py-0.5 font-mono text-xs font-extrabold shadow-sm ${getAgeRatingBadgeClass(
              ageRating,
            )}`}
          >
            {ageRating}
          </span>
        )}

        {/* Beta-style diagonal HOT corner ribbon for Now Showing */}
        {isNowShowing ? (
          <span className="pointer-events-none absolute -right-7 top-3.5 rotate-45 bg-[linear-gradient(90deg,#FF4D5E_0%,#FF7A45_100%)] px-8 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-white shadow-sm">
            HOT
          </span>
        ) : (
          <span className="pointer-events-none absolute right-3 top-3 rounded-[6px] bg-[#F6D04D] px-2.5 py-0.5 text-xs font-bold text-slate-900 shadow-sm">
            Sắp chiếu
          </span>
        )}
      </Link>

      {/* Clean, low-friction Beta-style Movie Info */}
      <div className="mt-3.5 flex flex-1 flex-col">
        <Link
          href={`/movies/${id}`}
          className="truncate font-heading text-base font-bold leading-snug text-[var(--cz-brand-blue)] transition-colors hover:text-[var(--cz-accent)] sm:text-[18px]"
          title={title}
        >
          {title}
        </Link>

        <div className="mt-1.5 space-y-0.5 text-[13px] text-[var(--cz-text-muted)] sm:text-sm">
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
        <div className="mt-auto pt-3.5">
          {onBookClick && isNowShowing ? (
            <button
              type="button"
              onClick={() => onBookClick(id)}
              className="inline-flex min-h-[42px] w-full items-center justify-center gap-2.5 rounded-[6px] bg-[linear-gradient(90deg,#0A64A7_0%,#258DCF_52%,#3DB1F3_100%)] px-4 py-2 text-sm font-extrabold uppercase tracking-wider text-white shadow-sm transition-all hover:brightness-105 active:scale-[0.99]"
            >
              <IconTicket size={18} className="-rotate-12 text-[#FFB3C1]" />
              Mua vé
            </button>
          ) : (
            <Link
              href={`/movies/${id}`}
              className={`inline-flex min-h-[42px] w-full items-center justify-center gap-2.5 rounded-[6px] px-4 py-2 text-sm font-extrabold uppercase tracking-wider text-white shadow-sm transition-all hover:brightness-105 active:scale-[0.99] ${
                isNowShowing
                  ? "bg-[linear-gradient(90deg,#0A64A7_0%,#258DCF_52%,#3DB1F3_100%)]"
                  : "bg-[linear-gradient(90deg,#FF4D5E_0%,#FF7583_100%)]"
              }`}
            >
              <IconTicket size={18} className="-rotate-12 text-[#FFE082]" />
              {isNowShowing ? "Mua vé" : "Xem chi tiết"}
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}

const MovieCard = memo(MovieCardInner);
export default MovieCard;

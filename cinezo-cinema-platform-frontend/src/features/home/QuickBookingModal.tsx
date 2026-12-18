"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import type { IMoviePublic } from "@/types/data/movie-public";
import type { CinemaShowtimeGroup } from "@/hooks/useQuickBooking";
import ResilientImage from "@/components/common/ResilientImage";
import { formatShowtimeDateChip, getAgeRatingBadgeClass } from "@/constants/movie";
import {
  IconCalendar,
  IconClock,
  IconClose,
  IconMapPin,
  IconReset,
} from "@/components/icons/CinezoIcons";

interface QuickBookingModalProps {
  movie: Pick<
    IMoviePublic,
    "id" | "title" | "posterUrl" | "agerating" | "durationMinutes"
  > | null;
  isOpen: boolean;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  availableDates: string[];
  activeDateKey: string;
  onSelectDate: (_dateKey: string) => void;
  cinemaGroups: CinemaShowtimeGroup[];
  onSelectShowtime: (_showtimeId: number) => void;
  onClose: () => void;
}

export default function QuickBookingModal({
  movie,
  isOpen,
  isLoading,
  isError,
  onRetry,
  availableDates,
  activeDateKey,
  onSelectDate,
  cinemaGroups,
  onSelectShowtime,
  onClose,
}: QuickBookingModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen || !movie) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-booking-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/70 transition-opacity"
        onClick={onClose}
      />

      {/* Modal Card */}
      <div className="relative z-10 flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-[8px] border border-[var(--cz-border-strong)] bg-[var(--cz-window)] shadow-[var(--cz-shadow-popover)]">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[var(--cz-border)] bg-[var(--cz-elevated)] px-5 py-4 sm:px-7 sm:py-5">
          <div className="flex items-center gap-4">
            <ResilientImage
              src={movie.posterUrl}
              alt={movie.title}
              className="hidden h-16 w-11 shrink-0 rounded-[4px] border border-[var(--cz-border)] object-cover sm:block"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-[4px] bg-[var(--cz-accent-soft)] px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[var(--cz-accent)]">
                  Đặt vé nhanh
                </span>
                {movie.agerating && (
                  <span
                    className={`rounded-[4px] px-2 py-0.5 font-mono text-[11px] font-extrabold ${getAgeRatingBadgeClass(
                      movie.agerating,
                    )}`}
                  >
                    {movie.agerating}
                  </span>
                )}
                {movie.durationMinutes ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--cz-text-muted)] tabular-nums">
                    <IconClock size={13} />
                    {movie.durationMinutes} phút
                  </span>
                ) : null}
              </div>
              <h2
                id="quick-booking-title"
                className="mt-1 truncate font-heading text-lg font-bold text-[var(--cz-text)] sm:text-2xl"
              >
                {movie.title}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng lịch chiếu"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[6px] border border-[var(--cz-border-strong)] bg-[var(--cz-window)] text-[var(--cz-text-muted)] transition-colors hover:border-[var(--cz-accent)] hover:text-[var(--cz-text)]"
          >
            <IconClose size={20} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-7 sm:py-6">
          {isLoading ? (
            <div className="space-y-4 py-6">
              <div className="flex gap-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="h-16 w-24 animate-pulse rounded-[6px] bg-[var(--cz-subtle)]" />
                ))}
              </div>
              <div className="h-32 animate-pulse rounded-[8px] bg-[var(--cz-subtle)]" />
            </div>
          ) : isError ? (
            <div className="rounded-[8px] border border-[var(--cz-danger)]/30 bg-[var(--cz-elevated)] py-10 text-center">
              <p className="font-heading text-base font-bold text-[var(--cz-text)]">
                Không tải được lịch chiếu
              </p>
              <button
                type="button"
                onClick={onRetry}
                className="mt-4 inline-flex items-center gap-2 rounded-[6px] bg-[var(--cz-accent)] px-4 py-2 text-sm font-bold text-white"
              >
                <IconReset size={15} />
                Thử lại
              </button>
            </div>
          ) : availableDates.length === 0 ? (
            <div className="rounded-[8px] border border-dashed border-[var(--cz-border-strong)] bg-[var(--cz-elevated)] py-12 text-center">
              <IconCalendar size={34} className="mx-auto text-[var(--cz-text-subtle)]" />
              <p className="mt-3 font-heading text-lg font-bold text-[var(--cz-text)]">
                Hiện chưa có suất chiếu khả dụng
              </p>
              <p className="mt-1 text-sm text-[var(--cz-text-muted)]">
                Bạn có thể xem thông tin chi tiết phim hoặc quay lại sau khi rạp mở lịch.
              </p>
              <Link
                href={`/movies/${movie.id}`}
                onClick={onClose}
                className="mt-5 inline-flex items-center rounded-[6px] bg-[var(--cz-brand-blue-fill)] px-5 py-2.5 text-sm font-bold text-white hover:bg-[var(--cz-brand-blue-fill-hover)]"
              >
                Xem chi tiết phim
              </Link>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Date Strip */}
              <div>
                <p className="mb-2.5 text-xs font-bold uppercase tracking-wider text-[var(--cz-text-muted)]">
                  Chọn ngày chiếu
                </p>
                <div className="flex gap-2.5 overflow-x-auto pb-1">
                  {availableDates.map((dateKey) => {
                    const chip = formatShowtimeDateChip(dateKey);
                    const active = activeDateKey === dateKey;
                    return (
                      <button
                        key={dateKey}
                        type="button"
                        onClick={() => onSelectDate(dateKey)}
                        className={`min-w-[92px] rounded-[6px] border px-3.5 py-2.5 text-center transition-colors ${
                          active
                            ? "border-[var(--cz-brand-blue-fill)] bg-[var(--cz-brand-blue-fill)] text-white"
                            : "border-[var(--cz-border-strong)] bg-[var(--cz-elevated)] text-[var(--cz-text)] hover:border-[var(--cz-brand-blue)]"
                        }`}
                      >
                        <div className="text-lg font-extrabold leading-none tabular-nums">
                          {chip.day}/{chip.month}
                        </div>
                        <div
                          className={`mt-1 text-xs font-bold ${
                            active ? "text-white/90" : "text-[var(--cz-text-muted)]"
                          }`}
                        >
                          {chip.weekday}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Cinema -> Format -> Showtimes */}
              <div className="space-y-4">
                {cinemaGroups.map((cinema) => (
                  <div
                    key={cinema.cinemaId}
                    className="rounded-[8px] border border-[var(--cz-border)] bg-[var(--cz-elevated)] p-4 sm:p-5"
                  >
                    <div className="mb-4 border-b border-[var(--cz-border)] pb-3">
                      <h3 className="font-heading text-base font-bold text-[var(--cz-brand-blue)] sm:text-lg">
                        {cinema.cinemaName}
                      </h3>
                      {cinema.address && (
                        <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[var(--cz-text-muted)]">
                          <IconMapPin size={14} className="shrink-0" />
                          <span>{cinema.address}</span>
                        </p>
                      )}
                    </div>

                    <div className="space-y-4">
                      {Object.entries(cinema.formats).map(([format, slots]) => (
                        <div key={format}>
                          <p className="mb-2.5 text-xs font-bold uppercase tracking-wider text-[var(--cz-text-muted)]">
                            {format}
                          </p>
                          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-6">
                            {slots.map((slot) => {
                              const soldOut =
                                typeof slot.availableSeats === "number" &&
                                slot.availableSeats <= 0;
                              return (
                                <button
                                  key={slot.id}
                                  type="button"
                                  disabled={soldOut}
                                  onClick={() => onSelectShowtime(slot.id)}
                                  className={`rounded-[6px] border px-3 py-2.5 text-center transition-all ${
                                    soldOut
                                      ? "cursor-not-allowed border-[var(--cz-border)] bg-[var(--cz-subtle)] opacity-55"
                                      : "border-[var(--cz-border-strong)] bg-[var(--cz-window)] hover:border-[var(--cz-accent)] hover:bg-[var(--cz-accent)] hover:text-white"
                                  }`}
                                >
                                  <div className="text-base font-extrabold tabular-nums">
                                    {slot.timeLabel}
                                  </div>
                                  <div className="mt-0.5 text-[11px] font-semibold opacity-80">
                                    {soldOut
                                      ? "Hết ghế"
                                      : typeof slot.availableSeats === "number"
                                        ? `${slot.availableSeats} ghế`
                                        : "Chọn ghế"}
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-[var(--cz-border)] bg-[var(--cz-elevated)] px-5 py-3 sm:px-7">
          <Link
            href={`/movies/${movie.id}`}
            onClick={onClose}
            className="text-sm font-bold text-[var(--cz-brand-blue)] hover:underline"
          >
            Xem đầy đủ thông tin & đánh giá phim →
          </Link>
          <button
            type="button"
            onClick={onClose}
            className="rounded-[6px] border border-[var(--cz-border-strong)] bg-[var(--cz-window)] px-4 py-2 text-sm font-bold text-[var(--cz-text)] hover:bg-[var(--cz-subtle)]"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}

"use client";

import React, { memo, useEffect, useState } from "react";
import Link from "next/link";
import { PageContainer } from "@/components/ui/SectionWindow";
import ResilientImage from "@/components/common/ResilientImage";
import { formatDateVi } from "@/utils/format";
import {
  IconCalendar,
  IconChevronLeft,
  IconChevronRight,
  IconClock,
  IconClose,
  IconFilm,
  IconFlame,
  IconPlay,
  IconTicket,
} from "@/components/icons/CinezoIcons";
import type { HeroSlideItem } from "@/hooks/useHomeCatalog";

interface HeroCarouselProps {
  slides: HeroSlideItem[];
  isLoading: boolean;
  onQuickBookMovie?: (_movieId: number) => void;
}

function toEmbedUrl(url?: string | null): string | null {
  if (!url?.trim()) return null;
  const match = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  if (match) return `https://www.youtube.com/embed/${match[1]}?autoplay=1`;
  return url;
}

function HeroCarouselInner({
  slides,
  isLoading,
  onQuickBookMovie,
}: HeroCarouselProps) {
  const [slideIndex, setSlideIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [trailerUrlOpen, setTrailerUrlOpen] = useState<string | null>(null);
  const [trailerTitle, setTrailerTitle] = useState<string>("");

  const totalSlides = slides.length;

  useEffect(() => {
    if (totalSlides <= 1 || isPaused || trailerUrlOpen) return;
    const timer = window.setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % totalSlides);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [totalSlides, isPaused, trailerUrlOpen]);

  useEffect(() => {
    if (!trailerUrlOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setTrailerUrlOpen(null);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [trailerUrlOpen]);

  const activeIdx = slideIndex % Math.max(totalSlides, 1);
  const activeSlide = slides[activeIdx];
  const hasRealBackdrop = Boolean(activeSlide?.backdropUrl?.trim());
  const ambientImage = activeSlide?.backdropUrl || activeSlide?.imageUrl;
  const trailerEmbed = toEmbedUrl(activeSlide?.trailerUrl);
  const formattedRelease = activeSlide?.releaseDate
    ? formatDateVi(activeSlide.releaseDate, "")
    : "";

  return (
    <section
      aria-label="Banner nổi bật"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className="relative w-full overflow-hidden bg-[#062447] dark:bg-[#09090B]"
    >
      {isLoading && totalSlides === 0 ? (
        <div className="min-h-[600px] w-full animate-pulse bg-[var(--cz-subtle)] sm:min-h-[660px] lg:min-h-[max(720px,calc(100svh-118px))]" />
      ) : activeSlide ? (
        <div className="relative flex min-h-[600px] w-full flex-col justify-between pt-10 pb-7 sm:min-h-[660px] sm:pt-12 sm:pb-8 lg:min-h-[max(720px,calc(100svh-118px))] lg:pt-14 lg:pb-8">
          {activeSlide.isWideBanner ? (
            <>
              <ResilientImage
                key={`fg-${activeSlide.id}`}
                src={activeSlide.imageUrl}
                alt={activeSlide.title}
                loading="eager"
                fetchPriority="high"
                className="absolute inset-0 z-[1] h-full w-full object-cover object-center"
              />
              <div className="pointer-events-none absolute inset-0 z-[2] bg-gradient-to-r from-[#041D3D]/92 via-[#041D3D]/58 to-transparent dark:from-[#09090B]/92 dark:via-[#09090B]/60 dark:to-transparent" />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[2] h-40 bg-gradient-to-t from-[#041D3D]/90 via-[#041D3D]/40 to-transparent dark:from-[#09090B] dark:via-[#09090B]/65 dark:to-transparent" />

              <div className="relative z-[3] flex flex-1 items-center">
                <PageContainer className="px-6 sm:px-14 lg:px-16">
                  <div className="max-w-2xl">
                    <span className="inline-flex items-center gap-2 rounded-full bg-[#FF4D5E] px-3.5 py-1 text-xs font-bold tracking-wide text-white shadow-sm">
                      Cinezo Cinema
                    </span>
                    <h1 className="mt-5 font-heading text-4xl font-bold leading-[1.08] text-white drop-shadow-[0_6px_28px_rgba(0,0,0,0.4)] sm:text-5xl lg:text-[58px]">
                      {activeSlide.title}
                    </h1>
                    <p className="mt-5 max-w-[54ch] text-base leading-relaxed text-white/88 sm:text-lg">
                      {activeSlide.subtitle}
                    </p>
                    <div className="mt-8 flex flex-wrap items-center gap-3.5">
                      <Link
                        href={activeSlide.href}
                        className="inline-flex min-h-[52px] items-center gap-2.5 rounded-[12px] bg-[#FF4D5E] px-8 py-3 text-[15px] font-bold tracking-wide text-white shadow-[0_14px_32px_-6px_rgba(255,77,94,0.55)] transition-all hover:bg-[#E6394B]"
                      >
                        <IconTicket size={19} className="-rotate-12 text-[#FFE066]" />
                        {activeSlide.cta}
                      </Link>
                      <Link
                        href="/cinemas"
                        className="inline-flex min-h-[52px] items-center gap-2 rounded-[12px] bg-white/14 px-6 py-3 text-[15px] font-bold tracking-wide text-white backdrop-blur-md transition-colors hover:bg-white/24"
                      >
                        Xem lịch chiếu
                      </Link>
                    </div>
                  </div>
                </PageContainer>
              </div>
            </>
          ) : (
            <>
              {/* Movie-driven ambient backdrop so each slide carries its own natural mood lighting */}
              {ambientImage && (
                <ResilientImage
                  key={`ambient-${activeSlide.id}`}
                  src={ambientImage}
                  alt=""
                  ariaHidden
                  loading="eager"
                  fetchPriority="high"
                  className={
                    hasRealBackdrop
                      ? "pointer-events-none absolute inset-0 z-[1] h-full w-full scale-105 object-cover object-center opacity-65 transition-opacity duration-700 dark:opacity-50"
                      : "pointer-events-none absolute inset-0 z-[1] h-full w-full scale-125 object-cover object-center opacity-55 blur-2xl saturate-140 transition-opacity duration-700 dark:opacity-42"
                  }
                />
              )}

              {/* Smooth directional cinema vignette — readable on the left, luminous around poster on the right */}
              <div className="pointer-events-none absolute inset-0 z-[2] bg-[radial-gradient(ellipse_75%_85%_at_76%_44%,rgba(56,189,248,0.16),transparent_62%),linear-gradient(100deg,rgba(4,28,60,0.92)_0%,rgba(6,44,88,0.74)_48%,rgba(5,26,56,0.45)_100%)] dark:bg-[radial-gradient(ellipse_70%_80%_at_76%_44%,rgba(255,77,94,0.12),transparent_60%),linear-gradient(100deg,rgba(9,9,11,0.94)_0%,rgba(9,9,11,0.75)_48%,rgba(9,9,11,0.46)_100%)]" />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[2] h-44 bg-gradient-to-t from-[#041C3C]/95 via-[#041C3C]/45 to-transparent dark:from-[#09090B] dark:via-[#09090B]/70 dark:to-transparent" />

              {/* Main Stage Content */}
              <div className="relative z-[3] flex flex-1 items-center py-4 lg:py-6">
                <PageContainer className="px-5 sm:px-12 lg:px-14">
                  <div className="grid grid-cols-1 items-center gap-8 md:grid-cols-12 lg:gap-12">
                    {/* Left: Editorial Cinema Information Stack */}
                    <div className="order-2 md:order-1 md:col-span-7">
                      {/* Status & Format Row */}
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FF4D5E] px-3.5 py-1 text-xs font-bold tracking-wide text-white shadow-sm">
                          <IconFlame size={13} className="text-[#FFE066]" />
                          Phim hot trong tuần
                        </span>
                        {activeSlide.ageRating && (
                          <span className="inline-flex items-center rounded-full bg-[#F6D04D] px-2.5 py-1 font-mono text-xs font-extrabold text-slate-900">
                            {activeSlide.ageRating}
                          </span>
                        )}
                        {activeSlide.format && (
                          <span className="inline-flex items-center rounded-full bg-white/14 px-3 py-1 font-mono text-xs font-bold text-white backdrop-blur-sm">
                            {activeSlide.format}
                          </span>
                        )}
                        {activeSlide.language && (
                          <span className="inline-flex items-center rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-white/90 backdrop-blur-sm">
                            {activeSlide.language}
                          </span>
                        )}
                      </div>

                      {/* Grand Movie Headline */}
                      <h1 className="mt-5 font-heading text-4xl font-bold leading-[1.08] tracking-tight text-white drop-shadow-[0_6px_28px_rgba(0,0,0,0.4)] sm:text-5xl lg:text-[54px] xl:text-[60px]">
                        {activeSlide.title}
                      </h1>

                      {/* Key Movie Facts Row */}
                      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-semibold text-white/90 sm:text-[15px]">
                        {activeSlide.genreLabel && (
                          <span className="inline-flex items-center gap-1.5">
                            <IconFilm size={16} className="text-[#FF8FA3]" />
                            {activeSlide.genreLabel}
                          </span>
                        )}
                        {activeSlide.durationMinutes ? (
                          <span className="inline-flex items-center gap-1.5 tabular-nums">
                            <IconClock size={16} className="text-[#FFD166]" />
                            {activeSlide.durationMinutes} phút
                          </span>
                        ) : null}
                        {formattedRelease && (
                          <span className="inline-flex items-center gap-1.5 tabular-nums">
                            <IconCalendar size={16} className="text-[#7DD3FC]" />
                            Khởi chiếu {formattedRelease}
                          </span>
                        )}
                      </div>

                      {/* Movie Synopsis */}
                      <p className="mt-5 line-clamp-3 max-w-[54ch] text-[15px] leading-[1.7] text-white/84 sm:text-base lg:text-[17px]">
                        {activeSlide.subtitle}
                      </p>

                      {/* Real Movie Credits (Director & Cast when present) */}
                      {(activeSlide.director || activeSlide.cast) && (
                        <div className="mt-5 space-y-1.5 text-xs sm:text-sm">
                          {activeSlide.director && (
                            <p className="truncate text-white/85">
                              <span className="font-semibold text-white/55">Đạo diễn: </span>
                              <span className="font-semibold">{activeSlide.director}</span>
                            </p>
                          )}
                          {activeSlide.cast && (
                            <p className="line-clamp-1 max-w-[56ch] text-white/85">
                              <span className="font-semibold text-white/55">Diễn viên: </span>
                              <span>{activeSlide.cast}</span>
                            </p>
                          )}
                        </div>
                      )}

                      {/* Action Buttons: Clear Primary -> Secondary -> Tertiary Hierarchy */}
                      <div className="mt-8 flex flex-wrap items-center gap-3.5">
                        {activeSlide.movieId && onQuickBookMovie ? (
                          <button
                            type="button"
                            onClick={() => onQuickBookMovie(activeSlide.movieId!)}
                            className="inline-flex min-h-[52px] cursor-pointer items-center gap-2.5 rounded-[12px] bg-[#FF4D5E] px-8 py-3 text-[15px] font-bold tracking-wide text-white shadow-[0_14px_32px_-6px_rgba(255,77,94,0.58)] transition-all hover:bg-[#E6394B] active:scale-[0.98]"
                          >
                            <IconTicket size={19} className="-rotate-12 text-[#FFE066]" />
                            {activeSlide.cta}
                          </button>
                        ) : (
                          <Link
                            href={activeSlide.href}
                            className="inline-flex min-h-[52px] items-center gap-2.5 rounded-[12px] bg-[#FF4D5E] px-8 py-3 text-[15px] font-bold tracking-wide text-white shadow-[0_14px_32px_-6px_rgba(255,77,94,0.58)] transition-all hover:bg-[#E6394B]"
                          >
                            <IconTicket size={19} className="-rotate-12 text-[#FFE066]" />
                            {activeSlide.cta}
                          </Link>
                        )}

                        {trailerEmbed && (
                          <button
                            type="button"
                            onClick={() => {
                              setTrailerTitle(activeSlide.title);
                              setTrailerUrlOpen(trailerEmbed);
                            }}
                            className="inline-flex min-h-[52px] cursor-pointer items-center gap-2.5 rounded-[12px] bg-white/14 px-6 py-3 text-[15px] font-bold tracking-wide text-white backdrop-blur-md transition-colors hover:bg-white/24"
                          >
                            <IconPlay size={18} className="text-[#FFD166]" />
                            Xem trailer
                          </button>
                        )}

                        <Link
                          href={activeSlide.href}
                          className={
                            trailerEmbed
                              ? "inline-flex min-h-[52px] items-center gap-1.5 rounded-[12px] px-3 py-3 text-sm font-bold text-white/82 transition-colors hover:text-white sm:text-[15px]"
                              : "inline-flex min-h-[52px] items-center gap-2 rounded-[12px] bg-white/14 px-6 py-3 text-[15px] font-bold tracking-wide text-white backdrop-blur-md transition-colors hover:bg-white/24"
                          }
                        >
                          Chi tiết phim
                          <IconChevronRight size={16} />
                        </Link>
                      </div>
                    </div>

                    {/* Right: Luminous Floating Borderless Movie Poster */}
                    <div className="order-1 flex justify-center md:order-2 md:col-span-5 md:justify-end">
                      <div className="relative">
                        {/* Organic soft glow bleeding from the poster artwork */}
                        <ResilientImage
                          key={`halo-${activeSlide.id}`}
                          src={activeSlide.imageUrl}
                          alt=""
                          ariaHidden
                          loading="eager"
                          className="pointer-events-none absolute inset-0 -z-10 h-full w-full scale-105 rounded-[26px] object-cover opacity-50 blur-3xl saturate-150"
                        />
                        <Link
                          href={activeSlide.href}
                          className="group relative block w-[240px] overflow-hidden rounded-[22px] bg-black/25 shadow-[0_32px_80px_-14px_rgba(0,0,0,0.72)] transition-transform duration-300 hover:-translate-y-1.5 hover:scale-[1.02] sm:w-[290px] lg:w-[340px] xl:w-[375px]"
                        >
                          <ResilientImage
                            key={`poster-${activeSlide.id}`}
                            src={activeSlide.imageUrl}
                            alt={activeSlide.title}
                            loading="eager"
                            fetchPriority="high"
                            className="aspect-[2/3] w-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.03]"
                          />
                        </Link>
                      </div>
                    </div>
                  </div>
                </PageContainer>
              </div>
            </>
          )}

          {/* Soft Floating Left/Right Slide Arrows (wide screens only so they never overlap text/poster) */}
          {totalSlides > 1 && (
            <>
              <button
                type="button"
                onClick={() => setSlideIndex((prev) => (prev - 1 + totalSlides) % totalSlides)}
                aria-label="Banner trước"
                className="absolute left-6 top-[45%] z-10 hidden h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-black/22 text-white/80 backdrop-blur-sm transition-all duration-200 hover:bg-black/45 hover:text-white active:scale-95 2xl:flex"
              >
                <IconChevronLeft size={24} />
              </button>
              <button
                type="button"
                onClick={() => setSlideIndex((prev) => (prev + 1) % totalSlides)}
                aria-label="Banner tiếp theo"
                className="absolute right-6 top-[45%] z-10 hidden h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-black/22 text-white/80 backdrop-blur-sm transition-all duration-200 hover:bg-black/45 hover:text-white active:scale-95 2xl:flex"
              >
                <IconChevronRight size={24} />
              </button>
            </>
          )}

          {/* Bottom Interactive Cinema Filmstrip Switcher (Desktop) + Clean Pill Dots (Mobile) */}
          {totalSlides > 1 && (
            <div className="relative z-[3] mt-6">
              <PageContainer className="px-5 sm:px-12 lg:px-14">
                {/* Desktop Filmstrip Thumbnail Rail */}
                <div
                  role="tablist"
                  aria-label="Chọn phim nổi bật"
                  className="hidden grid-cols-5 gap-3 md:grid"
                >
                  {slides.map((slide, idx) => {
                    const active = idx === activeIdx;
                    return (
                      <button
                        key={slide.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setSlideIndex(idx)}
                        className={`group flex cursor-pointer items-center gap-3 rounded-[12px] p-2.5 text-left backdrop-blur-md transition-all duration-200 ${
                          active
                            ? "bg-white/18 text-white shadow-[0_12px_28px_-10px_rgba(0,0,0,0.5)]"
                            : "bg-white/6 text-white/75 hover:bg-white/12 hover:text-white"
                        }`}
                      >
                        <div className="h-12 w-9 shrink-0 overflow-hidden rounded-[7px] bg-black/30">
                          <ResilientImage
                            src={slide.imageUrl}
                            alt={slide.title}
                            className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-105"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-bold leading-snug lg:text-[13px]">
                            {slide.title}
                          </p>
                          <p className="mt-0.5 truncate text-[11px] font-medium text-white/60">
                            {slide.genreLabel ||
                              (slide.durationMinutes ? `${slide.durationMinutes} phút` : "Đang chiếu")}
                          </p>
                          <div className="mt-1.5 h-[2.5px] w-full overflow-hidden rounded-full bg-white/12">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                active ? "w-full bg-[#FF4D5E]" : "w-0 bg-white/40 group-hover:w-1/3"
                              }`}
                            />
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Mobile Compact Pill Indicators */}
                <div className="flex items-center justify-center gap-2 md:hidden">
                  {slides.map((s, idx) => {
                    const active = idx === activeIdx;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSlideIndex(idx)}
                        aria-label={`Chuyển đến slide ${idx + 1}`}
                        aria-current={active ? "true" : undefined}
                        className={`h-1.5 cursor-pointer rounded-full transition-all duration-300 ${
                          active ? "w-7 bg-white" : "w-2 bg-white/35 hover:bg-white/65"
                        }`}
                      />
                    );
                  })}
                </div>
              </PageContainer>
            </div>
          )}
        </div>
      ) : null}

      {/* Inline Trailer Lightbox Modal */}
      {trailerUrlOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Trailer ${trailerTitle}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-4 backdrop-blur-sm sm:p-8"
          onClick={() => setTrailerUrlOpen(null)}
        >
          <div
            className="relative w-full max-w-4xl overflow-hidden rounded-[16px] bg-black shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between bg-zinc-950/95 px-5 py-3.5 text-white">
              <p className="truncate font-heading text-sm font-bold sm:text-base">
                Trailer — {trailerTitle}
              </p>
              <button
                type="button"
                onClick={() => setTrailerUrlOpen(null)}
                aria-label="Đóng trailer"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white/85 transition-colors hover:bg-white/20 hover:text-white"
              >
                <IconClose size={16} />
              </button>
            </div>
            <div className="aspect-video w-full bg-black">
              <iframe
                src={trailerUrlOpen}
                title={`Trailer ${trailerTitle}`}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="h-full w-full border-0"
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

const HeroCarousel = memo(HeroCarouselInner);
export default HeroCarousel;

"use client";

import React, { memo, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { PageContainer } from "@/components/ui/SectionWindow";
import ResilientImage from "@/components/common/ResilientImage";
import TrailerLightboxModal from "@/components/common/TrailerLightboxModal";
import { formatDateVi } from "@/utils/format";
import { getYouTubeEmbedUrl } from "@/utils/youtube";
import {
  IconCalendar,
  IconChevronLeft,
  IconChevronRight,
  IconClock,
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
  const closeTrailer = useCallback(() => setTrailerUrlOpen(null), []);

  useEffect(() => {
    if (totalSlides <= 1 || isPaused || trailerUrlOpen) return;
    const timer = window.setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % totalSlides);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [totalSlides, isPaused, trailerUrlOpen]);

  const activeIdx = slideIndex % Math.max(totalSlides, 1);
  const activeSlide = slides[activeIdx];
  const hasRealBackdrop = Boolean(activeSlide?.backdropUrl?.trim());
  const ambientImage = activeSlide?.backdropUrl || activeSlide?.imageUrl;
  const trailerEmbed = getYouTubeEmbedUrl(activeSlide?.trailerUrl, { autoplay: true });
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
        <div className="min-h-[440px] w-full animate-pulse bg-[var(--cz-subtle)] sm:min-h-[660px] lg:min-h-[max(720px,calc(100svh-118px))]" />
      ) : activeSlide ? (
        <div className="relative flex min-h-[440px] w-full flex-col justify-between pt-6 pb-5 sm:min-h-[660px] sm:pt-12 sm:pb-8 lg:min-h-[max(720px,calc(100svh-118px))] lg:pt-14 lg:pb-8">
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
                <PageContainer className="px-5 sm:px-14 lg:px-16">
                  <div className="max-w-2xl">
                    <span className="inline-flex items-center gap-2 rounded-full bg-[#FF4D5E] px-3 py-1 text-[11px] font-bold tracking-wide text-white shadow-sm sm:px-3.5 sm:text-xs">
                      Cinezo Cinema
                    </span>
                    <h1 className="mt-3 font-heading text-2xl font-bold leading-[1.12] text-white drop-shadow-[0_6px_28px_rgba(0,0,0,0.4)] sm:mt-5 sm:text-5xl sm:leading-[1.08] lg:text-[58px]">
                      {activeSlide.title}
                    </h1>
                    <p className="mt-5 hidden max-w-[54ch] text-base leading-relaxed text-white/88 sm:block sm:text-lg">
                      {activeSlide.subtitle}
                    </p>
                    <div className="mt-5 flex flex-wrap items-center gap-2.5 sm:mt-8 sm:gap-3.5">
                      <Link
                        href={activeSlide.href}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-[10px] bg-[#FF4D5E] px-5 py-2.5 text-sm font-bold tracking-wide text-white shadow-[0_14px_32px_-6px_rgba(255,77,94,0.55)] transition-colors hover:bg-[#E6394B] sm:min-h-[52px] sm:gap-2.5 sm:rounded-[12px] sm:px-8 sm:py-3 sm:text-[15px]"
                      >
                        <IconTicket size={17} className="-rotate-12 text-[#FFE066] sm:h-[19px] sm:w-[19px]" />
                        {activeSlide.cta}
                      </Link>
                      <Link
                        href="/cinemas"
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-[10px] border border-white/20 bg-slate-950/45 px-4 py-2.5 text-sm font-bold tracking-wide text-white transition-colors hover:bg-slate-950/65 sm:min-h-[52px] sm:rounded-[12px] sm:px-6 sm:py-3 sm:text-[15px]"
                      >
                        <span className="sm:hidden">Lịch chiếu</span>
                        <span className="hidden sm:inline">Xem lịch chiếu</span>
                      </Link>
                    </div>
                  </div>
                </PageContainer>
              </div>
            </>
          ) : (
            <>
              {/* Lightweight cinema backdrop (avoids full-viewport GPU Gaussian blur thrashing) */}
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
                      ? "pointer-events-none absolute inset-0 z-[1] h-full w-full object-cover object-center opacity-55 dark:opacity-42"
                      : "pointer-events-none absolute inset-0 z-[1] h-full w-full object-cover object-center opacity-22 dark:opacity-18"
                  }
                />
              )}

              {/* Smooth directional cinema vignette — readable on the left, luminous around poster on the right */}
              <div className="pointer-events-none absolute inset-0 z-[2] bg-[radial-gradient(ellipse_75%_85%_at_76%_44%,rgba(56,189,248,0.16),transparent_62%),linear-gradient(100deg,rgba(4,28,60,0.92)_0%,rgba(6,44,88,0.74)_48%,rgba(5,26,56,0.45)_100%)] dark:bg-[radial-gradient(ellipse_70%_80%_at_76%_44%,rgba(255,77,94,0.12),transparent_60%),linear-gradient(100deg,rgba(9,9,11,0.94)_0%,rgba(9,9,11,0.75)_48%,rgba(9,9,11,0.46)_100%)]" />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[2] h-44 bg-gradient-to-t from-[#041C3C]/95 via-[#041C3C]/45 to-transparent dark:from-[#09090B] dark:via-[#09090B]/70 dark:to-transparent" />

              {/* Main Stage Content */}
              <div className="relative z-[3] flex flex-1 items-center py-2 sm:py-4 lg:py-6">
                <PageContainer className="px-5 sm:px-12 lg:px-14">
                  <div className="grid grid-cols-1 items-center gap-4 md:grid-cols-12 md:gap-8 lg:gap-12">
                    {/* Left: Editorial Cinema Information Stack (compact centered card on mobile) */}
                    <div className="order-2 text-center md:order-1 md:col-span-7 md:text-left">
                      {/* Status & Format Row */}
                      <div className="flex flex-wrap items-center justify-center gap-2 md:justify-start md:gap-2.5">
                        <span className="hidden items-center gap-1.5 rounded-full bg-[#FF4D5E] px-3.5 py-1 text-xs font-bold tracking-wide text-white shadow-sm md:inline-flex">
                          <IconFlame size={13} className="text-[#FFE066]" />
                          Phim hot trong tuần
                        </span>
                        {activeSlide.ageRating && (
                          <span className="inline-flex items-center rounded-full bg-[#F6D04D] px-2.5 py-0.5 font-mono text-[11px] font-extrabold text-slate-900 md:py-1 md:text-xs">
                            {activeSlide.ageRating}
                          </span>
                        )}
                        {activeSlide.format && (
                          <span className="inline-flex items-center rounded-full border border-white/15 bg-slate-950/45 px-2.5 py-0.5 font-mono text-[11px] font-bold text-white md:px-3 md:py-1 md:text-xs">
                            {activeSlide.format}
                          </span>
                        )}
                        {activeSlide.language && (
                          <span className="hidden items-center rounded-full border border-white/15 bg-slate-950/35 px-3 py-1 text-xs font-semibold text-white/90 md:inline-flex">
                            {activeSlide.language}
                          </span>
                        )}
                      </div>

                      {/* Grand Movie Headline */}
                      <h1 className="mt-2.5 line-clamp-2 font-heading text-2xl font-bold leading-[1.14] tracking-tight text-white drop-shadow-[0_6px_28px_rgba(0,0,0,0.4)] sm:mt-4 sm:text-4xl md:mt-5 md:line-clamp-none md:text-5xl md:leading-[1.08] lg:text-[54px] xl:text-[60px]">
                        {activeSlide.title}
                      </h1>

                      {/* Key Movie Facts Row */}
                      <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs font-semibold text-white/85 sm:text-sm md:mt-4 md:justify-start md:gap-x-5 md:gap-y-2 md:text-[15px] md:text-white/90">
                        {activeSlide.genreLabel && (
                          <span className="inline-flex items-center gap-1.5">
                            <IconFilm size={14} className="text-[#FF8FA3] md:h-4 md:w-4" />
                            {activeSlide.genreLabel}
                          </span>
                        )}
                        {activeSlide.durationMinutes ? (
                          <span className="inline-flex items-center gap-1.5 tabular-nums">
                            <IconClock size={14} className="text-[#FFD166] md:h-4 md:w-4" />
                            {activeSlide.durationMinutes} phút
                          </span>
                        ) : null}
                        {formattedRelease && (
                          <span className="hidden items-center gap-1.5 tabular-nums md:inline-flex">
                            <IconCalendar size={16} className="text-[#7DD3FC]" />
                            Khởi chiếu {formattedRelease}
                          </span>
                        )}
                      </div>

                      {/* Movie Synopsis (Desktop & Tablet only to keep mobile hero crisp) */}
                      <p className="mt-5 hidden line-clamp-3 max-w-[54ch] text-[15px] leading-[1.7] text-white/84 md:block md:text-base lg:text-[17px]">
                        {activeSlide.subtitle}
                      </p>

                      {/* Real Movie Credits (Desktop & Tablet only) */}
                      {(activeSlide.director || activeSlide.cast) && (
                        <div className="mt-5 hidden space-y-1.5 text-xs md:block md:text-sm">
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
                      <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5 md:mt-8 md:justify-start md:gap-3.5">
                        {activeSlide.movieId && onQuickBookMovie ? (
                          <button
                            type="button"
                            onClick={() => onQuickBookMovie(activeSlide.movieId!)}
                            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[10px] bg-[#FF4D5E] px-5 py-2.5 text-sm font-bold tracking-wide text-white shadow-[0_14px_32px_-6px_rgba(255,77,94,0.58)] transition-colors hover:bg-[#E6394B] active:scale-[0.98] md:min-h-[52px] md:gap-2.5 md:rounded-[12px] md:px-8 md:py-3 md:text-[15px]"
                          >
                            <IconTicket size={17} className="-rotate-12 text-[#FFE066] md:h-[19px] md:w-[19px]" />
                            {activeSlide.cta}
                          </button>
                        ) : (
                          <Link
                            href={activeSlide.href}
                            className="inline-flex min-h-[44px] items-center gap-2 rounded-[10px] bg-[#FF4D5E] px-5 py-2.5 text-sm font-bold tracking-wide text-white shadow-[0_14px_32px_-6px_rgba(255,77,94,0.58)] transition-colors hover:bg-[#E6394B] md:min-h-[52px] md:gap-2.5 md:rounded-[12px] md:px-8 md:py-3 md:text-[15px]"
                          >
                            <IconTicket size={17} className="-rotate-12 text-[#FFE066] md:h-[19px] md:w-[19px]" />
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
                            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[10px] border border-white/20 bg-slate-950/45 px-4 py-2.5 text-sm font-bold tracking-wide text-white transition-colors hover:bg-slate-950/65 md:min-h-[52px] md:gap-2.5 md:rounded-[12px] md:px-6 md:py-3 md:text-[15px]"
                          >
                            <IconPlay size={16} className="text-[#FFD166] md:h-[18px] md:w-[18px]" />
                            <span className="md:hidden">Trailer</span>
                            <span className="hidden md:inline">Xem trailer</span>
                          </button>
                        )}

                        <Link
                          href={activeSlide.href}
                          className={
                            trailerEmbed
                              ? "hidden min-h-[52px] items-center gap-1.5 rounded-[12px] px-3 py-3 text-sm font-bold text-white/82 transition-colors hover:text-white md:inline-flex md:text-[15px]"
                              : "inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] border border-white/20 bg-slate-950/45 px-4 py-2.5 text-sm font-bold tracking-wide text-white transition-colors hover:bg-slate-950/65 md:min-h-[52px] md:gap-2 md:rounded-[12px] md:px-6 md:py-3 md:text-[15px]"
                          }
                        >
                          <span className="md:hidden">Chi tiết</span>
                          <span className="hidden md:inline">Chi tiết phim</span>
                          <IconChevronRight size={15} className="md:h-4 md:w-4" />
                        </Link>
                      </div>
                    </div>

                    {/* Right: Floating Movie Poster with CSS Radial Halo (zero blur-3xl GPU overhead) */}
                    <div className="order-1 flex justify-center md:order-2 md:col-span-5 md:justify-end">
                      <div className="relative">
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute -inset-6 -z-10 rounded-[32px] bg-[radial-gradient(circle,rgba(56,189,248,0.28)_0%,rgba(255,77,94,0.16)_48%,transparent_74%)]"
                        />
                        <Link
                          href={activeSlide.href}
                          className="group relative block w-[168px] overflow-hidden rounded-[16px] bg-black/25 shadow-[0_20px_48px_-14px_rgba(0,0,0,0.68)] transition-transform duration-300 hover:-translate-y-1.5 sm:w-[240px] sm:rounded-[20px] md:w-[290px] md:rounded-[22px] lg:w-[340px] xl:w-[375px]"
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
                className="absolute left-6 top-[45%] z-10 hidden h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-slate-950/55 text-white/85 transition-colors duration-200 hover:bg-slate-950/80 hover:text-white active:scale-95 2xl:flex"
              >
                <IconChevronLeft size={24} />
              </button>
              <button
                type="button"
                onClick={() => setSlideIndex((prev) => (prev + 1) % totalSlides)}
                aria-label="Banner tiếp theo"
                className="absolute right-6 top-[45%] z-10 hidden h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-slate-950/55 text-white/85 transition-colors duration-200 hover:bg-slate-950/80 hover:text-white active:scale-95 2xl:flex"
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
                        className={`group flex cursor-pointer items-center gap-3 rounded-[12px] border p-2.5 text-left transition-colors duration-200 ${
                          active
                            ? "border-white/25 bg-slate-950/65 text-white shadow-[0_12px_28px_-10px_rgba(0,0,0,0.5)]"
                            : "border-white/10 bg-slate-950/40 text-white/75 hover:bg-slate-950/55 hover:text-white"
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

      <TrailerLightboxModal
        open={Boolean(trailerUrlOpen)}
        title={trailerTitle}
        embedUrl={trailerUrlOpen}
        onClose={closeTrailer}
      />
    </section>
  );
}

const HeroCarousel = memo(HeroCarouselInner);
export default HeroCarousel;

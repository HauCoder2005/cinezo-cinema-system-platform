"use client";

import React, { memo, useEffect, useState } from "react";
import Link from "next/link";
import { PageContainer } from "@/components/ui/SectionWindow";
import ResilientImage from "@/components/common/ResilientImage";
import {
  IconChevronLeft,
  IconChevronRight,
  IconClock,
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

  const totalSlides = slides.length;

  useEffect(() => {
    if (totalSlides <= 1 || isPaused) return;
    const timer = window.setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % totalSlides);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [totalSlides, isPaused]);

  const activeSlide = slides[slideIndex % Math.max(totalSlides, 1)];

  return (
    <section
      aria-label="Banner nổi bật"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className="relative w-full overflow-hidden border-b border-transparent bg-[#015198] dark:border-[var(--cz-border)] dark:bg-[#09090B]"
    >
      {isLoading && totalSlides === 0 ? (
        <div className="min-h-[540px] w-full animate-pulse bg-[var(--cz-subtle)] sm:min-h-[620px] lg:min-h-[700px] xl:min-h-[760px]" />
      ) : activeSlide ? (
        <div className="relative flex min-h-[540px] w-full items-center py-14 sm:min-h-[620px] sm:py-16 lg:min-h-[700px] xl:min-h-[760px]">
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
              <div className="absolute inset-0 z-[2] bg-gradient-to-r from-[#013B73]/90 via-[#015198]/45 to-transparent" />

              <PageContainer className="relative z-[3] px-6 sm:px-14 lg:px-16">
                <div className="max-w-2xl border-l-4 border-[#FF8FA3] pl-5 sm:pl-6">
                  <span className="inline-block rounded-[5px] bg-[#FF4D5E] px-3 py-1 text-xs font-bold uppercase tracking-widest text-white shadow-sm">
                    Cinezo Cinema
                  </span>
                  <h1 className="mt-4 font-heading text-3xl font-bold leading-[1.15] text-white drop-shadow sm:text-5xl lg:text-[52px]">
                    {activeSlide.title}
                  </h1>
                  <p className="mt-4 max-w-xl text-sm leading-relaxed text-white/90 sm:text-base lg:text-lg">
                    {activeSlide.subtitle}
                  </p>
                  <div className="mt-7 flex flex-wrap items-center gap-3.5">
                    <Link
                      href={activeSlide.href}
                      className="inline-flex min-h-[48px] items-center gap-2.5 rounded-[6px] bg-[#FF4D5E] px-7 py-3 text-sm font-bold uppercase tracking-wide text-white shadow-lg transition-colors hover:bg-[#E6394B] sm:text-[15px]"
                    >
                      <IconTicket size={19} className="-rotate-12 text-[#FFE082]" />
                      {activeSlide.cta}
                    </Link>
                    <Link
                      href="/cinemas"
                      className="inline-flex min-h-[48px] items-center gap-2 rounded-[6px] border border-white/40 bg-white/15 px-6 py-3 text-sm font-bold uppercase tracking-wide text-white transition-colors hover:bg-white/25 sm:text-[15px]"
                    >
                      Xem lịch chiếu
                    </Link>
                  </div>
                </div>
              </PageContainer>
            </>
          ) : (
            <>
              {/* Bright Beta Blue in Light Mode; True Obsidian Black Cinema Stage in Dark Mode */}
              <div className="pointer-events-none absolute inset-0 z-[1] bg-[radial-gradient(ellipse_75%_80%_at_82%_28%,rgba(61,177,243,0.42),transparent_62%),radial-gradient(ellipse_55%_65%_at_12%_88%,rgba(255,143,163,0.26),transparent_60%),linear-gradient(125deg,#014585_0%,#085FAD_48%,#133A76_100%)] dark:bg-[radial-gradient(ellipse_65%_75%_at_80%_28%,rgba(255,77,94,0.16),transparent_62%),radial-gradient(ellipse_50%_60%_at_14%_86%,rgba(255,181,71,0.10),transparent_60%),linear-gradient(125deg,#070709_0%,#111115_55%,#09090B_100%)]" />

              <PageContainer className="relative z-[3] px-5 sm:px-12 lg:px-14">
                <div className="grid grid-cols-1 items-center gap-8 md:grid-cols-12 lg:gap-10">
                  {/* Left Friendly Copy & CTAs */}
                  <div className="order-2 border-l-4 border-[#FF8FA3] pl-5 sm:pl-6 md:order-1 md:col-span-7">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="rounded-[5px] bg-[#FF4D5E] px-3 py-1 text-xs font-bold uppercase tracking-wider text-white shadow-sm">
                        Phim hot trong tuần
                      </span>
                      {activeSlide.ageRating && (
                        <span className="rounded-[5px] bg-[#F6D04D] px-2.5 py-1 font-mono text-xs font-extrabold text-slate-900">
                          {activeSlide.ageRating}
                        </span>
                      )}
                      {activeSlide.genreLabel && (
                        <span className="rounded-[5px] border border-white/25 bg-white/15 px-3 py-1 text-xs font-bold text-white">
                          {activeSlide.genreLabel}
                        </span>
                      )}
                      {activeSlide.durationMinutes ? (
                        <span className="inline-flex items-center gap-1.5 text-sm font-bold text-white/95 tabular-nums">
                          <IconClock size={15} className="text-[#FFD166]" />
                          {activeSlide.durationMinutes} phút
                        </span>
                      ) : null}
                    </div>

                    <h1 className="mt-4 font-heading text-3xl font-bold leading-[1.16] text-white drop-shadow sm:text-4xl lg:text-5xl xl:text-[52px]">
                      {activeSlide.title}
                    </h1>

                    <p className="mt-4 line-clamp-3 max-w-xl text-sm leading-relaxed text-white/90 sm:text-base lg:text-[17px]">
                      {activeSlide.subtitle}
                    </p>

                    <div className="mt-7 flex flex-wrap items-center gap-3.5">
                      {activeSlide.movieId && onQuickBookMovie ? (
                        <button
                          type="button"
                          onClick={() => onQuickBookMovie(activeSlide.movieId!)}
                          className="inline-flex min-h-[48px] items-center gap-2.5 rounded-[6px] bg-[#FF4D5E] px-7 py-3 text-sm font-bold uppercase tracking-wide text-white shadow-lg transition-all hover:bg-[#E6394B] sm:text-[15px]"
                        >
                          <IconTicket size={19} className="-rotate-12 text-[#FFE082]" />
                          {activeSlide.cta}
                        </button>
                      ) : (
                        <Link
                          href={activeSlide.href}
                          className="inline-flex min-h-[48px] items-center gap-2.5 rounded-[6px] bg-[#FF4D5E] px-7 py-3 text-sm font-bold uppercase tracking-wide text-white shadow-lg transition-all hover:bg-[#E6394B] sm:text-[15px]"
                        >
                          <IconTicket size={19} className="-rotate-12 text-[#FFE082]" />
                          {activeSlide.cta}
                        </Link>
                      )}
                      <Link
                        href={activeSlide.href}
                        className="inline-flex min-h-[48px] items-center gap-2 rounded-[6px] border border-white/40 bg-white/15 px-6 py-3 text-sm font-bold uppercase tracking-wide text-white transition-colors hover:bg-white/25 sm:text-[15px]"
                      >
                        Chi tiết phim
                      </Link>
                    </div>
                  </div>

                  {/* Right Sharp Rounded Poster Frame */}
                  <div className="order-1 flex justify-center md:order-2 md:col-span-5 md:justify-end">
                    <Link
                      href={activeSlide.href}
                      className="relative block w-[220px] overflow-hidden rounded-[14px] border-[3px] border-white/25 bg-slate-900 shadow-[0_22px_50px_rgba(1,28,64,0.48)] transition-transform duration-300 hover:scale-[1.02] sm:w-[260px] lg:w-[310px] xl:w-[340px]"
                    >
                      <ResilientImage
                        key={`poster-${activeSlide.id}`}
                        src={activeSlide.imageUrl}
                        alt={activeSlide.title}
                        loading="eager"
                        fetchPriority="high"
                        className="aspect-[2/3] w-full object-cover object-center"
                      />
                    </Link>
                  </div>
                </div>
              </PageContainer>
            </>
          )}

          {/* Beta-style Minimal Floating Chevron Arrows */}
          {totalSlides > 1 && (
            <>
              <button
                type="button"
                onClick={() => setSlideIndex((prev) => (prev - 1 + totalSlides) % totalSlides)}
                aria-label="Banner trước"
                className="absolute left-3 top-1/2 z-10 hidden -translate-y-1/2 items-center justify-center p-2 text-white/85 drop-shadow-[0_2px_8px_rgba(0,0,0,0.55)] transition-all duration-200 hover:scale-115 hover:text-white active:scale-95 sm:flex lg:left-7"
              >
                <IconChevronLeft size={36} />
              </button>
              <button
                type="button"
                onClick={() => setSlideIndex((prev) => (prev + 1) % totalSlides)}
                aria-label="Banner tiếp theo"
                className="absolute right-3 top-1/2 z-10 hidden -translate-y-1/2 items-center justify-center p-2 text-white/85 drop-shadow-[0_2px_8px_rgba(0,0,0,0.55)] transition-all duration-200 hover:scale-115 hover:text-white active:scale-95 sm:flex lg:right-7"
              >
                <IconChevronRight size={36} />
              </button>
            </>
          )}

          {/* Beta-style Clean Circular Hollow/Filled Pagination Dots */}
          {totalSlides > 1 && (
            <div className="absolute bottom-5 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2.5">
              {slides.map((s, idx) => {
                const active = idx === slideIndex % totalSlides;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSlideIndex(idx)}
                    aria-label={`Chuyển đến slide ${idx + 1}`}
                    aria-current={active ? "true" : undefined}
                    className={`h-3.5 w-3.5 rounded-full border-2 transition-all duration-200 ${
                      active
                        ? "border-white bg-white shadow-[0_1px_6px_rgba(0,0,0,0.35)]"
                        : "border-white/75 bg-transparent hover:border-white hover:bg-white/30"
                    }`}
                  />
                );
              })}
            </div>
          )}
        </div>
      ) : null}
    </section>
  );
}

const HeroCarousel = memo(HeroCarouselInner);
export default HeroCarousel;

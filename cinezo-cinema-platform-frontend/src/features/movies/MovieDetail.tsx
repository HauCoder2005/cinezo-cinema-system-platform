"use client";

import React, { useMemo, useState } from "react";
import type { MovieDetailProps, ReviewItem } from "./movie-detail.types";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  ICinemaMovieShowtimeItem,
  IMoviePublic,
  IMoviePublicGenre,
  MoviePublic,
} from "@/types/data/movie-public";
import { MovieReview } from "@/types/data/movie-review";
import { useAuth } from "@/contexts/AuthContext";
import { notify } from "@/lib/notifications";
import { resolveMediaUrl } from "@/utils/media";
import { getGenreLabel } from "@/constants/movie";
import { formatDateVi, formatTimeVi } from "@/utils/format";
import {
  buildLoginRedirectUrl,
  savePendingAuthRedirect,
} from "@/utils/auth-redirect";
import {
  PageContainer,
  SectionWindow,
  SectionWindowBody,
  SectionWindowHeader,
} from "@/components/ui/SectionWindow";
import {
  IconArrowUpRight,
  IconCalendar,
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
  IconClock,
  IconClose,
  IconFilm,
  IconMapPin,
  IconPlay,
  IconStar,
  IconTicket,
} from "@/components/icons/CinezoIcons";
import ResilientImage from "@/components/common/ResilientImage";
import MovieCard from "@/components/common/MovieCard";

function resolveImageUrl(path?: string | null, fallback = "/poster/poster.jpg"): string {
  return resolveMediaUrl(path, fallback);
}

function getDateKey(iso?: string): string {
  if (!iso) return "";
  return iso.slice(0, 10);
}

function formatShowtimeDateTab(dateKey: string): {
  weekday: string;
  dayMonth: string;
  isToday: boolean;
} {
  const date = new Date(`${dateKey}T00:00:00`);
  if (Number.isNaN(date.getTime())) {
    return { weekday: "", dayMonth: dateKey, isToday: false };
  }

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.round((target.getTime() - today.getTime()) / 86_400_000);

  const weekdayNames = [
    "Chủ nhật",
    "Thứ 2",
    "Thứ 3",
    "Thứ 4",
    "Thứ 5",
    "Thứ 6",
    "Thứ 7",
  ];

  const weekday =
    diffDays === 0
      ? "Hôm nay"
      : diffDays === 1
        ? "Ngày mai"
        : weekdayNames[date.getDay()] ?? "";

  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");

  return {
    weekday,
    dayMonth: `${day}/${month}`,
    isToday: diffDays === 0,
  };
}

function formatEstimatedEndTime(startIso?: string | null, durationMinutes?: number): string | null {
  if (!startIso || !durationMinutes || durationMinutes <= 0) return null;
  const start = new Date(startIso);
  if (Number.isNaN(start.getTime())) return null;
  const end = new Date(start.getTime() + durationMinutes * 60_000);
  return formatTimeVi(end.toISOString());
}

function toEmbedUrl(url?: string | null): string | null {
  if (!url) return null;
  const match = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  if (match) return `https://www.youtube.com/embed/${match[1]}?autoplay=1`;
  return url;
}

export default function MovieDetail({ movieId, initialData }: MovieDetailProps) {
  const params = useParams();
  const router = useRouter();
  const { isAuthenticated, loading: authLoading, verifySession } = useAuth();

  const [selectedDate, setSelectedDate] = useState<string>("");
  const [selectedCinemaId, setSelectedCinemaId] = useState<number | null>(null);
  const [selectedFormat, setSelectedFormat] = useState<string>("ALL");
  const [trailerOpen, setTrailerOpen] = useState(false);

  const movieIdNum = useMemo(() => {
    const raw = params?.id ?? movieId;
    const parsed = Number(Array.isArray(raw) ? raw[0] : raw);
    return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 0;
  }, [params?.id, movieId]);

  const { data: movieRes, isLoading } = useQuery({
    ...MoviePublic.getMovieById(movieIdNum),
    initialData: initialData?.movie ?? undefined,
  });
  const { data: cinemaShowtimesRes } = useQuery({
    ...MoviePublic.getMovieByCinema(movieIdNum),
    initialData: initialData?.showtimes ?? undefined,
  });
  const { data: reviewsRes } = useQuery({
    ...MovieReview.getAllReviewByMovieId(movieIdNum),
    initialData: initialData?.reviews ?? undefined,
  });
  const { data: ratingRes } = useQuery({
    ...MovieReview.getCountRatingByMovieId(movieIdNum),
    initialData: initialData?.rating ?? undefined,
  });

  const movie: (IMoviePublic & { ageRating?: string }) | undefined = movieRes?.data;
  const { data: relatedMoviesRes, isLoading: isLoadingRelated } = useQuery({
    ...MoviePublic.getAllMovieGenres(movie?.genre ?? "", 9),
    enabled: Boolean(movie?.genre?.trim()),
    initialData: initialData?.relatedMovies ?? undefined,
  });

  const relatedMovies: IMoviePublicGenre[] = useMemo(() => {
    const raw = Array.isArray(relatedMoviesRes) ? relatedMoviesRes : [];
    return raw.filter((item) => item.id !== movieIdNum).slice(0, 8);
  }, [relatedMoviesRes, movieIdNum]);
  const cinemaShowtimes: ICinemaMovieShowtimeItem[] = useMemo(
    () => (Array.isArray(cinemaShowtimesRes) ? cinemaShowtimesRes : []),
    [cinemaShowtimesRes],
  );

  const reviews: ReviewItem[] = useMemo(() => {
    const raw = reviewsRes?.data as unknown;
    return Array.isArray(raw) ? (raw.flat() as ReviewItem[]) : [];
  }, [reviewsRes?.data]);

  const avgRating = Number(ratingRes?.data?.avgRating) || 0;
  const ratingCount = Number(ratingRes?.data?.ratingCount) || reviews.length;

  const availableDates = useMemo(() => {
    const set = new Set<string>();
    cinemaShowtimes.forEach((c) => {
      c.showtimes?.forEach((st) => {
        const key = getDateKey(st.startTime);
        if (key) set.add(key);
      });
    });
    return Array.from(set).sort();
  }, [cinemaShowtimes]);

  const activeDate = selectedDate || availableDates[0] || "";

  const cinemasOnDate = useMemo(() => {
    const base = !activeDate
      ? cinemaShowtimes
      : cinemaShowtimes
          .map((c) => ({
            ...c,
            showtimes: (c.showtimes ?? [])
              .filter((st) => getDateKey(st.startTime) === activeDate)
              .sort((a, b) => a.startTime.localeCompare(b.startTime)),
          }))
          .filter((c) => c.showtimes.length > 0);
    return base;
  }, [cinemaShowtimes, activeDate]);

  const availableFormats = useMemo(() => {
    const set = new Set<string>();
    cinemasOnDate.forEach((c) => {
      c.showtimes.forEach((st) => {
        set.add((st.type || "2D").trim().toUpperCase());
      });
    });
    return Array.from(set).sort();
  }, [cinemasOnDate]);

  const effectiveCinemaId = useMemo(() => {
    if (selectedCinemaId === null) return null;
    return cinemasOnDate.some((c) => c.cinemaId === selectedCinemaId)
      ? selectedCinemaId
      : null;
  }, [cinemasOnDate, selectedCinemaId]);

  const effectiveFormat = useMemo(() => {
    if (selectedFormat === "ALL") return "ALL";
    return availableFormats.includes(selectedFormat) ? selectedFormat : "ALL";
  }, [availableFormats, selectedFormat]);

  const filteredCinemas = useMemo(() => {
    return cinemasOnDate
      .filter((c) => effectiveCinemaId === null || c.cinemaId === effectiveCinemaId)
      .map((c) => ({
        ...c,
        showtimes:
          effectiveFormat === "ALL"
            ? c.showtimes
            : c.showtimes.filter(
                (st) => (st.type || "2D").trim().toUpperCase() === effectiveFormat,
              ),
      }))
      .filter((c) => c.showtimes.length > 0);
  }, [cinemasOnDate, effectiveCinemaId, effectiveFormat]);

  const totalShowtimeCount = useMemo(
    () => filteredCinemas.reduce((sum, c) => sum + c.showtimes.length, 0),
    [filteredCinemas],
  );

  const handleSelectShowtime = async (showtimeId: number | string) => {
    const target = `/booking/${showtimeId}`;

    // Verify live JWT/cookie session if auth is loading or currently marked authenticated
    const activeUser =
      authLoading || isAuthenticated ? await verifySession() : null;

    if (!activeUser) {
      savePendingAuthRedirect(target);
      notify.info("Vui lòng đăng nhập để chọn ghế và đặt vé.");
      router.push(buildLoginRedirectUrl(target));
      return;
    }

    router.push(target);
  };

  if (isLoading) {
    return (
      <main className="py-6 sm:py-8">
        <PageContainer className="space-y-6">
          <div className="overflow-hidden rounded-[var(--cz-radius-window)] border border-[var(--cz-border)] bg-[var(--cz-window)]">
            <div className="h-[220px] animate-pulse bg-[var(--cz-subtle)] sm:h-[290px] lg:h-[340px]" />
            <div className="flex flex-col gap-4 px-5 pb-6 sm:flex-row sm:items-end sm:px-7">
              <div className="-mt-20 h-[198px] w-[132px] shrink-0 animate-pulse rounded-[12px] border-4 border-[var(--cz-window)] bg-[var(--cz-elevated)] sm:-mt-24 sm:h-[237px] sm:w-[158px]" />
              <div className="flex-1 space-y-3 pt-2">
                <div className="h-5 w-48 animate-pulse rounded bg-[var(--cz-subtle)]" />
                <div className="h-8 w-2/3 animate-pulse rounded bg-[var(--cz-subtle)]" />
                <div className="h-4 w-1/2 animate-pulse rounded bg-[var(--cz-subtle)]" />
              </div>
            </div>
          </div>
          <div className="h-[200px] animate-pulse rounded-[var(--cz-radius-window)] bg-[var(--cz-window)]" />
          <div className="h-[240px] animate-pulse rounded-[var(--cz-radius-window)] bg-[var(--cz-window)]" />
        </PageContainer>
      </main>
    );
  }

  if (!movie) {
    return (
      <main className="py-12">
        <PageContainer>
          <SectionWindow>
            <SectionWindowBody className="py-14 text-center">
              <h1 className="text-lg font-bold text-[var(--cz-text)]">Không tìm thấy phim</h1>
              <p className="mt-1 text-sm text-[var(--cz-text-muted)]">
                Phim bạn tìm không tồn tại hoặc đã ngừng chiếu.
              </p>
              <Link
                href="/movies"
                className="mt-5 inline-flex items-center gap-1.5 rounded-[var(--cz-radius-control)] bg-[var(--cz-accent)] px-4 py-2 text-sm font-semibold text-white"
              >
                <IconChevronLeft size={16} />
                Quay lại danh sách phim
              </Link>
            </SectionWindowBody>
          </SectionWindow>
        </PageContainer>
      </main>
    );
  }

  const ageRating = movie.ageRating || movie.agerating;
  const genreLabel = getGenreLabel(movie.genre) ?? "Đang cập nhật";
  const trailerEmbed = toEmbedUrl(movie.trailerUrl);
  const hasBanner = Boolean(movie.bannerUrl?.trim());
  const posterFallbackUrl = resolveImageUrl(movie.posterUrl);

  return (
    <main className="py-6 sm:py-8">
      <PageContainer className="space-y-6">
        {/* Back Breadcrumb */}
        <div>
          <Link
            href="/movies"
            className="inline-flex items-center gap-1 text-sm font-medium text-[var(--cz-text-muted)] transition-colors hover:text-[var(--cz-text)]"
          >
            <IconChevronLeft size={16} />
            Danh sách phim
          </Link>
        </div>

        {/* 1. Movie Profile Hero Window (Cover Banner + Overlapping Poster Avatar) */}
        <SectionWindow>
          {/* Cover Banner */}
          <div className="relative h-[200px] w-full overflow-hidden bg-[var(--cz-subtle)] sm:h-[270px] lg:h-[330px]">
            {hasBanner ? (
              <ResilientImage
                key={`banner-${movie.id}-${movie.bannerUrl}`}
                src={movie.bannerUrl}
                fallback={posterFallbackUrl}
                alt={`Banner ${movie.title}`}
                loading="eager"
                fetchPriority="high"
                className="h-full w-full object-cover object-center"
              />
            ) : (
              <ResilientImage
                key={`banner-fallback-${movie.id}-${movie.posterUrl}`}
                src={movie.posterUrl}
                alt=""
                ariaHidden
                loading="eager"
                fetchPriority="high"
                className="h-full w-full scale-110 object-cover object-center opacity-70 blur-md"
              />
            )}

            {/* Cinematic Scrim for Clean Contrast */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-black/10"
            />
          </div>

          {/* Profile Identity Bar (Facebook-style overlapping poster + title & actions) */}
          <div className="relative px-5 pb-6 sm:px-7 sm:pb-7">
            <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
              {/* Left: Overlapping Poster Avatar + Core Movie Info */}
              <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:items-end sm:gap-6 sm:text-left">
                {/* Overlapping Poster Avatar */}
                <div className="relative z-10 -mt-20 w-[132px] shrink-0 overflow-hidden rounded-[12px] border-4 border-[var(--cz-window)] bg-[var(--cz-subtle)] shadow-xl ring-1 ring-[var(--cz-border)] sm:-mt-24 sm:w-[158px] lg:-mt-28 lg:w-[178px]">
                  <ResilientImage
                    key={`poster-${movie.id}-${movie.posterUrl}`}
                    src={movie.posterUrl}
                    alt={movie.title}
                    loading="eager"
                    fetchPriority="high"
                    className="aspect-[2/3] w-full object-cover"
                  />
                </div>

                {/* Title, Badges & Key Facts */}
                <div className="min-w-0 flex-1 pt-1 sm:pb-1 sm:pt-3">
                  <div className="flex flex-wrap items-center justify-center gap-2 text-xs sm:justify-start">
                    <span className="rounded-[var(--cz-radius-chip)] bg-[var(--cz-accent-soft)] px-2.5 py-1 font-semibold text-[var(--cz-accent)]">
                      {String(movie.status).toUpperCase() === "COMING_SOON" ? "Sắp chiếu" : "Đang chiếu"}
                    </span>
                    {ageRating && (
                      <span className="rounded-[var(--cz-radius-chip)] border border-[var(--cz-border-strong)] bg-[var(--cz-elevated)] px-2 py-0.5 font-mono font-semibold text-[var(--cz-text)]">
                        {ageRating}
                      </span>
                    )}
                    {movie.format && (
                      <span className="rounded-[var(--cz-radius-chip)] border border-[var(--cz-border)] bg-[var(--cz-elevated)] px-2 py-0.5 font-medium text-[var(--cz-text-muted)]">
                        {movie.format}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 rounded-[var(--cz-radius-chip)] bg-[var(--cz-gold-soft)] px-2 py-0.5 font-semibold text-[var(--cz-gold)] tabular-nums">
                      <IconStar size={13} filled />
                      {avgRating > 0 ? avgRating.toFixed(1) : "Chưa có"} ({ratingCount})
                    </span>
                  </div>

                  <h1 className="mt-2.5 text-2xl font-bold leading-tight text-[var(--cz-text)] sm:text-3xl">
                    {movie.title}
                  </h1>

                  <div className="mt-2.5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm text-[var(--cz-text-muted)] sm:justify-start">
                    <span className="inline-flex items-center gap-1.5">
                      <IconFilm size={15} />
                      {genreLabel}
                    </span>
                    {movie.durationMinutes > 0 && (
                      <span className="inline-flex items-center gap-1.5 tabular-nums">
                        <IconClock size={15} />
                        {movie.durationMinutes} phút
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1.5 tabular-nums">
                      <IconCalendar size={15} />
                      Khởi chiếu: {formatDateVi(movie.releaseDate, "Đang cập nhật")}
                    </span>
                  </div>
                </div>
              </div>

              {/* Right: Primary Actions */}
              <div className="flex flex-wrap items-center justify-center gap-2.5 sm:justify-start md:shrink-0 md:pb-1">
                <a
                  href="#showtimes"
                  className="inline-flex items-center gap-2 rounded-[var(--cz-radius-control)] bg-[var(--cz-accent)] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--cz-accent-hover)]"
                >
                  <IconTicket size={16} />
                  Chọn suất chiếu
                </a>
                {trailerEmbed && (
                  <button
                    type="button"
                    onClick={() => setTrailerOpen(true)}
                    className="inline-flex items-center gap-2 rounded-[var(--cz-radius-control)] border border-[var(--cz-border-strong)] bg-[var(--cz-elevated)] px-4 py-2.5 text-sm font-medium text-[var(--cz-text)] transition-colors hover:border-[var(--cz-brand-blue)]"
                  >
                    <IconPlay size={14} />
                    Xem trailer
                  </button>
                )}
              </div>
            </div>
          </div>
        </SectionWindow>

        {/* 2. Movie Description & Credits Window (Dedicated Card Underneath) */}
        <SectionWindow>
          <SectionWindowHeader
            title="Mô tả phim"
            subtitle="Tóm tắt nội dung, đạo diễn và dàn diễn viên tham gia"
            icon={<IconFilm size={24} />}
          />
          <SectionWindowBody className="space-y-5">
            <div className="space-y-2.5">
              {movie.shortDescription &&
                movie.description &&
                movie.shortDescription.trim() !== movie.description.trim() && (
                  <p className="text-sm font-semibold leading-relaxed text-[var(--cz-text)] sm:text-[15px]">
                    {movie.shortDescription}
                  </p>
                )}
              <p className="max-w-[85ch] whitespace-pre-line text-sm leading-relaxed text-[var(--cz-text-muted)] sm:text-[15px]">
                {movie.description || movie.shortDescription || "Nội dung phim đang được cập nhật."}
              </p>
            </div>

            {/* Credits Grid */}
            <div className="grid grid-cols-1 gap-4 rounded-[var(--cz-radius-control)] border border-[var(--cz-border)] bg-[var(--cz-elevated)] p-4 text-xs sm:grid-cols-12">
              <div className={movie.language ? "sm:col-span-4 lg:col-span-3" : "sm:col-span-4"}>
                <span className="font-medium text-[var(--cz-text-subtle)]">Đạo diễn</span>
                <p className="mt-1 text-sm font-semibold text-[var(--cz-text)]">
                  {movie.director || "Đang cập nhật"}
                </p>
              </div>
              <div className={movie.language ? "sm:col-span-8 lg:col-span-6" : "sm:col-span-8"}>
                <span className="font-medium text-[var(--cz-text-subtle)]">Diễn viên</span>
                <p className="mt-1 text-sm font-medium leading-relaxed text-[var(--cz-text)]">
                  {movie.cast || "Đang cập nhật"}
                </p>
              </div>
              {movie.language && (
                <div className="sm:col-span-12 lg:col-span-3">
                  <span className="font-medium text-[var(--cz-text-subtle)]">Ngôn ngữ</span>
                  <p className="mt-1 text-sm font-semibold text-[var(--cz-text)]">
                    {movie.language}
                  </p>
                </div>
              )}
            </div>
          </SectionWindowBody>
        </SectionWindow>

        {/* 3. Showtimes Window */}
        <SectionWindow id="showtimes">
          <SectionWindowHeader
            title="Lịch chiếu theo rạp"
            subtitle="Chọn ngày, cụm rạp và khung giờ phù hợp để đặt ghế nhanh"
            icon={<IconCalendar size={26} />}
            actions={
              filteredCinemas.length > 0 ? (
                <div className="flex items-center gap-2 text-xs font-medium text-[var(--cz-text-muted)] tabular-nums">
                  <span>{filteredCinemas.length} cụm rạp</span>
                  <span aria-hidden="true" className="text-[var(--cz-border-strong)]">
                    •
                  </span>
                  <span>{totalShowtimeCount} suất chiếu</span>
                </div>
              ) : undefined
            }
          />
          <SectionWindowBody className="space-y-4">
            {/* Step 1: Date Picker Ribbon */}
            {availableDates.length > 0 && (
              <div className="flex gap-2.5 overflow-x-auto pb-1">
                {availableDates.map((d) => {
                  const active = d === activeDate;
                  const tab = formatShowtimeDateTab(d);
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setSelectedDate(d)}
                      aria-pressed={active}
                      className={`group flex min-w-[96px] shrink-0 flex-col items-center rounded-[10px] border px-4 py-2.5 text-center transition-all ${
                        active
                          ? "border-[var(--cz-accent)] bg-[var(--cz-accent)] text-white shadow-sm"
                          : "border-[var(--cz-border)] bg-[var(--cz-elevated)] text-[var(--cz-text)] hover:border-[var(--cz-accent)]/60 hover:bg-[var(--cz-subtle)]"
                      }`}
                    >
                      <span
                        className={`text-[11px] font-semibold ${
                          active ? "text-white/90" : "text-[var(--cz-text-muted)]"
                        }`}
                      >
                        {tab.weekday}
                      </span>
                      <span className="mt-0.5 font-mono text-base font-extrabold leading-tight tabular-nums">
                        {tab.dayMonth}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Step 2 & 3: Fixed Showtime Section — stays intact across date switches, only cinema area updates */}
            <div className="overflow-hidden rounded-[10px] border border-[var(--cz-border)] bg-[var(--cz-elevated)]/45">
              {/* Persistent Area & Format Toolbar */}
              {availableDates.length > 0 && (
                <div className="flex flex-col gap-3 border-b border-[var(--cz-border)] bg-[var(--cz-elevated)]/85 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <label
                      htmlFor="showtime-cinema-select"
                      className="inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold text-[var(--cz-text-muted)]"
                    >
                      <IconMapPin size={15} />
                      Khu vực:
                    </label>
                    <div className="relative min-w-[210px] flex-1 sm:flex-initial">
                      <select
                        id="showtime-cinema-select"
                        value={effectiveCinemaId === null ? "" : String(effectiveCinemaId)}
                        onChange={(e) => {
                          const val = e.target.value;
                          setSelectedCinemaId(val ? Number(val) : null);
                        }}
                        aria-label="Chọn khu vực / cụm rạp"
                        className="h-9 w-full appearance-none rounded-[var(--cz-radius-control)] border border-[var(--cz-border-strong)] bg-[var(--cz-window)] pl-3 pr-9 text-xs font-semibold text-[var(--cz-text)] transition-colors hover:border-[var(--cz-brand-blue)] focus:border-[var(--cz-brand-blue)] focus:outline-none sm:min-w-[240px]"
                      >
                        <option value="">
                          Tất cả ({cinemasOnDate.length})
                        </option>
                        {cinemasOnDate.map((cinema) => (
                          <option key={cinema.cinemaId} value={String(cinema.cinemaId)}>
                            {cinema.cinemaName} ({cinema.showtimes.length} suất)
                          </option>
                        ))}
                      </select>
                      <IconChevronDown
                        size={15}
                        className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--cz-text-muted)]"
                      />
                    </div>
                  </div>

                  {availableFormats.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSelectedFormat("ALL")}
                        className={`rounded-[6px] border px-2.5 py-1 text-xs font-semibold transition-colors ${
                          effectiveFormat === "ALL"
                            ? "border-[var(--cz-text)] bg-[var(--cz-text)] text-[var(--cz-window)]"
                            : "border-[var(--cz-border)] bg-[var(--cz-window)] text-[var(--cz-text-muted)] hover:text-[var(--cz-text)]"
                        }`}
                      >
                        Mọi định dạng
                      </button>
                      {availableFormats.map((fmt) => {
                        const isSelected = effectiveFormat === fmt;
                        return (
                          <button
                            key={fmt}
                            type="button"
                            onClick={() => setSelectedFormat(fmt)}
                            className={`rounded-[6px] border px-2.5 py-1 font-mono text-xs font-bold transition-colors ${
                              isSelected
                                ? "border-[var(--cz-text)] bg-[var(--cz-text)] text-[var(--cz-window)]"
                                : "border-[var(--cz-border)] bg-[var(--cz-window)] text-[var(--cz-text-muted)] hover:text-[var(--cz-text)]"
                            }`}
                          >
                            {fmt}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Area Content Container (consistent min-height so layout doesn't jump) */}
              <div className="min-h-[176px]">
                {filteredCinemas.length === 0 ? (
                  <div className="flex min-h-[176px] flex-col items-center justify-center px-4 py-10 text-center">
                    <IconCalendar size={32} className="opacity-80" />
                    <p className="mt-3 text-sm font-semibold text-[var(--cz-text)]">
                      Chưa có suất chiếu phù hợp trong ngày này.
                    </p>
                    <p className="mt-1 text-xs text-[var(--cz-text-muted)]">
                      Hãy chọn ngày khác hoặc đặt lại bộ lọc để xem toàn bộ cụm rạp Cinezo.
                    </p>
                    {(effectiveCinemaId !== null || effectiveFormat !== "ALL") && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCinemaId(null);
                          setSelectedFormat("ALL");
                        }}
                        className="mt-4 inline-flex items-center gap-1.5 rounded-[var(--cz-radius-control)] border border-[var(--cz-border-strong)] bg-[var(--cz-window)] px-3.5 py-1.5 text-xs font-semibold text-[var(--cz-text)] transition-colors hover:border-[var(--cz-accent)] hover:text-[var(--cz-accent)]"
                      >
                        Đặt lại bộ lọc
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="divide-y divide-[var(--cz-border)]">
                    {filteredCinemas.map((cinema) => {
                      const groupedByFormat = cinema.showtimes.reduce<
                        Record<string, typeof cinema.showtimes>
                      >((acc, st) => {
                        const fmt = (st.type || "2D").trim().toUpperCase();
                        if (!acc[fmt]) acc[fmt] = [];
                        acc[fmt].push(st);
                        return acc;
                      }, {});

                      const mapsQuery = encodeURIComponent(
                        `${cinema.cinemaName} ${cinema.address || ""}`.trim(),
                      );

                      return (
                        <div key={cinema.cinemaId} className="p-4 sm:p-5">
                          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:gap-6">
                            {/* Left: Cinema Identity */}
                            <div className="lg:w-[290px] lg:shrink-0 lg:border-r lg:border-[var(--cz-border)] lg:pr-6">
                              <div className="flex items-start gap-2.5">
                                <IconMapPin size={20} className="mt-0.5 shrink-0" />
                                <div className="min-w-0">
                                  <h3 className="text-[15px] font-bold leading-snug text-[var(--cz-text)]">
                                    {cinema.cinemaName}
                                  </h3>
                                  {cinema.address && (
                                    <p className="mt-1 text-xs leading-relaxed text-[var(--cz-text-muted)]">
                                      {cinema.address}
                                    </p>
                                  )}
                                  <div className="mt-2.5 flex flex-wrap items-center gap-3 text-[11px]">
                                    <span className="font-semibold text-[var(--cz-text-subtle)] tabular-nums">
                                      {cinema.showtimes.length} suất chiếu
                                    </span>
                                    {cinema.address && (
                                      <a
                                        href={`https://www.google.com/maps/search/?api=1&query=${mapsQuery}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 font-semibold text-[var(--cz-brand-blue)] transition-colors hover:underline"
                                      >
                                        Chỉ đường
                                        <IconArrowUpRight size={12} />
                                      </a>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </div>

                            {/* Right: Grouped Showtime Slots */}
                            <div className="flex-1 space-y-4">
                              {Object.entries(groupedByFormat).map(([format, slots]) => (
                                <div key={format}>
                                  <div className="mb-2.5 flex items-center gap-2">
                                    <span className="rounded-[5px] bg-[var(--cz-subtle)] px-2 py-0.5 font-mono text-[11px] font-bold tracking-wide text-[var(--cz-text)]">
                                      {format}
                                    </span>
                                    {movie.language && (
                                      <span className="text-[11px] text-[var(--cz-text-subtle)]">
                                        {movie.language}
                                      </span>
                                    )}
                                  </div>

                                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
                                    {slots.map((st) => {
                                      const endTime = formatEstimatedEndTime(
                                        st.startTime,
                                        movie.durationMinutes,
                                      );
                                      return (
                                        <button
                                          key={st.id}
                                          type="button"
                                          onClick={() => handleSelectShowtime(st.id)}
                                          className="group flex flex-col justify-between rounded-[8px] border border-[var(--cz-border-strong)] bg-[var(--cz-window)] px-3.5 py-2.5 text-left transition-all hover:-translate-y-0.5 hover:border-[var(--cz-accent)] hover:bg-[var(--cz-accent)] hover:shadow-md active:translate-y-0"
                                        >
                                          <div className="flex items-baseline justify-between gap-1.5">
                                            <span className="font-mono text-base font-extrabold leading-none tracking-tight text-[var(--cz-text)] tabular-nums group-hover:text-white">
                                              {formatTimeVi(st.startTime)}
                                            </span>
                                            {endTime && (
                                              <span className="font-mono text-[11px] font-medium text-[var(--cz-text-subtle)] tabular-nums group-hover:text-white/80">
                                                ~{endTime}
                                              </span>
                                            )}
                                          </div>

                                          <div className="mt-2 flex items-center justify-between gap-1 border-t border-[var(--cz-border)] pt-1.5 group-hover:border-white/20">
                                            <span className="truncate text-[11px] font-medium text-[var(--cz-text-muted)] group-hover:text-white/90">
                                              {st.roomName || "Phòng tiêu chuẩn"}
                                            </span>
                                            <IconChevronRight
                                              size={13}
                                              className="shrink-0 text-[var(--cz-text-subtle)] transition-transform group-hover:translate-x-0.5 group-hover:text-white"
                                            />
                                          </div>
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </SectionWindowBody>
        </SectionWindow>

        {/* 4. Audience Reviews Window */}
        <SectionWindow>
          <SectionWindowHeader
            title="Đánh giá từ khán giả"
            subtitle={
              ratingCount > 0
                ? `Điểm trung bình ${avgRating.toFixed(1)}/5 từ ${ratingCount} lượt đánh giá`
                : "Chưa có đánh giá nào cho bộ phim này"
            }
            icon={<IconStar size={26} filled />}
          />
          <SectionWindowBody>
            {reviews.length === 0 ? (
              <p className="py-6 text-center text-sm text-[var(--cz-text-muted)]">
                Hãy là người đầu tiên chia sẻ cảm nhận sau khi xem phim tại rạp Cinezo.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {reviews.map((rev, idx) => {
                  const author = rev.full_name || rev.userName || rev.user?.fullName || "Khán giả";
                  return (
                    <div
                      key={rev.id ?? idx}
                      className="rounded-[var(--cz-radius-control)] border border-[var(--cz-border)] bg-[var(--cz-elevated)] p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[var(--cz-text)]">{author}</span>
                        <span className="inline-flex items-center gap-1 rounded-[var(--cz-radius-chip)] bg-[var(--cz-gold-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--cz-gold)] tabular-nums">
                          <IconStar size={12} filled />
                          {rev.rating ?? 5}/5
                        </span>
                      </div>
                      {rev.comment && (
                        <p className="mt-2 text-sm leading-relaxed text-[var(--cz-text-muted)]">
                          {rev.comment}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </SectionWindowBody>
        </SectionWindow>

        {/* 5. Related Movies by Same Genre Window */}
        <SectionWindow>
          <SectionWindowHeader
            title="Phim cùng thể loại"
            subtitle={
              genreLabel !== "Đang cập nhật"
                ? `Gợi ý thêm các bộ phim thuộc thể loại ${genreLabel}`
                : "Khám phá thêm các bộ phim đang chiếu và sắp chiếu tại Cinezo"
            }
            icon={<IconFilm size={24} />}
            actions={
              <Link
                href={
                  movie.genre?.trim()
                    ? `/movies?genre=${encodeURIComponent(movie.genre.trim())}`
                    : "/movies"
                }
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--cz-brand-blue)] transition-colors hover:underline"
              >
                Xem tất cả
                <IconChevronRight size={14} />
              </Link>
            }
          />
          <SectionWindowBody>
            {isLoadingRelated && relatedMovies.length === 0 ? (
              <div className="grid grid-cols-2 gap-4 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
                {[1, 2, 3, 4].map((idx) => (
                  <div key={idx} className="space-y-3">
                    <div className="aspect-[2/3] w-full animate-pulse rounded-[14px] bg-[var(--cz-subtle)]" />
                    <div className="h-4 w-3/4 animate-pulse rounded bg-[var(--cz-subtle)]" />
                    <div className="h-3 w-1/2 animate-pulse rounded bg-[var(--cz-subtle)]" />
                  </div>
                ))}
              </div>
            ) : relatedMovies.length === 0 ? (
              <div className="py-6 text-center">
                <p className="text-sm text-[var(--cz-text-muted)]">
                  Hiện chưa có thêm phim nào khác cùng thể loại này.
                </p>
                <Link
                  href="/movies"
                  className="mt-3 inline-flex items-center gap-1.5 rounded-[var(--cz-radius-control)] border border-[var(--cz-border-strong)] bg-[var(--cz-elevated)] px-4 py-2 text-xs font-semibold text-[var(--cz-text)] transition-colors hover:border-[var(--cz-brand-blue)] hover:text-[var(--cz-brand-blue)]"
                >
                  Khám phá tất cả phim
                  <IconChevronRight size={14} />
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-4 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
                {relatedMovies.map((item) => (
                  <MovieCard
                    key={item.id}
                    id={item.id}
                    title={item.title}
                    posterUrl={item.posterUrl}
                    genre={item.genre}
                    durationMinutes={item.durationMinutes}
                    status={item.status}
                    ageRating={item.agerating}
                  />
                ))}
              </div>
            )}
          </SectionWindowBody>
        </SectionWindow>
      </PageContainer>

      {/* Trailer Modal */}
      {trailerOpen && trailerEmbed && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Trailer ${movie.title}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setTrailerOpen(false)}
        >
          <div
            className="w-full max-w-4xl overflow-hidden rounded-[var(--cz-radius-window)] border border-[var(--cz-border)] bg-[var(--cz-window)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[var(--cz-border)] px-5 py-3.5">
              <h2 className="truncate text-sm font-semibold text-[var(--cz-text)]">
                Trailer — {movie.title}
              </h2>
              <button
                type="button"
                onClick={() => setTrailerOpen(false)}
                aria-label="Đóng trailer"
                className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--cz-radius-control)] text-[var(--cz-text-muted)] hover:bg-[var(--cz-elevated)] hover:text-[var(--cz-text)]"
              >
                <IconClose size={16} />
              </button>
            </div>
            <div className="aspect-video w-full bg-black">
              <iframe
                src={trailerEmbed}
                title={`Trailer ${movie.title}`}
                className="h-full w-full"
                allow="autoplay; fullscreen"
                allowFullScreen
              />
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

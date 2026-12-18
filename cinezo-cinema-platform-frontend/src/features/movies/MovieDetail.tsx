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
import { getAgeRatingBadgeClass, getGenreLabel } from "@/constants/movie";
import { formatDateVi, formatTimeVi } from "@/utils/format";
import {
  buildLoginRedirectUrl,
  savePendingAuthRedirect,
} from "@/utils/auth-redirect";
import { PageContainer } from "@/components/ui/SectionWindow";
import {
  IconArrowUpRight,
  IconCalendar,
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
  IconClock,
  IconClose,
  IconFilm,
  IconFlame,
  IconMapPin,
  IconPlay,
  IconShowtimeLive,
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
  if (!url?.trim()) return null;
  const match = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  if (match) return `https://www.youtube.com/embed/${match[1]}?autoplay=1`;
  return url;
}

/**
 * Deduplicates shortDescription when it is simply a truncated prefix of description.
 */
function resolveSynopsis(shortDesc?: string | null, fullDesc?: string | null): {
  lead: string | null;
  body: string;
} {
  const s = (shortDesc ?? "").trim();
  const f = (fullDesc ?? "").trim();

  if (!s && !f) {
    return { lead: null, body: "Nội dung phim đang được cập nhật." };
  }
  if (!f) return { lead: null, body: s };
  if (!s) return { lead: null, body: f };

  const cleanPrefix = s.replace(/\.{2,}$/, "").trim().slice(0, 48).toLowerCase();
  if (cleanPrefix.length >= 16 && f.toLowerCase().startsWith(cleanPrefix)) {
    return { lead: null, body: f };
  }
  if (s.toLowerCase() === f.toLowerCase()) {
    return { lead: null, body: f };
  }
  return { lead: s, body: f };
}

function parseCastList(rawCast?: string | null): string[] {
  if (!rawCast?.trim()) return [];
  return rawCast
    .split(/[,•|;]+/)
    .map((name) => name.trim())
    .filter(Boolean);
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}

export default function MovieDetail({ movieId, initialData }: MovieDetailProps) {
  const params = useParams();
  const router = useRouter();
  const { isAuthenticated, loading: authLoading, verifySession } = useAuth();

  const [selectedDate, setSelectedDate] = useState<string>("");
  const [selectedCinemaId, setSelectedCinemaId] = useState<number | null>(null);
  const [selectedFormat, setSelectedFormat] = useState<string>("ALL");
  const [trailerOpen, setTrailerOpen] = useState(false);
  const [synopsisExpanded, setSynopsisExpanded] = useState(false);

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
      <main className="min-h-screen bg-[var(--cz-canvas)]">
        <div className="h-[460px] w-full animate-pulse bg-[var(--cz-subtle)]" />
        <PageContainer className="py-10">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-8">
              <div className="h-10 w-64 animate-pulse rounded-[8px] bg-[var(--cz-subtle)]" />
              <div className="h-56 animate-pulse rounded-[14px] bg-[var(--cz-subtle)]" />
            </div>
            <div className="lg:col-span-4">
              <div className="h-72 animate-pulse rounded-[14px] bg-[var(--cz-subtle)]" />
            </div>
          </div>
        </PageContainer>
      </main>
    );
  }

  if (!movie) {
    return (
      <main className="py-16">
        <PageContainer>
          <div className="rounded-[14px] border border-[var(--cz-border)] bg-[var(--cz-window)] py-16 text-center shadow-[var(--cz-shadow-window)]">
            <h1 className="font-heading text-2xl font-bold text-[var(--cz-text)]">
              Không tìm thấy phim
            </h1>
            <p className="mt-2 text-sm text-[var(--cz-text-muted)]">
              Phim bạn tìm không tồn tại hoặc đã ngừng chiếu.
            </p>
            <Link
              href="/movies"
              className="mt-6 inline-flex items-center gap-2 rounded-[10px] bg-[var(--cz-accent)] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[var(--cz-accent-hover)]"
            >
              <IconChevronLeft size={16} />
              Quay lại danh sách phim
            </Link>
          </div>
        </PageContainer>
      </main>
    );
  }

  const ageRating = movie.ageRating || movie.agerating;
  const genreLabel = getGenreLabel(movie.genre) ?? "Đang cập nhật";
  const trailerEmbed = toEmbedUrl(movie.trailerUrl);
  const hasBanner = Boolean(movie.bannerUrl?.trim());
  const hasPoster = Boolean(movie.posterUrl?.trim());
  const posterFallbackUrl = resolveImageUrl(movie.posterUrl);
  const synopsis = resolveSynopsis(movie.shortDescription, movie.description);
  const isLongSynopsis = synopsis.body.length > 260;
  const castList = parseCastList(movie.cast);
  const isComingSoon = String(movie.status).toUpperCase() === "COMING_SOON";
  const formattedRelease = formatDateVi(movie.releaseDate, "Đang cập nhật");

  return (
    <main className="min-h-screen bg-[var(--cz-canvas)] pb-16">
      {/* ===================================================================
       * 1. FULL-BLEED CINEMATIC PREMIERE HERO (NO FACEBOOK BOX, NO HARD LINES)
       * ================================================================= */}
      <section className="relative flex min-h-[540px] w-full flex-col overflow-hidden bg-[#062244] text-white sm:min-h-[600px] lg:min-h-[660px] xl:min-h-[700px] dark:bg-[#09090B]">
        {/* Ambient Cinema Backdrop */}
        {hasBanner ? (
          <ResilientImage
            key={`banner-${movie.id}-${movie.bannerUrl}`}
            src={movie.bannerUrl}
            fallback={posterFallbackUrl}
            alt=""
            ariaHidden
            loading="eager"
            fetchPriority="high"
            className="pointer-events-none absolute inset-0 z-[1] h-full w-full scale-105 object-cover object-center opacity-60 dark:opacity-45"
          />
        ) : hasPoster ? (
          <ResilientImage
            key={`banner-ambient-${movie.id}-${movie.posterUrl}`}
            src={movie.posterUrl}
            alt=""
            ariaHidden
            loading="eager"
            fetchPriority="high"
            className="pointer-events-none absolute inset-0 z-[1] h-full w-full scale-125 object-cover object-center opacity-55 blur-2xl saturate-140 dark:opacity-42"
          />
        ) : null}

        {/* Smooth Multi-Directional Cinema Vignette */}
        <div className="pointer-events-none absolute inset-0 z-[2] bg-[radial-gradient(ellipse_75%_85%_at_25%_45%,rgba(56,189,248,0.16),transparent_60%),linear-gradient(100deg,rgba(4,26,56,0.88)_0%,rgba(6,38,78,0.82)_50%,rgba(4,24,52,0.92)_100%)] dark:bg-[radial-gradient(ellipse_70%_80%_at_25%_45%,rgba(255,77,94,0.12),transparent_60%),linear-gradient(100deg,rgba(9,9,11,0.90)_0%,rgba(9,9,11,0.84)_50%,rgba(9,9,11,0.94)_100%)]" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[2] h-28 bg-gradient-to-t from-[#041A38]/90 to-transparent dark:from-[#09090B] dark:to-transparent" />

        <PageContainer className="relative z-[3] flex flex-1 flex-col pt-7 pb-12 sm:pt-9 sm:pb-14 lg:pt-10 lg:pb-16">
          {/* Clean Breadcrumb */}
          <div className="mb-6 lg:mb-8">
            <Link
              href="/movies"
              className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-bold text-white/90 backdrop-blur-sm transition-colors hover:bg-white/18 hover:text-white"
            >
              <IconChevronLeft size={14} />
              Danh sách phim
            </Link>
          </div>

          <div className="my-auto grid grid-cols-1 items-center gap-8 py-2 md:grid-cols-12 lg:gap-12 lg:py-4">
            {/* Left: Floating Luminous Poster */}
            <div className="flex justify-center md:col-span-4 md:justify-start lg:col-span-4 xl:col-span-3">
              <div className="relative w-[225px] sm:w-[260px] md:w-full max-w-[310px] lg:max-w-[325px]">
                {hasPoster && (
                  <ResilientImage
                    key={`halo-${movie.id}-${movie.posterUrl}`}
                    src={movie.posterUrl}
                    alt=""
                    ariaHidden
                    loading="eager"
                    className="pointer-events-none absolute inset-0 -z-10 h-full w-full scale-105 rounded-[24px] object-cover opacity-50 blur-3xl saturate-150"
                  />
                )}
                <div className="group relative overflow-hidden rounded-[20px] bg-black/30 shadow-[0_32px_80px_-14px_rgba(0,0,0,0.72)]">
                  <ResilientImage
                    key={`poster-${movie.id}-${movie.posterUrl}`}
                    src={movie.posterUrl}
                    alt={movie.title}
                    loading="eager"
                    fetchPriority="high"
                    className="aspect-[2/3] w-full object-cover"
                  />
                  {trailerEmbed && (
                    <button
                      type="button"
                      onClick={() => setTrailerOpen(true)}
                      aria-label={`Xem trailer ${movie.title}`}
                      className="absolute inset-0 flex cursor-pointer items-center justify-center bg-black/25 opacity-0 transition-opacity duration-200 group-hover:opacity-100"
                    >
                      <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-[#FF4D5E] text-[#FFE066] shadow-[0_12px_30px_rgba(255,77,94,0.6)] transition-transform duration-200 group-hover:scale-110">
                        <IconPlay size={26} />
                      </span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Right: Editorial Movie Identity, Synopsis & High-Contrast CTAs */}
            <div className="text-center md:col-span-8 md:text-left lg:col-span-8 xl:col-span-9">
              {/* Top Badges */}
              <div className="flex flex-wrap items-center justify-center gap-2.5 md:justify-start">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-bold tracking-wide shadow-sm ${
                    isComingSoon
                      ? "bg-[#F6D04D] text-slate-950"
                      : "bg-[#FF4D5E] text-white"
                  }`}
                >
                  {!isComingSoon && <IconFlame size={13} className="text-[#FFE066]" />}
                  {isComingSoon ? "Sắp chiếu" : "Đang chiếu"}
                </span>

                {ageRating && (
                  <span
                    className={`inline-flex items-center rounded-full px-3 py-1 font-mono text-xs font-extrabold ${getAgeRatingBadgeClass(
                      ageRating,
                    )}`}
                  >
                    {ageRating}
                  </span>
                )}

                {movie.format && (
                  <span className="inline-flex items-center rounded-full bg-white/14 px-3 py-1 font-mono text-xs font-bold text-white backdrop-blur-sm">
                    {movie.format}
                  </span>
                )}

                {movie.language && (
                  <span className="inline-flex items-center rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-white/90 backdrop-blur-sm">
                    {movie.language}
                  </span>
                )}
              </div>

              {/* Monumental Title */}
              <h1 className="mt-4 font-heading text-3xl font-bold leading-[1.08] tracking-tight text-white drop-shadow-[0_6px_24px_rgba(0,0,0,0.35)] sm:text-4xl lg:text-[50px] xl:text-[56px]">
                {movie.title}
              </h1>

              {/* Key Movie Facts Strip */}
              <div className="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm font-semibold text-white/90 md:justify-start sm:text-[15px]">
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <IconStar size={16} filled className="text-[#FFE066]" />
                  <strong className="text-white">
                    {avgRating > 0 ? avgRating.toFixed(1) : "Chưa có"}
                  </strong>
                  <span className="text-white/65">({ratingCount} đánh giá)</span>
                </span>

                <span className="inline-flex items-center gap-1.5">
                  <IconFilm size={16} className="text-[#FF8FA3]" />
                  {genreLabel}
                </span>

                {movie.durationMinutes > 0 && (
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <IconClock size={16} className="text-[#FFE066]" />
                    {movie.durationMinutes} phút
                  </span>
                )}

                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <IconCalendar size={16} className="text-[#7DD3FC]" />
                  {formattedRelease}
                </span>
              </div>

              {/* Clean Deduplicated Synopsis Directly in Hero */}
              <div className="mx-auto mt-5 max-w-[66ch] md:mx-0">
                {synopsis.lead && (
                  <p className="mb-1.5 text-sm font-bold leading-relaxed text-white sm:text-[15px]">
                    {synopsis.lead}
                  </p>
                )}
                <p
                  className={`whitespace-pre-line text-sm leading-[1.75] text-white/84 sm:text-[15px] ${
                    !synopsisExpanded && isLongSynopsis ? "line-clamp-3" : ""
                  }`}
                >
                  {synopsis.body}
                </p>
                {isLongSynopsis && (
                  <button
                    type="button"
                    onClick={() => setSynopsisExpanded((prev) => !prev)}
                    className="mt-1.5 cursor-pointer text-xs font-bold text-[#7DD3FC] hover:underline"
                  >
                    {synopsisExpanded ? "Thu gọn nội dung" : "Đọc thêm nội dung"}
                  </button>
                )}
              </div>

              {/* High-Contrast CTA Bar (Icon color NEVER blends with button background) */}
              <div className="mt-7 flex flex-wrap items-center justify-center gap-3.5 md:justify-start">
                <a
                  href="#showtimes"
                  className="inline-flex min-h-[50px] items-center gap-2.5 rounded-[12px] bg-[#FF4D5E] px-7 py-3 text-[15px] font-bold tracking-wide text-white shadow-[0_14px_32px_-6px_rgba(255,77,94,0.58)] transition-all hover:bg-[#E6394B] active:scale-[0.98]"
                >
                  <IconTicket size={19} className="-rotate-12 text-[#FFE066]" />
                  Chọn suất chiếu
                </a>

                {trailerEmbed && (
                  <button
                    type="button"
                    onClick={() => setTrailerOpen(true)}
                    className="inline-flex min-h-[50px] cursor-pointer items-center gap-2.5 rounded-[12px] bg-white/14 px-6 py-3 text-[15px] font-bold tracking-wide text-white backdrop-blur-md transition-colors hover:bg-white/24"
                  >
                    <IconPlay size={18} className="text-[#FFE066]" />
                    Xem trailer
                  </button>
                )}

                {totalShowtimeCount > 0 && (
                  <a
                    href="#showtimes"
                    className="inline-flex min-h-[50px] items-center gap-2.5 rounded-[12px] bg-emerald-500/16 px-4.5 py-3 text-sm font-bold text-emerald-100 tabular-nums backdrop-blur-md transition-colors hover:bg-emerald-500/24"
                  >
                    <IconShowtimeLive size={19} className="text-[#34D399]" />
                    <span>{totalShowtimeCount} suất chiếu đang mở</span>
                  </a>
                )}
              </div>
            </div>
          </div>
        </PageContainer>
      </section>

      {/* ===================================================================
       * 2. ASYMMETRIC EDITORIAL WORKSPACE: SHOWTIMES + REVIEWS | FILM DOSSIER
       * ================================================================= */}
      <PageContainer className="pt-10 sm:pt-12">
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-10">
          {/* LEFT PRIMARY WORKSPACE (8 cols): Showtimes & Reviews */}
          <div className="space-y-12 lg:col-span-8">
            {/* Showtimes Section */}
            <section id="showtimes" className="scroll-mt-28">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="font-heading text-2xl font-bold text-[var(--cz-text)] sm:text-[28px]">
                    Lịch chiếu theo rạp
                  </h2>
                  <p className="mt-1 text-sm text-[var(--cz-text-muted)]">
                    Chọn ngày và khung giờ phù hợp để mở sơ đồ chọn ghế ngay
                  </p>
                </div>

                {filteredCinemas.length > 0 && (
                  <div className="inline-flex items-center gap-2 rounded-full border border-[var(--cz-border)] bg-[var(--cz-window)] px-3.5 py-1.5 text-xs font-bold text-[var(--cz-text-muted)] tabular-nums">
                    <span className="text-[var(--cz-text)]">{filteredCinemas.length}</span> cụm rạp
                    <span className="opacity-40">•</span>
                    <span className="text-[var(--cz-accent)]">{totalShowtimeCount}</span> suất chiếu
                  </div>
                )}
              </div>

              {/* Date Picker Strip */}
              {availableDates.length > 0 && (
                <div className="mt-6 flex gap-2.5 overflow-x-auto pb-1">
                  {availableDates.map((d) => {
                    const active = d === activeDate;
                    const tab = formatShowtimeDateTab(d);
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setSelectedDate(d)}
                        aria-pressed={active}
                        className={`flex min-w-[96px] shrink-0 cursor-pointer flex-col items-center rounded-[12px] border px-4 py-2.5 text-center transition-all ${
                          active
                            ? "border-[var(--cz-accent)] bg-[var(--cz-accent)] text-white shadow-[0_8px_20px_-6px_rgba(255,77,94,0.5)]"
                            : "border-[var(--cz-border)] bg-[var(--cz-window)] text-[var(--cz-text)] hover:border-[var(--cz-brand-blue)]"
                        }`}
                      >
                        <span
                          className={`text-[11px] font-bold ${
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

              {/* Cinema & Format Filter Toolbar */}
              {availableDates.length > 0 && (
                <div className="mt-5 flex flex-col gap-3 rounded-[12px] border border-[var(--cz-border)] bg-[var(--cz-window)] p-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-4">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <label
                      htmlFor="showtime-cinema-select"
                      className="inline-flex shrink-0 items-center gap-1.5 text-xs font-bold text-[var(--cz-text-muted)]"
                    >
                      <IconMapPin size={15} className="text-[var(--cz-accent)]" />
                      Cụm rạp:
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
                        style={{ appearance: "none", WebkitAppearance: "none", MozAppearance: "none" }}
                        className="h-9 w-full appearance-none rounded-[8px] border border-[var(--cz-border-strong)] bg-[var(--cz-elevated)] pl-3 pr-9 text-xs font-bold text-[var(--cz-text)] transition-colors hover:border-[var(--cz-brand-blue)] focus:border-[var(--cz-brand-blue)] focus:outline-none sm:min-w-[240px]"
                      >
                        <option value="">Tất cả cụm rạp ({cinemasOnDate.length})</option>
                        {cinemasOnDate.map((cinema) => (
                          <option key={cinema.cinemaId} value={String(cinema.cinemaId)}>
                            {cinema.cinemaName} ({cinema.showtimes.length} suất)
                          </option>
                        ))}
                      </select>
                      <IconChevronDown
                        size={14}
                        className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--cz-text-muted)]"
                      />
                    </div>
                  </div>

                  {availableFormats.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSelectedFormat("ALL")}
                        className={`cursor-pointer rounded-[8px] px-3 py-1.5 text-xs font-bold transition-colors ${
                          effectiveFormat === "ALL"
                            ? "bg-[var(--cz-brand-blue-fill)] text-white"
                            : "bg-[var(--cz-elevated)] text-[var(--cz-text-muted)] hover:text-[var(--cz-text)]"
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
                            className={`cursor-pointer rounded-[8px] px-3 py-1.5 font-mono text-xs font-bold transition-colors ${
                              isSelected
                                ? "bg-[var(--cz-brand-blue-fill)] text-white"
                                : "bg-[var(--cz-elevated)] text-[var(--cz-text-muted)] hover:text-[var(--cz-text)]"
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

              {/* Cinema Venue Cards */}
              <div className="mt-5 space-y-4">
                {filteredCinemas.length === 0 ? (
                  <div className="flex flex-col items-center justify-center rounded-[14px] border border-dashed border-[var(--cz-border-strong)] bg-[var(--cz-window)] px-6 py-14 text-center">
                    <IconCalendar size={34} className="text-[var(--cz-text-subtle)]" />
                    <p className="mt-3 font-heading text-base font-bold text-[var(--cz-text)]">
                      Chưa có suất chiếu khả dụng cho ngày này
                    </p>
                    <p className="mt-1 max-w-md text-xs leading-relaxed text-[var(--cz-text-muted)] sm:text-sm">
                      Hãy chọn ngày chiếu khác hoặc đặt lại bộ lọc để xem toàn bộ lịch chiếu tại hệ thống rạp Cinezo.
                    </p>
                    {(effectiveCinemaId !== null || effectiveFormat !== "ALL") && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCinemaId(null);
                          setSelectedFormat("ALL");
                        }}
                        className="mt-4 cursor-pointer rounded-[8px] bg-[var(--cz-brand-blue-fill)] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[var(--cz-brand-blue-fill-hover)]"
                      >
                        Đặt lại bộ lọc
                      </button>
                    )}
                  </div>
                ) : (
                  filteredCinemas.map((cinema) => {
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
                      <article
                        key={cinema.cinemaId}
                        className="rounded-[14px] border border-[var(--cz-border)] bg-[var(--cz-window)] p-5 shadow-[var(--cz-shadow-window)] transition-colors hover:border-[var(--cz-border-strong)] sm:p-6"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--cz-border)] pb-4">
                          <div className="flex items-start gap-2.5 min-w-0">
                            <IconMapPin size={19} className="mt-0.5 shrink-0 text-[var(--cz-accent)]" />
                            <div className="min-w-0">
                              <h3 className="font-heading text-base font-bold text-[var(--cz-text)] sm:text-lg">
                                {cinema.cinemaName}
                              </h3>
                              {cinema.address && (
                                <p className="mt-0.5 text-xs leading-relaxed text-[var(--cz-text-muted)]">
                                  {cinema.address}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-3 text-xs">
                            <span className="font-bold text-[var(--cz-text-subtle)] tabular-nums">
                              {cinema.showtimes.length} suất
                            </span>
                            {cinema.address && (
                              <a
                                href={`https://www.google.com/maps/search/?api=1&query=${mapsQuery}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-bold text-[var(--cz-brand-blue)] hover:underline"
                              >
                                Chỉ đường
                                <IconArrowUpRight size={13} />
                              </a>
                            )}
                          </div>
                        </div>

                        <div className="mt-4 space-y-4">
                          {Object.entries(groupedByFormat).map(([format, slots]) => (
                            <div key={format}>
                              <div className="mb-2.5 flex items-center gap-2">
                                <span className="rounded-[6px] bg-[var(--cz-elevated)] px-2.5 py-0.5 font-mono text-[11px] font-extrabold tracking-wide text-[var(--cz-text)]">
                                  {format}
                                </span>
                                {movie.language && (
                                  <span className="text-xs font-medium text-[var(--cz-text-subtle)]">
                                    {movie.language}
                                  </span>
                                )}
                              </div>

                              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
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
                                      className="group flex cursor-pointer flex-col justify-between rounded-[10px] border border-[var(--cz-border-strong)] bg-[var(--cz-elevated)]/65 px-3.5 py-2.5 text-left transition-all hover:-translate-y-0.5 hover:border-[var(--cz-accent)] hover:bg-[var(--cz-accent)] hover:shadow-[0_10px_22px_-8px_rgba(255,77,94,0.55)] active:translate-y-0"
                                    >
                                      <div className="flex items-baseline justify-between gap-1.5">
                                        <span className="font-mono text-base font-extrabold leading-none tracking-tight text-[var(--cz-text)] tabular-nums group-hover:text-white">
                                          {formatTimeVi(st.startTime)}
                                        </span>
                                        {endTime && (
                                          <span className="font-mono text-[11px] font-semibold text-[var(--cz-text-subtle)] tabular-nums group-hover:text-white/85">
                                            ~{endTime}
                                          </span>
                                        )}
                                      </div>

                                      <div className="mt-2 flex items-center justify-between gap-1 border-t border-[var(--cz-border)] pt-1.5 group-hover:border-white/25">
                                        <span className="truncate text-[11px] font-semibold text-[var(--cz-text-muted)] group-hover:text-white/95">
                                          {st.roomName || "Phòng tiêu chuẩn"}
                                        </span>
                                        <IconChevronRight
                                          size={13}
                                          className="shrink-0 text-[var(--cz-text-subtle)] transition-transform group-hover:translate-x-0.5 group-hover:text-[#FFE066]"
                                        />
                                      </div>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          ))}
                        </div>
                      </article>
                    );
                  })
                )}
              </div>
            </section>

            {/* Audience Reviews Section */}
            <section>
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2 className="font-heading text-2xl font-bold text-[var(--cz-text)] sm:text-[26px]">
                    Đánh giá từ khán giả
                  </h2>
                  <p className="mt-1 text-sm text-[var(--cz-text-muted)]">
                    Cảm nhận thực tế từ khán giả đã xem phim tại Cinezo
                  </p>
                </div>

                {ratingCount > 0 && (
                  <div className="flex items-center gap-3 rounded-[12px] border border-[var(--cz-border)] bg-[var(--cz-window)] px-4 py-2">
                    <span className="font-mono text-2xl font-extrabold leading-none text-[var(--cz-text)] tabular-nums">
                      {avgRating.toFixed(1)}
                    </span>
                    <div>
                      <div className="flex items-center gap-0.5 text-[var(--cz-gold)]">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <IconStar key={i} size={13} filled={i < Math.round(avgRating)} />
                        ))}
                      </div>
                      <p className="mt-0.5 text-[11px] font-semibold text-[var(--cz-text-muted)] tabular-nums">
                        {ratingCount} lượt đánh giá
                      </p>
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-5">
                {reviews.length === 0 ? (
                  <div className="rounded-[14px] border border-dashed border-[var(--cz-border-strong)] bg-[var(--cz-window)] px-6 py-10 text-center">
                    <div className="mx-auto inline-flex items-center gap-1 text-[var(--cz-gold)]">
                      <IconStar size={20} filled />
                      <IconStar size={20} filled />
                      <IconStar size={20} filled />
                    </div>
                    <p className="mt-3 text-sm font-bold text-[var(--cz-text)]">
                      Chưa có đánh giá nào cho bộ phim này
                    </p>
                    <p className="mt-1 text-xs text-[var(--cz-text-muted)]">
                      Hãy là người đầu tiên chia sẻ cảm nhận sau khi thưởng thức bộ phim tại rạp Cinezo.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {reviews.map((rev, idx) => {
                      const author =
                        rev.full_name || rev.userName || rev.user?.fullName || "Khán giả";
                      return (
                        <article
                          key={rev.id ?? idx}
                          className="rounded-[14px] border border-[var(--cz-border)] bg-[var(--cz-window)] p-4 shadow-[var(--cz-shadow-window)]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--cz-elevated)] font-heading text-xs font-bold text-[var(--cz-brand-blue)]">
                                {getInitials(author)}
                              </span>
                              <span className="truncate text-sm font-bold text-[var(--cz-text)]">
                                {author}
                              </span>
                            </div>
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--cz-gold-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--cz-gold)] tabular-nums">
                              <IconStar size={12} filled />
                              {rev.rating ?? 5}/5
                            </span>
                          </div>
                          {rev.comment && (
                            <p className="mt-3 text-sm leading-relaxed text-[var(--cz-text-muted)]">
                              {rev.comment}
                            </p>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          </div>

          {/* RIGHT STICKY FILM DOSSIER SIDEBAR (4 cols) */}
          <aside className="space-y-5 lg:col-span-4 lg:sticky lg:top-[116px]">
            {/* Visual Trailer Preview Card (when trailer exists) */}
            {trailerEmbed && (
              <button
                type="button"
                onClick={() => setTrailerOpen(true)}
                className="group relative block aspect-video w-full cursor-pointer overflow-hidden rounded-[14px] bg-slate-950 shadow-[var(--cz-shadow-window)]"
              >
                <ResilientImage
                  src={hasBanner ? movie.bannerUrl : movie.posterUrl}
                  alt={`Trailer ${movie.title}`}
                  className="h-full w-full object-cover opacity-80 transition-transform duration-500 group-hover:scale-105 group-hover:opacity-90"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2">
                  <span className="inline-flex h-13 w-13 items-center justify-center rounded-full bg-[#FF4D5E] text-[#FFE066] shadow-[0_12px_28px_rgba(255,77,94,0.55)] transition-transform duration-200 group-hover:scale-110">
                    <IconPlay size={24} />
                  </span>
                  <span className="text-xs font-bold tracking-wide text-white drop-shadow">
                    Xem Trailer chính thức
                  </span>
                </div>
              </button>
            )}

            {/* Film Dossier Metadata Card */}
            <div className="rounded-[14px] border border-[var(--cz-border)] bg-[var(--cz-window)] p-5 shadow-[var(--cz-shadow-window)] sm:p-6">
              <h3 className="font-heading text-base font-bold text-[var(--cz-text)] sm:text-lg">
                Thông tin bộ phim
              </h3>

              <dl className="mt-4 space-y-3.5 text-sm">
                <div className="flex items-start justify-between gap-4 border-b border-[var(--cz-border)] pb-3">
                  <dt className="shrink-0 font-medium text-[var(--cz-text-muted)]">Đạo diễn</dt>
                  <dd className="text-right font-bold text-[var(--cz-text)]">
                    {movie.director || "Đang cập nhật"}
                  </dd>
                </div>

                <div className="flex items-start justify-between gap-4 border-b border-[var(--cz-border)] pb-3">
                  <dt className="shrink-0 font-medium text-[var(--cz-text-muted)]">Thể loại</dt>
                  <dd className="text-right font-bold text-[var(--cz-text)]">{genreLabel}</dd>
                </div>

                {movie.durationMinutes > 0 && (
                  <div className="flex items-start justify-between gap-4 border-b border-[var(--cz-border)] pb-3">
                    <dt className="shrink-0 font-medium text-[var(--cz-text-muted)]">Thời lượng</dt>
                    <dd className="text-right font-bold text-[var(--cz-text)] tabular-nums">
                      {movie.durationMinutes} phút
                    </dd>
                  </div>
                )}

                <div className="flex items-start justify-between gap-4 border-b border-[var(--cz-border)] pb-3">
                  <dt className="shrink-0 font-medium text-[var(--cz-text-muted)]">Khởi chiếu</dt>
                  <dd className="text-right font-bold text-[var(--cz-text)] tabular-nums">
                    {formattedRelease}
                  </dd>
                </div>

                {movie.language && (
                  <div className="flex items-start justify-between gap-4 border-b border-[var(--cz-border)] pb-3">
                    <dt className="shrink-0 font-medium text-[var(--cz-text-muted)]">Ngôn ngữ</dt>
                    <dd className="text-right font-bold text-[var(--cz-text)]">{movie.language}</dd>
                  </div>
                )}

                {ageRating && (
                  <div className="flex items-center justify-between gap-4 border-b border-[var(--cz-border)] pb-3">
                    <dt className="shrink-0 font-medium text-[var(--cz-text-muted)]">Phân loại</dt>
                    <dd>
                      <span
                        className={`inline-flex rounded-[6px] px-2.5 py-0.5 font-mono text-xs font-extrabold ${getAgeRatingBadgeClass(
                          ageRating,
                        )}`}
                      >
                        {ageRating}
                      </span>
                    </dd>
                  </div>
                )}

                {/* Scannable Cast Chips */}
                <div>
                  <dt className="font-medium text-[var(--cz-text-muted)]">Diễn viên</dt>
                  <dd className="mt-2.5">
                    {castList.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {castList.map((actor) => (
                          <span
                            key={actor}
                            className="rounded-[7px] bg-[var(--cz-elevated)] px-2.5 py-1 text-xs font-semibold text-[var(--cz-text)]"
                          >
                            {actor}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-xs text-[var(--cz-text-subtle)]">Đang cập nhật</span>
                    )}
                  </dd>
                </div>
              </dl>
            </div>
          </aside>
        </div>

        {/* =================================================================
         * 3. OPEN BORDERLESS RELATED MOVIES SECTION
         * =============================================================== */}
        <section className="mt-16 border-t border-[var(--cz-border)] pt-10">
          <div className="mb-6 flex items-end justify-between gap-4">
            <div>
              <h2 className="font-heading text-2xl font-bold text-[var(--cz-text)] sm:text-[26px]">
                Phim cùng thể loại
              </h2>
              <p className="mt-1 text-sm text-[var(--cz-text-muted)]">
                {genreLabel !== "Đang cập nhật"
                  ? `Gợi ý thêm các bộ phim thuộc thể loại ${genreLabel}`
                  : "Khám phá thêm các bộ phim đang chiếu tại Cinezo"}
              </p>
            </div>
            <Link
              href={
                movie.genre?.trim()
                  ? `/movies?genre=${encodeURIComponent(movie.genre.trim())}`
                  : "/movies"
              }
              className="inline-flex shrink-0 items-center gap-1 text-sm font-bold text-[var(--cz-brand-blue)] hover:underline"
            >
              Xem tất cả
              <IconChevronRight size={15} />
            </Link>
          </div>

          {isLoadingRelated && relatedMovies.length === 0 ? (
            <div className="grid grid-cols-2 gap-5 md:grid-cols-3 lg:grid-cols-4 lg:gap-7">
              {[1, 2, 3, 4].map((idx) => (
                <div key={idx} className="space-y-3">
                  <div className="aspect-[2/3] w-full animate-pulse rounded-[14px] bg-[var(--cz-subtle)]" />
                  <div className="h-4 w-3/4 animate-pulse rounded bg-[var(--cz-subtle)]" />
                </div>
              ))}
            </div>
          ) : relatedMovies.length === 0 ? (
            <div className="rounded-[14px] border border-dashed border-[var(--cz-border-strong)] bg-[var(--cz-window)] py-10 text-center">
              <p className="text-sm text-[var(--cz-text-muted)]">
                Hiện chưa có thêm phim nào khác cùng thể loại này.
              </p>
              <Link
                href="/movies"
                className="mt-3 inline-flex items-center gap-1.5 rounded-[8px] bg-[var(--cz-brand-blue-fill)] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[var(--cz-brand-blue-fill-hover)]"
              >
                Khám phá tất cả phim
                <IconChevronRight size={14} />
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-x-5 gap-y-9 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-7">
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
        </section>
      </PageContainer>

      {/* Trailer Lightbox Modal */}
      {trailerOpen && trailerEmbed && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Trailer ${movie.title}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-4 backdrop-blur-sm sm:p-8"
          onClick={() => setTrailerOpen(false)}
        >
          <div
            className="w-full max-w-4xl overflow-hidden rounded-[16px] bg-black shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between bg-zinc-950/95 px-5 py-3.5 text-white">
              <h2 className="truncate font-heading text-sm font-bold sm:text-base">
                Trailer — {movie.title}
              </h2>
              <button
                type="button"
                onClick={() => setTrailerOpen(false)}
                aria-label="Đóng trailer"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white/85 transition-colors hover:bg-white/20 hover:text-white"
              >
                <IconClose size={16} />
              </button>
            </div>
            <div className="aspect-video w-full bg-black">
              <iframe
                src={trailerEmbed}
                title={`Trailer ${movie.title}`}
                className="h-full w-full border-0"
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

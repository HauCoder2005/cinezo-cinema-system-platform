"use client";

import { useCallback, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { MoviePublic, IMoviePublic } from "@/types/data/movie-public";
import { useAuth } from "@/contexts/AuthContext";
import { notify } from "@/lib/notifications";
import {
  buildLoginRedirectUrl,
  savePendingAuthRedirect,
} from "@/utils/auth-redirect";

export interface NormalizedShowtimeSlot {
  id: number;
  dateKey: string;
  timeLabel: string;
  format: string;
  availableSeats: number | null;
}

export interface CinemaShowtimeGroup {
  cinemaId: number;
  cinemaName: string;
  address: string;
  formats: Record<string, NormalizedShowtimeSlot[]>;
}

function toDateKey(raw?: string | null): string {
  if (!raw) return "";
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return "";
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function toTimeLabel(raw?: string | null): string {
  if (!raw) return "--:--";
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return "--:--";
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function extractSeatCount(show: any): number | null {
  const candidates = [
    show?.availableSeats,
    show?.availableSeat,
    show?.emptySeats,
    show?.remainingSeats,
  ];
  for (const val of candidates) {
    if (typeof val === "number" && Number.isFinite(val)) return val;
    if (typeof val === "string" && val.trim() !== "" && !Number.isNaN(Number(val))) {
      return Number(val);
    }
  }
  return null;
}

export function useQuickBooking() {
  const router = useRouter();
  const { isAuthenticated, loading: authLoading, verifySession } = useAuth();

  const [selectedMovie, setSelectedMovie] = useState<Pick<
    IMoviePublic,
    "id" | "title" | "posterUrl" | "agerating" | "durationMinutes"
  > | null>(null);
  const [selectedDateKey, setSelectedDateKey] = useState<string>("");

  const movieId = selectedMovie?.id ?? 0;

  const showtimesQuery = useQuery({
    ...MoviePublic.getMovieByCinema(movieId),
    enabled: Boolean(selectedMovie && movieId > 0),
  });

  const normalizedCinemas = useMemo(() => {
    const raw = showtimesQuery.data as any;
    const list = Array.isArray(raw) ? raw : Array.isArray(raw?.data) ? raw.data : [];

    return list.map((cinema: any) => {
      const rawSlots = Array.isArray(cinema?.showtimes)
        ? cinema.showtimes
        : Array.isArray(cinema?.showtime)
          ? cinema.showtime
          : [];

      const slots: NormalizedShowtimeSlot[] = rawSlots
        .map((st: any) => ({
          id: Number(st?.id ?? 0),
          dateKey: toDateKey(st?.startTime),
          timeLabel: toTimeLabel(st?.startTime),
          format: String(st?.type || st?.format || "2D Phụ đề"),
          availableSeats: extractSeatCount(st),
        }))
        .filter((s: NormalizedShowtimeSlot) => s.id > 0 && s.dateKey)
        .sort((a: NormalizedShowtimeSlot, b: NormalizedShowtimeSlot) =>
          a.timeLabel.localeCompare(b.timeLabel),
        );

      return {
        cinemaId: Number(cinema?.cinemaId ?? cinema?.id ?? 0),
        cinemaName: String(cinema?.cinemaName ?? cinema?.name ?? "Rạp Cinezo"),
        address: String(cinema?.address ?? ""),
        slots,
      };
    });
  }, [showtimesQuery.data]);

  const availableDates = useMemo(() => {
    const set = new Set<string>();
    normalizedCinemas.forEach((c: { slots: NormalizedShowtimeSlot[] }) => {
      c.slots.forEach((s) => set.add(s.dateKey));
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [normalizedCinemas]);

  const activeDateKey = useMemo(() => {
    if (selectedDateKey && availableDates.includes(selectedDateKey)) {
      return selectedDateKey;
    }
    return availableDates[0] ?? "";
  }, [selectedDateKey, availableDates]);

  const cinemaGroups: CinemaShowtimeGroup[] = useMemo(() => {
    if (!activeDateKey) return [];
    return normalizedCinemas
      .map(
        (c: {
          cinemaId: number;
          cinemaName: string;
          address: string;
          slots: NormalizedShowtimeSlot[];
        }) => {
          const filtered = c.slots.filter((s) => s.dateKey === activeDateKey);
          const formats = filtered.reduce<Record<string, NormalizedShowtimeSlot[]>>(
            (acc, slot) => {
              if (!acc[slot.format]) acc[slot.format] = [];
              acc[slot.format].push(slot);
              return acc;
            },
            {},
          );
          return {
            cinemaId: c.cinemaId,
            cinemaName: c.cinemaName,
            address: c.address,
            formats,
          };
        },
      )
      .filter((c: CinemaShowtimeGroup) => Object.keys(c.formats).length > 0);
  }, [normalizedCinemas, activeDateKey]);

  const openForMovie = useCallback(
    (movie: Pick<IMoviePublic, "id" | "title" | "posterUrl" | "agerating" | "durationMinutes">) => {
      setSelectedMovie(movie);
      setSelectedDateKey("");
    },
    [],
  );

  const closeModal = useCallback(() => {
    setSelectedMovie(null);
    setSelectedDateKey("");
  }, []);

  const handleSelectShowtime = useCallback(
    async (showtimeId: number) => {
      const target = `/booking/${showtimeId}`;
      setSelectedMovie(null);

      // Only verify live session if initial auth check is still in flight;
      // when already authenticated, navigate immediately without blocking the click.
      const hasActiveSession = authLoading
        ? Boolean(await verifySession())
        : isAuthenticated;

      if (!hasActiveSession) {
        savePendingAuthRedirect(target);
        notify.info("Vui lòng đăng nhập để chọn ghế và thanh toán vé.");
        router.push(buildLoginRedirectUrl(target));
        return;
      }

      router.push(target);
    },
    [authLoading, isAuthenticated, router, verifySession],
  );

  return {
    selectedMovie,
    isOpen: Boolean(selectedMovie),
    isLoading: showtimesQuery.isLoading,
    isError: showtimesQuery.isError,
    refetch: showtimesQuery.refetch,
    availableDates,
    activeDateKey,
    setSelectedDateKey,
    cinemaGroups,
    openForMovie,
    closeModal,
    handleSelectShowtime,
  };
}

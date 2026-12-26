import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useDebounce } from "use-debounce";
import { useAuth } from "@/contexts/AuthContext";
import {
  IAdminCinemaOption,
  IAdminMovieOption,
  IMePayload,
  ShowtimeSchedulerAdmin,
} from "@/types/data/showtime-scheduler";
import { IResponse } from "@/types/core/api";
import { minutesFromHHmm, todayYMD } from "../helpers/SchedulerLogic";

export function useSchedulerData(
  openCreate: boolean,
  openDetail: boolean,
  formRoomId: number,
  editRoomId: number,
  detailMovieKeyword: string,
  movieKeyword: string,
) {
  const { user } = useAuth();
  const [selectedCinemaId, setCinemaId] = useState<number>(0);
  const [date, setDate] = useState<string>(() => todayYMD());
  const [debouncedMovieKeyword] = useDebounce(movieKeyword, 300);
  const [debouncedDetailMovieKeyword] = useDebounce(detailMovieKeyword, 300);

  // Reuse authenticated user from AuthContext to avoid a duplicate /users/me waterfall
  const me: IMePayload | null = useMemo(() => {
    if (!user) return null;
    return {
      id: Number(user.id) || 0,
      email: user.email || "",
      fullName: user.fullName || "",
      role: String(user.role || ""),
      cinemaId: user.cinemaId != null ? Number(user.cinemaId) : 0,
      avatarUrl: user.avatar || null,
      createdAt: user.createdAt || "",
      isActive: 1,
      phone: user.phone || null,
      position: user.position || null,
      publicPrefix: null,
    };
  }, [user]);

  const role = String(me?.role ?? "").toUpperCase();
  const isAdmin = role === "ADMIN";
  const isManager = role === "MANAGER";

  const qCinemas = useQuery({
    ...ShowtimeSchedulerAdmin.getCinemas(),
    enabled: !!role && isAdmin,
  });

  const cinemas = useMemo<IAdminCinemaOption[]>(
    () =>
      (qCinemas.data as IResponse<IAdminCinemaOption[]> | undefined)?.data ?? [],
    [qCinemas.data],
  );

  const cinemaId = useMemo(() => {
    if (!me) return selectedCinemaId;

    if (isManager) {
      const managerCinemaId = Number(me.cinemaId || 0);
      return managerCinemaId > 0 ? managerCinemaId : selectedCinemaId;
    }

    if (isAdmin && selectedCinemaId <= 0 && cinemas.length > 0) {
      return Number(cinemas[0].id);
    }

    return selectedCinemaId;
  }, [me, isAdmin, isManager, cinemas, selectedCinemaId]);

  const selectedCinemaName = useMemo(() => {
    const found = cinemas.find((c) => Number(c.id) === Number(cinemaId));
    return found?.name ?? (cinemaId > 0 ? `Cinema #${cinemaId}` : "—");
  }, [cinemas, cinemaId]);

  const qScheduler = useQuery({
    ...ShowtimeSchedulerAdmin.getScheduler(cinemaId, date),
    enabled: cinemaId > 0,
  });

  const payload = (qScheduler.data as any)?.data;
  const metaTop = (qScheduler.data as any)?.meta;

  const meta = metaTop ?? {
    timelineStart: "08:00",
    timelineEnd: "23:00",
    totalConflicts: 0,
  };

  const resources = useMemo(() => payload?.resources ?? [], [payload]);
  const events = payload?.events ?? [];

  const pxPerMinute = 2.2;

  const startMinute = useMemo(
    () => minutesFromHHmm(meta.timelineStart || "08:00"),
    [meta.timelineStart],
  );

  const endMinute = useMemo(
    () => minutesFromHHmm(meta.timelineEnd || "23:00"),
    [meta.timelineEnd],
  );

  const timelineHeight = Math.max(0, (endMinute - startMinute) * pxPerMinute);

  const hours = useMemo(() => {
    const s = Math.floor(startMinute / 60);
    const e = Math.ceil(endMinute / 60);
    return Array.from({ length: e - s + 1 }, (_, i) => s + i);
  }, [startMinute, endMinute]);

  const roomById = useMemo(() => {
    const m = new Map<number, any>();
    for (const r of resources) {
      m.set(Number(r.id), r);
    }
    return m;
  }, [resources]);

  const qMovies = useQuery({
    ...ShowtimeSchedulerAdmin.getMovies({
      keyword: debouncedMovieKeyword,
      roomId: Number(formRoomId) || null,
      cinemaId: cinemaId || null,
    }),
    enabled: openCreate && cinemaId > 0 && Number(formRoomId) > 0,
  });

  const movies: IAdminMovieOption[] = (qMovies.data as any)?.data ?? [];

  const qDetailMovies = useQuery({
    ...ShowtimeSchedulerAdmin.getMovies({
      keyword: debouncedDetailMovieKeyword,
      roomId: Number(editRoomId) || null,
      cinemaId: cinemaId || null,
    }),
    enabled: openDetail && cinemaId > 0 && Number(editRoomId) > 0,
  });

  const detailMovies: IAdminMovieOption[] =
    (qDetailMovies.data as any)?.data ?? [];

  return {
    cinemaId,
    setCinemaId,
    date,
    setDate,
    me,
    role,
    isAdmin,
    isManager,
    cinemas,
    selectedCinemaName,
    qScheduler,
    resources,
    events,
    meta,
    pxPerMinute,
    startMinute,
    endMinute,
    timelineHeight,
    hours,
    roomById,
    qMovies,
    movies,
    qDetailMovies,
    detailMovies,
  };
}
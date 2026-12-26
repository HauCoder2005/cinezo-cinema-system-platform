"use client";

import React, { useCallback, useState, useEffect, useMemo, useRef } from "react";
import { useParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Seat } from "@/types/data/seat/seat";
import dayjs from "dayjs";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  setSeats,
  setSeatPriceMap,
  setStep,
  setMovieInfo,
  setHoldInfo,
} from "@/store/bookingSlice";
import { selectBookingSeats } from "@/store/selectors";
import BookingSidebar from "./BookingSidebar";
import { useHoldBookingMutation } from "@/types/data/booking/booking";
import { useNotification } from "@/hooks/useNotification";
import { validateSeatRules } from "@/utils/seat-check";
import { normalizeHoldExpiresAt } from "@/utils/booking-timer";
import {
  CinemaAuditoriumMap,
  isSeatAvailable,
} from "@/components/common/CinemaSeatButton";
import { IconError, IconReset } from "@/components/icons/CinezoIcons";
import StepIndicator from "./StepIndicator";

export default function SeatSelection() {
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const seatsFromStore = useAppSelector(selectBookingSeats);
  const { mutate: holdBooking, isPending: isHolding } = useHoldBookingMutation();
  const n = useNotification();

  const [selectedSeats, setSelectedSeats] = useState<string[]>(
    seatsFromStore.length > 0 ? seatsFromStore : [],
  );

  const { showtimeId } = useParams();
  const showtimeIdNum = showtimeId != null ? Number(showtimeId) : NaN;
  const isValidShowtimeId = !isNaN(showtimeIdNum) && showtimeIdNum > 0;
  const {
    data: dataSeatMap,
    isLoading: isLoadingSeatMap,
    isError: isSeatMapError,
    refetch: refetchSeatMap,
  } = useQuery({
    ...Seat.getSeatMap(showtimeIdNum),
    enabled: isValidShowtimeId,
    refetchOnMount: "always",
    staleTime: 0,
  });

  const availableSeatCodes = useMemo(() => {
    const set = new Set<string>();
    dataSeatMap?.seatMap?.forEach((row) => {
      row.seats?.forEach((seat) => {
        if (isSeatAvailable(seat)) {
          set.add(seat.code || `${row.rowLabel}${seat.number}`);
        }
      });
    });
    return set;
  }, [dataSeatMap]);

  const effectiveSelectedSeats = useMemo(() => {
    if (!dataSeatMap?.seatMap) return selectedSeats;
    return selectedSeats.filter((code) => availableSeatCodes.has(code));
  }, [availableSeatCodes, dataSeatMap, selectedSeats]);

  const effectiveSelectedSeatsRef = useRef<string[]>(effectiveSelectedSeats);
  useEffect(() => {
    effectiveSelectedSeatsRef.current = effectiveSelectedSeats;
  }, [effectiveSelectedSeats]);

  const toggleSeat = useCallback(
    (seatId: string) => {
      if (!dataSeatMap?.seatMap) return;
      if (!availableSeatCodes.has(seatId)) return;
      const current = effectiveSelectedSeatsRef.current;
      const next = current.includes(seatId)
        ? current.filter((s) => s !== seatId)
        : [...current, seatId];
      const validation = validateSeatRules(dataSeatMap.seatMap, next);
      if (!validation.valid) {
        n.error(validation.message);
        return;
      }
      setSelectedSeats(next);
      dispatch(setSeats(next));
    },
    [availableSeatCodes, dataSeatMap, dispatch, n],
  );

  // Only rebuild price map when seat map data actually changes (NOT on every seat click)
  useEffect(() => {
    if (!dataSeatMap?.seatMap) return;
    const map: Record<string, number> = {};
    dataSeatMap.seatMap.forEach((row) => {
      row.seats?.forEach((seat) => {
        const seatId = seat.code || `${row.rowLabel}${seat.number}`;
        map[seatId] = seat.price ?? 0;
      });
    });
    dispatch(setSeatPriceMap(map));
  }, [dataSeatMap, dispatch]);

  // Synchronize Redux only if refresh invalidated previously selected seats
  useEffect(() => {
    if (!dataSeatMap?.seatMap) return;
    if (
      seatsFromStore.length !== effectiveSelectedSeats.length ||
      seatsFromStore.some((code, idx) => code !== effectiveSelectedSeats[idx])
    ) {
      dispatch(setSeats(effectiveSelectedSeats));
    }
  }, [dataSeatMap, dispatch, effectiveSelectedSeats, seatsFromStore]);

  const handleContinue = () => {
    if (!dataSeatMap?.seatMap) return;

    const validSelectedSeats = effectiveSelectedSeats.filter((code) =>
      availableSeatCodes.has(code),
    );
    if (validSelectedSeats.length !== selectedSeats.length) {
      setSelectedSeats(validSelectedSeats);
      dispatch(setSeats(validSelectedSeats));
      n.error("Một số ghế bạn chọn đã có người đặt. Vui lòng chọn lại.");
      return;
    }

    const validation = validateSeatRules(
      dataSeatMap.seatMap,
      validSelectedSeats,
    );
    if (!validation.valid) {
      n.error(validation.message);
      return;
    }

    const codeToId = new Map<string, number>();
    dataSeatMap.seatMap.forEach((row) => {
      row.seats?.forEach((seat) => {
        if (!isSeatAvailable(seat)) return;
        const code = seat.code || `${row.rowLabel}${seat.number}`;
        codeToId.set(code, seat.id);
      });
    });

    const seatIds = validSelectedSeats
      .map((code) => codeToId.get(code))
      .filter((id): id is number => id != null);

    if (seatIds.length !== validSelectedSeats.length) {
      n.error("Không thể xác định mã ghế. Vui lòng thử lại.");
      return;
    }

    dispatch(setSeats(validSelectedSeats));
    holdBooking(
      {
        showtimeId: Number(showtimeId),
        seatIds,
      },
      {
        onSuccess: (data) => {
          const res = data as unknown as {
            success?: boolean;
            expiresAt?: unknown;
            holdToken?: string;
            heldSeatIds?: number[];
            failedSeatIds?: number[];
            message?: string;
          };

          if (res.success === false) {
            queryClient.invalidateQueries({
              queryKey: [Seat.queryKeys.getSeatMap, showtimeIdNum],
            });
            n.error("Các ghế bạn chọn không còn trống. Vui lòng chọn ghế khác.");
            return;
          }

          if (res.failedSeatIds?.length ||
              (res.heldSeatIds && res.heldSeatIds.length < seatIds.length)) {
            queryClient.invalidateQueries({
              queryKey: [Seat.queryKeys.getSeatMap, showtimeIdNum],
            });
            n.warning("Một số ghế không còn trống. Vui lòng chọn lại.");
            return;
          }

          const normalizedExpiresAt = normalizeHoldExpiresAt(res.expiresAt);
          const confirmedSeatIds =
            Array.isArray(res.heldSeatIds) && res.heldSeatIds.length > 0
              ? res.heldSeatIds
              : seatIds;

          dispatch(
            setHoldInfo({
              expiresAt: normalizedExpiresAt,
              holdToken: res.holdToken,
              heldSeatIds: confirmedSeatIds,
            }),
          );
          n.success("Đã giữ ghế thành công.");
          if (dataSeatMap) {
            dispatch(
              setMovieInfo({
                movie: dataSeatMap.movieTitle,
                showtime: dayjs(dataSeatMap.startTime).format("HH:mm"),
                cinema: dataSeatMap.cinemaName,
                moviePosterUrl: dataSeatMap.moviePosterUrl,
                genre: dataSeatMap.genre,
                duration: dataSeatMap.duration,
                roomName: dataSeatMap.roomName,
                startTime: dataSeatMap.startTime,
              }),
            );
          }
          dispatch(setStep(2));
        },
        onError: (error) => {
          queryClient.invalidateQueries({
            queryKey: [Seat.queryKeys.getSeatMap, showtimeIdNum],
          });
          n.error(error.message || "Không thể giữ ghế. Vui lòng thử lại.");
        },
      },
    );
  };

  return (
    <main className="min-h-screen bg-[var(--cz-canvas)] text-[var(--cz-text)] pb-10">
      <StepIndicator currentStep={1} />
      <div className="mx-auto w-full max-w-[1220px] px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-7 items-start">
        {/* CỘT TRÁI: SƠ ĐỒ GHẾ */}
        <div className="lg:col-span-8 bg-[var(--cz-window)] rounded-[var(--cz-radius-window)] shadow-[var(--cz-shadow-window)] border border-[var(--cz-border)] p-4 sm:p-6 lg:p-7">
          {isLoadingSeatMap ? (
            <div className="flex flex-col items-center gap-4 py-8">
              <div className="h-6 w-3/4 max-w-[460px] animate-pulse rounded-full bg-[var(--cz-subtle)]" />
              <div className="mt-4 w-full max-w-[540px] space-y-2.5">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-9 w-full animate-pulse rounded-[6px] bg-[var(--cz-subtle)]"
                  />
                ))}
              </div>
            </div>
          ) : isSeatMapError ? (
            <div className="flex flex-col items-center justify-center py-14 text-center">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-[var(--cz-danger-soft)] text-[var(--cz-danger)]">
                <IconError size={26} />
              </span>
              <p className="mt-3 text-base font-bold text-[var(--cz-text)]">
                Không thể tải sơ đồ ghế
              </p>
              <p className="mt-1 text-sm text-[var(--cz-text-muted)]">
                Vui lòng kiểm tra kết nối và thử tải lại sơ đồ phòng chiếu.
              </p>
              <button
                type="button"
                onClick={() => refetchSeatMap()}
                className="mt-4 inline-flex items-center gap-2 rounded-[var(--cz-radius-control)] bg-[var(--cz-accent)] px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-[var(--cz-accent-hover)]"
              >
                <IconReset size={15} />
                Thử lại
              </button>
            </div>
          ) : dataSeatMap?.seatMap?.length ? (
            <CinemaAuditoriumMap
              rows={dataSeatMap.seatMap}
              selectedSeats={effectiveSelectedSeats}
              onToggleSeat={toggleSeat}
              seatSize="md"
            />
          ) : (
            <div className="py-16 text-center text-sm text-[var(--cz-text-muted)]">
              Suất chiếu này chưa có cấu hình sơ đồ ghế.
            </div>
          )}
        </div>

        {/* CỘT PHẢI: THÔNG TIN THANH TOÁN (dùng chung 3 step) */}
        <BookingSidebar
          step={1}
          seatMapData={dataSeatMap ?? undefined}
          actionButton={{
            label: isHolding ? "ĐANG GIỮ GHẾ..." : "TIẾP TỤC THANH TOÁN",
            onClick: handleContinue,
            disabled: effectiveSelectedSeats.length === 0 || isHolding,
          }}
        />
      </div>
    </main>
  );
}

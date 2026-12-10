"use client";

import React, { useState, useEffect, useMemo } from "react";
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
  const { data: dataSeatMap } = useQuery({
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

  const toggleSeat = (seatId: string) => {
    if (!dataSeatMap?.seatMap) return;
    if (!availableSeatCodes.has(seatId)) return;
    const next = selectedSeats.includes(seatId)
      ? selectedSeats.filter((s) => s !== seatId)
      : [...selectedSeats, seatId];
    const validation = validateSeatRules(dataSeatMap.seatMap, next);
    if (!validation.valid) {
      n.error(validation.message);
      return;
    }
    setSelectedSeats(next);
    dispatch(setSeats(next));
  };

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

    // Tự động loại bỏ ghế đã bán/đang giữ khỏi danh sách đang chọn
    setSelectedSeats((prev) => {
      const valid = prev.filter((code) => availableSeatCodes.has(code));
      if (valid.length !== prev.length) {
        dispatch(setSeats(valid));
        return valid;
      }
      return prev;
    });
  }, [availableSeatCodes, dataSeatMap, dispatch]);

  const handleContinue = () => {
    if (!dataSeatMap?.seatMap) return;

    const validSelectedSeats = selectedSeats.filter((code) =>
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
      <div className="mx-auto w-full max-w-[1220px] px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
        {/* CỘT TRÁI: SƠ ĐỒ GHẾ */}
        <div className="lg:col-span-8 bg-[var(--cz-window)] rounded-[var(--cz-radius-window)] shadow-[var(--cz-shadow-window)] border border-[var(--cz-border)] p-5 md:p-8">
          {dataSeatMap?.seatMap?.length ? (
            <CinemaAuditoriumMap
              rows={dataSeatMap.seatMap}
              selectedSeats={selectedSeats}
              onToggleSeat={toggleSeat}
              seatSize="md"
            />
          ) : (
            <div className="py-16 text-center text-sm text-[var(--cz-text-muted)]">
              Đang tải sơ đồ ghế...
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
            disabled: selectedSeats.length === 0 || isHolding,
          }}
        />
      </div>
    </main>
  );
}

"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import ComboSelectionStep from "@/features/booking/ComboSelection";
import PaymentMethodStep from "@/features/booking/Payment";
import SeatSelectionStep from "@/features/booking/SeatSelection";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { selectBooking, selectBookingStep } from "@/store/selectors";
import { resetBooking, setShowtimeId } from "@/store/bookingSlice";
import { Seat } from "@/types/data/seat";

interface BookingFlowProps {
  showtimeId: string | null;
}

export default function BookingFlow({ showtimeId }: BookingFlowProps) {
  const dispatch = useAppDispatch();
  const step = useAppSelector(selectBookingStep);
  const currentShowtimeId = useAppSelector(selectBooking).showtimeId;
  const queryClient = useQueryClient();

  useEffect(() => {
    if (currentShowtimeId && showtimeId && currentShowtimeId !== showtimeId) {
      dispatch(resetBooking());
    }
    dispatch(setShowtimeId(showtimeId));
  }, [currentShowtimeId, showtimeId, dispatch]);

  useEffect(() => {
    if (!showtimeId) return;
    const showtimeIdNum = Number(showtimeId);
    if (Number.isNaN(showtimeIdNum) || showtimeIdNum <= 0) return;
    queryClient.invalidateQueries({
      queryKey: [Seat.queryKeys.getSeatMap, showtimeIdNum],
    });
  }, [showtimeId, queryClient]);

  const renderStep = () => {
    const key = `booking-${showtimeId ?? "none"}-${step}`;
    switch (step) {
      case 1:
        return <SeatSelectionStep key={key} />;
      case 2:
        return <ComboSelectionStep key={key} />;
      case 3:
        return <PaymentMethodStep key={key} />;
      default:
        return <PaymentMethodStep key={key} />;
    }
  };

  return (
    <div className="min-h-screen bg-[var(--cz-canvas)] text-[var(--cz-text)] flex flex-col">
      <div className="flex-1">{renderStep()}</div>
    </div>
  );
}

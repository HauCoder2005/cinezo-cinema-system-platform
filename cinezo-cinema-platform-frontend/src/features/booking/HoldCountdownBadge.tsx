"use client";

import React, { memo, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { resetBooking, setShowtimeId, setStep } from "@/store/bookingSlice";
import {
  selectBookingShowtimeId,
  selectHoldExpiresAt,
} from "@/store/selectors";
import { Seat } from "@/types/data/seat";
import { notify } from "@/lib/notifications";
import {
  formatHoldCountdown,
  getRemainingHoldSeconds,
} from "@/utils/booking-timer";

/**
 * Isolated 1-second seat-hold countdown pill.
 * Keeping the `setInterval` inside this leaf component prevents re-rendering
 * the entire ComboSelection or Payment page tree every second.
 */
function HoldCountdownBadgeInner() {
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const holdExpiresAt = useAppSelector(selectHoldExpiresAt);
  const showtimeId = useAppSelector(selectBookingShowtimeId);
  const [now, setNow] = useState(() => Date.now());
  const hasExpiredRef = useRef(false);

  const remainingSeconds = getRemainingHoldSeconds(holdExpiresAt, now);
  const timer =
    remainingSeconds != null ? formatHoldCountdown(remainingSeconds) : "—";

  useEffect(() => {
    hasExpiredRef.current = false;
  }, [holdExpiresAt]);

  useEffect(() => {
    if (holdExpiresAt == null) return;
    const interval = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => window.clearInterval(interval);
  }, [holdExpiresAt]);

  useEffect(() => {
    if (
      remainingSeconds !== null &&
      remainingSeconds <= 0 &&
      !hasExpiredRef.current
    ) {
      hasExpiredRef.current = true;
      dispatch(resetBooking());
      if (showtimeId) {
        dispatch(setShowtimeId(showtimeId));
      }
      dispatch(setStep(1));
      queryClient.invalidateQueries({ queryKey: [Seat.queryKeys.getSeatMap] });
      notify.error("Hết thời gian giữ ghế. Vui lòng chọn lại ghế.");
    }
  }, [remainingSeconds, showtimeId, dispatch, queryClient]);

  return (
    <div className="inline-flex items-center gap-2 rounded-[var(--cz-radius-control)] border border-[var(--cz-border)] bg-[var(--cz-window)] px-4 py-2.5">
      <span className="text-xs font-medium text-[var(--cz-text-muted)]">
        Giữ ghế:
      </span>
      <span className="font-mono text-sm font-bold tabular-nums text-[var(--cz-accent)]">
        {timer}
      </span>
    </div>
  );
}

const HoldCountdownBadge = memo(HoldCountdownBadgeInner);
export default HoldCountdownBadge;

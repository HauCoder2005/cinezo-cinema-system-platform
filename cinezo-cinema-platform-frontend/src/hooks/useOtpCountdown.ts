"use client";

import { useCallback, useEffect, useState } from "react";

export function useOtpCountdown(defaultSeconds = 60) {
  const [otpSent, setOtpSent] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [secondsLeft]);

  const markSent = useCallback(
    (seconds = defaultSeconds) => {
      setOtpSent(true);
      setSecondsLeft(Math.max(0, seconds));
    },
    [defaultSeconds],
  );

  const reset = useCallback(() => {
    setOtpSent(false);
    setSecondsLeft(0);
  }, []);

  return {
    otpSent,
    secondsLeft,
    isCoolingDown: secondsLeft > 0,
    markSent,
    reset,
  };
}

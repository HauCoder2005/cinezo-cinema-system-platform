"use client";

import React, { memo } from "react";
import { CinemaSeatIcon } from "./CinemaSeatIcon";
import type { CinemaSeatState, CinemaSeatVariant } from "./types";

export interface CinemaSeatButtonProps {
  code: string;
  variant?: CinemaSeatVariant;
  state?: CinemaSeatState;
  tooltip?: string;
  /** Optional direct click handler (legacy API). */
  onClick?: () => void;
  /** Preferred stable callback receiving the seat code to avoid per-seat closures. */
  onToggle?: (_seatCode: string) => void;
  size?: "sm" | "md";
  customWidth?: number;
  customHeight?: number;
  marginRightPx?: number;
}

function CinemaSeatButtonInner({
  code,
  variant = "standard",
  state = "available",
  tooltip,
  onClick,
  onToggle,
  size = "md",
  customWidth,
  customHeight,
  marginRightPx = 0,
}: CinemaSeatButtonProps) {
  const isAvailable = state === "available" || state === "selected";
  const isCouple = variant === "couple";
  const width =
    customWidth ?? (size === "sm" ? (isCouple ? 54 : 36) : isCouple ? 62 : 42);
  const height = customHeight ?? (size === "sm" ? 33 : 38);

  const handleClick =
    isAvailable && (onToggle || onClick)
      ? (e: React.MouseEvent<HTMLButtonElement>) => {
          e.preventDefault();
          if (onToggle) {
            onToggle(code);
          } else {
            onClick?.();
          }
        }
      : undefined;

  return (
    <button
      type="button"
      disabled={!isAvailable}
      tabIndex={isAvailable ? 0 : -1}
      title={tooltip}
      aria-label={tooltip || code}
      aria-disabled={!isAvailable}
      aria-pressed={state === "selected"}
      onClick={handleClick}
      style={marginRightPx ? { marginRight: marginRightPx } : undefined}
      className={`inline-flex shrink-0 select-none items-center justify-center rounded-[6px] border-0 bg-transparent p-0 transition-transform duration-100 ${
        isAvailable
          ? "cursor-pointer hover:-translate-y-0.5 hover:scale-105 active:translate-y-0 active:scale-95"
          : "cursor-not-allowed"
      } ${state === "selected" ? "ring-2 ring-[#FF4D5E]/40" : ""}`}
    >
      <CinemaSeatIcon
        variant={variant}
        state={state}
        label={code}
        width={width}
        height={height}
      />
    </button>
  );
}

export const CinemaSeatButton = memo(CinemaSeatButtonInner);

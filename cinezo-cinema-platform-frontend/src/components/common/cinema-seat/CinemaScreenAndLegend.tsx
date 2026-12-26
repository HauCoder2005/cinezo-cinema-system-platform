"use client";

import React, { memo, useId } from "react";
import { CinemaSeatIcon } from "./CinemaSeatIcon";
import type { CinemaSeatState, CinemaSeatVariant } from "./types";

function CinemaScreenArcInner({
  label = "MÀN HÌNH CHIẾU",
  maxWidth = 560,
}: {
  label?: string;
  maxWidth?: number;
}) {
  const uid = useId();
  const gradientId = `czScreenGlow-${uid.replace(/:/g, "")}`;

  return (
    <div
      className="mb-6 flex w-full flex-col items-center"
      style={{ maxWidth }}
    >
      <svg
        viewBox="0 0 560 44"
        fill="none"
        className="h-auto w-full overflow-visible"
        aria-hidden="true"
      >
        <defs>
          <linearGradient
            id={gradientId}
            x1="280"
            y1="6"
            x2="280"
            y2="44"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#FF4D5E" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#FF4D5E" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M 24 26 Q 280 -4 536 26 L 516 44 Q 280 18 44 44 Z"
          fill={`url(#${gradientId})`}
        />
        <path
          d="M 24 26 Q 280 -4 536 26"
          stroke="#FF4D5E"
          strokeWidth="3.8"
          strokeLinecap="round"
        />
      </svg>
      <span className="-mt-1.5 text-[11px] font-extrabold uppercase tracking-[0.24em] text-[var(--cz-text-subtle)]">
        {label}
      </span>
    </div>
  );
}

export const CinemaScreenArc = memo(CinemaScreenArcInner);

const BASE_LEGEND_ITEMS: ReadonlyArray<{
  label: string;
  variant: CinemaSeatVariant;
  state: CinemaSeatState;
}> = [
  { label: "Ghế thường", variant: "standard", state: "available" },
  { label: "Ghế VIP", variant: "vip", state: "available" },
  { label: "Ghế đôi", variant: "couple", state: "available" },
  { label: "Đang chọn", variant: "standard", state: "selected" },
  { label: "Đang giữ", variant: "standard", state: "held" },
  { label: "Đã bán", variant: "standard", state: "sold" },
];

function CinemaSeatLegendInner({ showCouple = true }: { showCouple?: boolean }) {
  const items = showCouple
    ? BASE_LEGEND_ITEMS
    : BASE_LEGEND_ITEMS.filter((i) => i.variant !== "couple");

  return (
    <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2.5 sm:gap-x-6">
      {items.map((item) => (
        <div key={item.label} className="inline-flex items-center gap-1.5">
          <CinemaSeatIcon
            variant={item.variant}
            state={item.state}
            width={item.variant === "couple" ? 34 : 22}
            height={20}
          />
          <span className="whitespace-nowrap text-xs font-bold text-[var(--cz-text-muted)]">
            {item.label}
          </span>
        </div>
      ))}
    </div>
  );
}

export const CinemaSeatLegend = memo(CinemaSeatLegendInner);

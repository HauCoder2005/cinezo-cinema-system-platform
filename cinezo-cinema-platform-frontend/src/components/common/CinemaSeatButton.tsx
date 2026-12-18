"use client";

import React, { useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import type { ISeat, SeatRow } from "@/types/data/seat/type";

export type CinemaSeatVariant = "standard" | "vip" | "couple";
export type CinemaSeatState = "available" | "selected" | "sold" | "held";

export function isSeatAvailable(seat: Pick<ISeat, "status">): boolean {
  return String(seat.status ?? "").trim().toUpperCase() === "AVAILABLE";
}

interface SeatPalette {
  backFill: string;
  seatFill: string;
  stroke: string;
  textColor: string;
  accentBar?: string;
  glow?: string;
  dashed?: boolean;
}

function getSeatPalette(
  variant: CinemaSeatVariant,
  state: CinemaSeatState,
): SeatPalette {
  if (state === "sold") {
    return {
      backFill: "var(--cz-seat-sold-bg)",
      seatFill: "var(--cz-seat-sold-cushion)",
      stroke: "var(--cz-seat-sold-stroke)",
      textColor: "var(--cz-seat-sold-text)",
    };
  }

  if (state === "held") {
    return {
      backFill: "var(--cz-seat-held-bg)",
      seatFill: "var(--cz-seat-held-cushion)",
      stroke: "var(--cz-seat-held-stroke)",
      textColor: "var(--cz-seat-held-text)",
      dashed: true,
    };
  }

  if (state === "selected") {
    return {
      backFill: "var(--cz-seat-selected-bg)",
      seatFill: "var(--cz-seat-selected-cushion)",
      stroke: "var(--cz-seat-selected-stroke)",
      textColor: "var(--cz-seat-selected-text)",
      accentBar: "rgba(255, 255, 255, 0.72)",
      glow: "0 4px 12px rgba(255, 77, 94, 0.42)",
    };
  }

  if (variant === "couple") {
    return {
      backFill: "var(--cz-seat-couple-bg)",
      seatFill: "var(--cz-seat-couple-cushion)",
      stroke: "var(--cz-seat-couple-stroke)",
      textColor: "var(--cz-seat-couple-text)",
    };
  }

  if (variant === "vip") {
    return {
      backFill: "var(--cz-seat-vip-bg)",
      seatFill: "var(--cz-seat-vip-cushion)",
      stroke: "var(--cz-seat-vip-stroke)",
      textColor: "var(--cz-seat-vip-text)",
      accentBar: "var(--cz-seat-vip-stroke)",
    };
  }

  return {
    backFill: "var(--cz-seat-std-bg)",
    seatFill: "var(--cz-seat-std-cushion)",
    stroke: "var(--cz-seat-std-stroke)",
    textColor: "var(--cz-seat-std-text)",
  };
}

export interface CinemaSeatButtonProps {
  code: string;
  variant?: CinemaSeatVariant;
  state?: CinemaSeatState;
  tooltip?: string;
  onClick?: () => void;
  size?: "sm" | "md";
  /** Explicit pixel override computed by responsive auditorium auto-fit */
  customWidth?: number;
  customHeight?: number;
}

export function CinemaSeatIcon({
  variant = "standard",
  state = "available",
  label,
  width,
  height,
}: {
  variant?: CinemaSeatVariant;
  state?: CinemaSeatState;
  label?: string;
  width: number;
  height: number;
}) {
  const palette = getSeatPalette(variant, state);
  const isCouple = variant === "couple";
  const isSold = state === "sold";
  const isHeld = state === "held";
  const isUnavailable = isSold || isHeld;
  const dashArray = palette.dashed ? "3 2.2" : undefined;

  if (isCouple) {
    return (
      <svg
        width={width}
        height={height}
        viewBox="0 0 72 40"
        fill="none"
        aria-hidden="true"
        style={{
          display: "block",
          opacity: isSold ? 0.85 : isHeld ? 0.92 : 1,
          filter: palette.glow ? `drop-shadow(${palette.glow})` : undefined,
        }}
      >
        {/* Twin-contour loveseat backrest */}
        <path
          d="M8.5 23.5V10.5C8.5 6.4 11.8 3.5 16 3.5H30.5C33.3 3.5 35.1 4.7 36 6.4C36.9 4.7 38.7 3.5 41.5 3.5H56C60.2 3.5 63.5 6.4 63.5 10.5V23.5"
          fill={palette.backFill}
          stroke={palette.stroke}
          strokeWidth="1.75"
          strokeDasharray={dashArray}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Integrated bolsters & plush seat cushion */}
        <path
          d="M5.5 18.5C3.6 18.5 2.5 19.8 2.5 21.8V30.5C2.5 33.5 4.8 36 8 36H64C67.2 36 69.5 33.5 69.5 30.5V21.8C69.5 19.8 68.4 18.5 66.5 18.5C64.8 18.5 63.5 19.8 63.5 21.6V26.2H8.5V21.6C8.5 19.8 7.2 18.5 5.5 18.5Z"
          fill={palette.seatFill}
          stroke={palette.stroke}
          strokeWidth="1.75"
          strokeDasharray={dashArray}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Center cushion seam */}
        <line
          x1="36"
          y1="26.5"
          x2="36"
          y2="35.5"
          stroke={palette.stroke}
          strokeWidth="1.25"
          strokeOpacity="0.45"
        />
        {isSold ? (
          <path
            d="M31 11.2L41 21.2M41 11.2L31 21.2"
            stroke={palette.textColor}
            strokeWidth="2.1"
            strokeLinecap="round"
          />
        ) : isHeld ? (
          <g stroke={palette.textColor} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="36" cy="16.2" r="5" fill="none" />
            <path d="M36 13.7V16.4L37.8 17.4" />
          </g>
        ) : (
          label && (
            <text
              x="36"
              y="19.5"
              textAnchor="middle"
              fill={palette.textColor}
              fontSize="11"
              fontWeight="800"
              fontFamily="var(--font-mono), ui-monospace, monospace"
            >
              {label}
            </text>
          )
        )}
      </svg>
    );
  }

  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 44 40"
      fill="none"
      aria-hidden="true"
      style={{
        display: "block",
        opacity: isSold ? 0.85 : isHeld ? 0.92 : 1,
        filter: palette.glow ? `drop-shadow(${palette.glow})` : undefined,
      }}
    >
      {/* Sculpted cinema backrest */}
      <path
        d="M8 23.5V10.5C8 6.4 11.2 3.5 15.2 3.5H28.8C32.8 3.5 36 6.4 36 10.5V23.5"
        fill={palette.backFill}
        stroke={palette.stroke}
        strokeWidth="1.75"
        strokeDasharray={dashArray}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* VIP top headrest accent trim */}
      {palette.accentBar && !isUnavailable && (
        <line
          x1="15.5"
          y1="7"
          x2="28.5"
          y2="7"
          stroke={palette.accentBar}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      )}
      {/* Integrated armrests + base cushion */}
      <path
        d="M5.2 18.5C3.5 18.5 2.5 19.8 2.5 21.8V30.5C2.5 33.5 4.8 36 8 36H36C39.2 36 41.5 33.5 41.5 30.5V21.8C41.5 19.8 40.5 18.5 38.8 18.5C37.2 18.5 36 19.8 36 21.6V26.2H8V21.6C8 19.8 6.8 18.5 5.2 18.5Z"
        fill={palette.seatFill}
        stroke={palette.stroke}
        strokeWidth="1.75"
        strokeDasharray={dashArray}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {isSold ? (
        <path
          d="M17.2 11.4L26.8 21M26.8 11.4L17.2 21"
          stroke={palette.textColor}
          strokeWidth="2.1"
          strokeLinecap="round"
        />
      ) : isHeld ? (
        <g stroke={palette.textColor} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="22" cy="16.2" r="4.8" fill="none" />
          <path d="M22 13.8V16.4L23.7 17.3" />
        </g>
      ) : (
        label && (
          <text
            x="22"
            y="19.6"
            textAnchor="middle"
            fill={palette.textColor}
            fontSize={label.length > 3 ? "9.5" : "10.8"}
            fontWeight="800"
            fontFamily="var(--font-mono), ui-monospace, monospace"
          >
            {label}
          </text>
        )
      )}
    </svg>
  );
}

export function CinemaSeatButton({
  code,
  variant = "standard",
  state = "available",
  tooltip,
  onClick,
  size = "md",
  customWidth,
  customHeight,
}: CinemaSeatButtonProps) {
  const isAvailable = state === "available" || state === "selected";
  const isCouple = variant === "couple";
  const width =
    customWidth ?? (size === "sm" ? (isCouple ? 54 : 36) : isCouple ? 62 : 42);
  const height = customHeight ?? (size === "sm" ? 33 : 38);

  return (
    <Box
      component="button"
      type="button"
      disabled={!isAvailable}
      tabIndex={isAvailable ? 0 : -1}
      title={tooltip}
      aria-label={tooltip || code}
      aria-disabled={!isAvailable}
      aria-pressed={state === "selected"}
      onClick={
        isAvailable && onClick
          ? (e: React.MouseEvent<HTMLButtonElement>) => {
              e.preventDefault();
              onClick();
            }
          : undefined
      }
      sx={{
        p: 0,
        border: "none",
        background: "transparent",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
        userSelect: "none",
        borderRadius: "6px",
        cursor: isAvailable ? "pointer" : "not-allowed",
        transition: "transform 130ms ease, opacity 130ms ease",
        "&:disabled": {
          cursor: "not-allowed",
          transform: "none",
        },
        "&:hover": isAvailable
          ? {
              transform: "translateY(-2px) scale(1.06)",
            }
          : {
              transform: "none",
            },
        "&:active": isAvailable
          ? {
              transform: "translateY(0) scale(0.96)",
            }
          : {
              transform: "none",
            },
      }}
    >
      <CinemaSeatIcon
        variant={variant}
        state={state}
        label={code}
        width={width}
        height={height}
      />
    </Box>
  );
}

export function CinemaScreenArc({
  label = "MÀN HÌNH CHIẾU",
  maxWidth = 560,
}: {
  label?: string;
  maxWidth?: number;
}) {
  const uid = useId();
  const gradientId = `czScreenGlow-${uid.replace(/:/g, "")}`;

  return (
    <Box
      sx={{
        width: "100%",
        maxWidth,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        mb: 3,
      }}
    >
      <svg
        viewBox="0 0 560 44"
        fill="none"
        style={{ width: "100%", height: "auto", overflow: "visible" }}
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
      <Typography
        variant="caption"
        sx={{
          mt: -0.75,
          fontWeight: 800,
          fontSize: "0.7rem",
          letterSpacing: "0.24em",
          color: "var(--cz-text-subtle)",
          textTransform: "uppercase",
        }}
      >
        {label}
      </Typography>
    </Box>
  );
}

export function CinemaSeatLegend({ showCouple = true }: { showCouple?: boolean }) {
  const items: Array<{
    label: string;
    variant: CinemaSeatVariant;
    state: CinemaSeatState;
  }> = [
    { label: "Ghế thường", variant: "standard", state: "available" },
    { label: "Ghế VIP", variant: "vip", state: "available" },
    ...(showCouple
      ? [{ label: "Ghế đôi", variant: "couple" as const, state: "available" as const }]
      : []),
    { label: "Đang chọn", variant: "standard", state: "selected" },
    { label: "Đang giữ", variant: "standard", state: "held" },
    { label: "Đã bán", variant: "standard", state: "sold" },
  ];

  return (
    <Box
      sx={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "center",
        gap: { xs: 1.5, sm: 2.5 },
      }}
    >
      {items.map((item) => (
        <Box
          key={item.label}
          sx={{ display: "inline-flex", alignItems: "center", gap: 0.75 }}
        >
          <CinemaSeatIcon
            variant={item.variant}
            state={item.state}
            width={item.variant === "couple" ? 34 : 22}
            height={20}
          />
          <Typography
            variant="caption"
            sx={{ fontWeight: 700, color: "var(--cz-text-muted)", whiteSpace: "nowrap" }}
          >
            {item.label}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}

function resolveSeatVariant(type?: string): CinemaSeatVariant {
  const upper = String(type ?? "").toUpperCase();
  if (upper === "COUPLE") return "couple";
  if (upper === "VIP") return "vip";
  return "standard";
}

function resolveSeatState(seat: ISeat, isSelected: boolean): CinemaSeatState {
  if (!isSeatAvailable(seat)) {
    const status = String(seat.status ?? "").trim().toUpperCase();
    return status === "HELD" ? "held" : "sold";
  }
  return isSelected ? "selected" : "available";
}

export interface CinemaAuditoriumMapProps {
  rows: SeatRow[];
  selectedSeats: string[];
  onToggleSeat: (_seatCode: string) => void;
  seatSize?: "sm" | "md";
}

interface AuditoriumMetrics {
  stdW: number;
  cplW: number;
  seatH: number;
  gapPx: number;
  aislePx: number;
  labelW: number;
  rowGapPx: number;
  needsScroll: boolean;
  contentWidth: number;
}

/**
 * Shared cinema auditorium layout with ResizeObserver-powered responsive auto-fit.
 * Fits every standard, VIP, and Sweetbox/Couple row cleanly inside desktop containers
 * with zero horizontal clipping, unified screen-to-grid alignment, and graceful
 * centered horizontal scrolling on narrow mobile viewports.
 */
export function CinemaAuditoriumMap({
  rows,
  selectedSeats,
  onToggleSeat,
  seatSize = "md",
}: CinemaAuditoriumMapProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState<number>(0);

  useLayoutEffect(() => {
    const node = stageRef.current;
    if (!node) return;

    const measure = () => {
      const next = Math.floor(node.getBoundingClientRect().width);
      if (next > 0) {
        setContainerWidth((prev) => (prev === next ? prev : next));
      }
    };

    measure();

    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const { standardRows, coupleRows } = useMemo(() => {
    const std: Array<{ rowLabel: string; seats: ISeat[] }> = [];
    const cpl: Array<{ rowLabel: string; seats: ISeat[] }> = [];

    rows.forEach((row) => {
      const regular = (row.seats ?? []).filter(
        (s) => String(s.type ?? "").toUpperCase() !== "COUPLE",
      );
      const couple = (row.seats ?? []).filter(
        (s) => String(s.type ?? "").toUpperCase() === "COUPLE",
      );

      if (regular.length > 0) std.push({ rowLabel: row.rowLabel, seats: regular });
      if (couple.length > 0) cpl.push({ rowLabel: row.rowLabel, seats: couple });
    });

    return { standardRows: std, coupleRows: cpl };
  }, [rows]);

  const metrics = useMemo<AuditoriumMetrics>(() => {
    const base =
      seatSize === "sm"
        ? { stdW: 36, cplW: 54, seatH: 33, gap: 5, aisle: 16, labelW: 20, rowGap: 8, minScale: 0.72 }
        : { stdW: 42, cplW: 62, seatH: 38, gap: 6, aisle: 20, labelW: 24, rowGap: 10, minScale: 0.66 };

    const computeRowWidth = (
      seatCount: number,
      isCouple: boolean,
      seatW: number,
      gap: number,
      aisle: number,
      labelW: number,
    ) => {
      const hasAisle = isCouple ? seatCount >= 4 : seatCount >= 8;
      return (
        labelW * 2 +
        seatCount * seatW +
        Math.max(0, seatCount + 1) * gap +
        (hasAisle ? aisle : 0)
      );
    };

    let maxNaturalWidth = 320;
    standardRows.forEach((r) => {
      maxNaturalWidth = Math.max(
        maxNaturalWidth,
        computeRowWidth(r.seats.length, false, base.stdW, base.gap, base.aisle, base.labelW),
      );
    });
    coupleRows.forEach((r) => {
      maxNaturalWidth = Math.max(
        maxNaturalWidth,
        computeRowWidth(r.seats.length, true, base.cplW, base.gap, base.aisle, base.labelW),
      );
    });

    const usableWidth = containerWidth > 0 ? Math.max(240, containerWidth - 16) : maxNaturalWidth;
    const idealScale = Math.min(1, usableWidth / maxNaturalWidth);
    const scale = Math.max(base.minScale, idealScale);

    const stdW = Math.max(26, Math.floor(base.stdW * scale));
    const cplW = Math.max(40, Math.floor(base.cplW * scale));
    const seatH = Math.max(24, Math.floor(base.seatH * scale));
    const gapPx = Math.max(3, Math.floor(base.gap * scale));
    const aislePx = Math.max(10, Math.floor(base.aisle * scale));
    const labelW = Math.max(16, Math.floor(base.labelW * scale));
    const rowGapPx = Math.max(6, Math.floor(base.rowGap * scale));

    let contentWidth = 280;
    standardRows.forEach((r) => {
      contentWidth = Math.max(
        contentWidth,
        computeRowWidth(r.seats.length, false, stdW, gapPx, aislePx, labelW),
      );
    });
    coupleRows.forEach((r) => {
      contentWidth = Math.max(
        contentWidth,
        computeRowWidth(r.seats.length, true, cplW, gapPx, aislePx, labelW),
      );
    });

    const needsScroll = containerWidth > 0 && contentWidth > usableWidth + 2;

    return {
      stdW,
      cplW,
      seatH,
      gapPx,
      aislePx,
      labelW,
      rowGapPx,
      needsScroll,
      contentWidth,
    };
  }, [seatSize, standardRows, coupleRows, containerWidth]);

  const screenMaxWidth = Math.min(560, Math.max(300, metrics.contentWidth - metrics.labelW * 2));

  return (
    <Box
      ref={stageRef}
      sx={{
        width: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
      }}
    >
      {/* Auditorium seating area — unified screen + rows coordinate system */}
      <Box
        sx={{
          width: "100%",
          overflowX: metrics.needsScroll ? "auto" : "visible",
          pb: metrics.needsScroll ? 1.5 : 0.5,
          display: "flex",
          justifyContent: metrics.needsScroll ? "flex-start" : "center",
          scrollbarWidth: "thin",
        }}
      >
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            width: metrics.needsScroll ? "max-content" : "100%",
            mx: "auto",
            px: 1,
          }}
        >
          <CinemaScreenArc maxWidth={screenMaxWidth} />

          <Box
            sx={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: `${metrics.rowGapPx}px`,
            }}
          >
            {/* Standard & VIP rows with center walkway aisle */}
            {standardRows.map((row, rowIndex) => {
              const aisleAfterIndex =
                row.seats.length >= 8 ? Math.floor(row.seats.length / 2) - 1 : -1;

              return (
                <Box
                  key={`std-${row.rowLabel}-${rowIndex}`}
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: `${metrics.gapPx}px`,
                  }}
                >
                  <Typography
                    variant="caption"
                    sx={{
                      width: metrics.labelW,
                      flexShrink: 0,
                      textAlign: "center",
                      fontWeight: 800,
                      fontSize: "0.72rem",
                      color: "var(--cz-text-subtle)",
                      userSelect: "none",
                    }}
                  >
                    {row.rowLabel}
                  </Typography>

                  {row.seats.map((seat, seatIdx) => {
                    const seatCode = seat.code || `${row.rowLabel}${seat.number}`;
                    const isSelected = selectedSeats.includes(seatCode);
                    const variant = resolveSeatVariant(seat.type);
                    const state = resolveSeatState(seat, isSelected);
                    const isAvailable = state === "available" || state === "selected";
                    const tooltip = isAvailable
                      ? `${seatCode} (${variant.toUpperCase()}) · ${(seat.price ?? 0).toLocaleString("vi-VN")}đ`
                      : `${seatCode} (${state === "held" ? "Đang giữ" : "Đã bán"})`;

                    return (
                      <Box
                        key={seat.id}
                        sx={{
                          display: "inline-flex",
                          mr: seatIdx === aisleAfterIndex ? `${metrics.aislePx}px` : 0,
                        }}
                      >
                        <CinemaSeatButton
                          code={seatCode}
                          variant={variant}
                          state={state}
                          tooltip={tooltip}
                          size={seatSize}
                          customWidth={metrics.stdW}
                          customHeight={metrics.seatH}
                          onClick={
                            isAvailable ? () => onToggleSeat(seatCode) : undefined
                          }
                        />
                      </Box>
                    );
                  })}

                  <Typography
                    variant="caption"
                    sx={{
                      width: metrics.labelW,
                      flexShrink: 0,
                      textAlign: "center",
                      fontWeight: 800,
                      fontSize: "0.72rem",
                      color: "var(--cz-text-subtle)",
                      userSelect: "none",
                    }}
                  >
                    {row.rowLabel}
                  </Typography>
                </Box>
              );
            })}

            {/* Dedicated Couple / Sweetbox back rows with balanced center aisle */}
            {coupleRows.length > 0 && (
              <Box
                sx={{
                  mt: 1.25,
                  pt: 1.5,
                  borderTop: "1px dashed var(--cz-border)",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: `${metrics.rowGapPx}px`,
                  width: "100%",
                }}
              >
                {coupleRows.map((row, rowIndex) => {
                  const coupleAisleAfter =
                    row.seats.length >= 4
                      ? Math.floor(row.seats.length / 2) - 1
                      : -1;

                  return (
                    <Box
                      key={`cpl-${row.rowLabel}-${rowIndex}`}
                      sx={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: `${metrics.gapPx}px`,
                      }}
                    >
                      <Typography
                        variant="caption"
                        sx={{
                          width: metrics.labelW,
                          flexShrink: 0,
                          textAlign: "center",
                          fontWeight: 800,
                          fontSize: "0.72rem",
                          color: "var(--cz-seat-couple-stroke)",
                          userSelect: "none",
                        }}
                      >
                        {row.rowLabel}
                      </Typography>

                      {row.seats.map((seat, seatIdx) => {
                        const seatCode =
                          seat.code || `${row.rowLabel}${seat.number}`;
                        const isSelected = selectedSeats.includes(seatCode);
                        const state = resolveSeatState(seat, isSelected);
                        const isAvailable =
                          state === "available" || state === "selected";
                        const tooltip = isAvailable
                          ? `${seatCode} (GHẾ ĐÔI) · ${(seat.price ?? 0).toLocaleString("vi-VN")}đ`
                          : `${seatCode} (${state === "held" ? "Đang giữ" : "Đã bán"})`;

                        return (
                          <Box
                            key={seat.id}
                            sx={{
                              display: "inline-flex",
                              mr:
                                seatIdx === coupleAisleAfter
                                  ? `${metrics.aislePx}px`
                                  : 0,
                            }}
                          >
                            <CinemaSeatButton
                              code={seatCode}
                              variant="couple"
                              state={state}
                              tooltip={tooltip}
                              size={seatSize}
                              customWidth={metrics.cplW}
                              customHeight={metrics.seatH}
                              onClick={
                                isAvailable
                                  ? () => onToggleSeat(seatCode)
                                  : undefined
                              }
                            />
                          </Box>
                        );
                      })}

                      <Typography
                        variant="caption"
                        sx={{
                          width: metrics.labelW,
                          flexShrink: 0,
                          textAlign: "center",
                          fontWeight: 800,
                          fontSize: "0.72rem",
                          color: "var(--cz-seat-couple-stroke)",
                          userSelect: "none",
                        }}
                      >
                        {row.rowLabel}
                      </Typography>
                    </Box>
                  );
                })}
              </Box>
            )}
          </Box>
        </Box>
      </Box>

      {metrics.needsScroll && (
        <Typography
          variant="caption"
          sx={{
            mt: 0.75,
            fontSize: "0.7rem",
            fontWeight: 600,
            color: "var(--cz-text-subtle)",
          }}
        >
          Vuốt ngang để xem toàn bộ sơ đồ ghế
        </Typography>
      )}

      {/* Matching Cinema Seat SVG Legend */}
      <Box
        sx={{
          mt: 2.25,
          pt: 2,
          width: "100%",
          borderTop: "1px solid var(--cz-border)",
        }}
      >
        <CinemaSeatLegend showCouple={coupleRows.length > 0} />
      </Box>
    </Box>
  );
}

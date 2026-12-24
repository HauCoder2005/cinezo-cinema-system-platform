"use client";

import React, { memo, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ISeat, SeatRow } from "@/types/data/seat/type";
import { CinemaSeatButton } from "./CinemaSeatButton";
import { CinemaScreenArc, CinemaSeatLegend } from "./CinemaScreenAndLegend";
import { resolveSeatState, resolveSeatVariant } from "./types";

const PRICE_FORMATTER = new Intl.NumberFormat("vi-VN");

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

interface SeatRowStripProps {
  rowLabel: string;
  seats: ISeat[];
  isCoupleRow: boolean;
  selectedSet: ReadonlySet<string>;
  onToggleSeat: (_seatCode: string) => void;
  seatSize: "sm" | "md";
  seatWidth: number;
  seatHeight: number;
  gapPx: number;
  aislePx: number;
  labelW: number;
}

const SeatRowStrip = memo(function SeatRowStrip({
  rowLabel,
  seats,
  isCoupleRow,
  selectedSet,
  onToggleSeat,
  seatSize,
  seatWidth,
  seatHeight,
  gapPx,
  aislePx,
  labelW,
}: SeatRowStripProps) {
  const aisleAfterIndex = isCoupleRow
    ? seats.length >= 4
      ? Math.floor(seats.length / 2) - 1
      : -1
    : seats.length >= 8
      ? Math.floor(seats.length / 2) - 1
      : -1;

  const labelStyle: React.CSSProperties = {
    width: labelW,
    color: isCoupleRow ? "var(--cz-seat-couple-stroke)" : "var(--cz-text-subtle)",
  };

  return (
    <div
      className="flex items-center justify-center"
      style={{ gap: gapPx }}
    >
      <span
        style={labelStyle}
        className="shrink-0 select-none text-center text-[11px] font-extrabold"
      >
        {rowLabel}
      </span>

      {seats.map((seat, seatIdx) => {
        const seatCode = seat.code || `${rowLabel}${seat.number}`;
        const isSelected = selectedSet.has(seatCode);
        const variant = isCoupleRow ? "couple" : resolveSeatVariant(seat.type);
        const state = resolveSeatState(seat, isSelected);
        const isAvailable = state === "available" || state === "selected";
        const variantLabel = isCoupleRow ? "GHẾ ĐÔI" : variant.toUpperCase();
        const tooltip = isAvailable
          ? `${seatCode} (${variantLabel}) · ${PRICE_FORMATTER.format(seat.price ?? 0)}đ`
          : `${seatCode} (${state === "held" ? "Đang giữ" : "Đã bán"})`;

        return (
          <CinemaSeatButton
            key={seat.id}
            code={seatCode}
            variant={variant}
            state={state}
            tooltip={tooltip}
            size={seatSize}
            customWidth={seatWidth}
            customHeight={seatHeight}
            marginRightPx={seatIdx === aisleAfterIndex ? aislePx : 0}
            onToggle={isAvailable ? onToggleSeat : undefined}
          />
        );
      })}

      <span
        style={labelStyle}
        className="shrink-0 select-none text-center text-[11px] font-extrabold"
      >
        {rowLabel}
      </span>
    </div>
  );
});

/**
 * Shared cinema auditorium layout with ResizeObserver-powered responsive auto-fit.
 * Uses pure HTML/CSS + React.memo leaf buttons so selecting seats never triggers
 * Emotion CSS-in-JS recalculations across 150+ seats.
 */
function CinemaAuditoriumMapInner({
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

  const selectedSet = useMemo(() => new Set(selectedSeats), [selectedSeats]);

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
    <div ref={stageRef} className="flex w-full flex-col items-center">
      <div
        className={`flex w-full ${
          metrics.needsScroll
            ? "justify-start overflow-x-auto pb-3"
            : "justify-center overflow-x-visible pb-1"
        }`}
        style={{ scrollbarWidth: "thin" }}
      >
        <div
          className={`mx-auto flex flex-col items-center px-2 ${
            metrics.needsScroll ? "w-max" : "w-full"
          }`}
        >
          <CinemaScreenArc maxWidth={screenMaxWidth} />

          <div
            className="flex flex-col items-center"
            style={{ gap: metrics.rowGapPx }}
          >
            {standardRows.map((row, rowIndex) => (
              <SeatRowStrip
                key={`std-${row.rowLabel}-${rowIndex}`}
                rowLabel={row.rowLabel}
                seats={row.seats}
                isCoupleRow={false}
                selectedSet={selectedSet}
                onToggleSeat={onToggleSeat}
                seatSize={seatSize}
                seatWidth={metrics.stdW}
                seatHeight={metrics.seatH}
                gapPx={metrics.gapPx}
                aislePx={metrics.aislePx}
                labelW={metrics.labelW}
              />
            ))}

            {coupleRows.length > 0 && (
              <div
                className="mt-2.5 flex w-full flex-col items-center border-t border-dashed border-[var(--cz-border)] pt-3"
                style={{ gap: metrics.rowGapPx }}
              >
                {coupleRows.map((row, rowIndex) => (
                  <SeatRowStrip
                    key={`cpl-${row.rowLabel}-${rowIndex}`}
                    rowLabel={row.rowLabel}
                    seats={row.seats}
                    isCoupleRow
                    selectedSet={selectedSet}
                    onToggleSeat={onToggleSeat}
                    seatSize={seatSize}
                    seatWidth={metrics.cplW}
                    seatHeight={metrics.seatH}
                    gapPx={metrics.gapPx}
                    aislePx={metrics.aislePx}
                    labelW={metrics.labelW}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {metrics.needsScroll && (
        <span className="mt-1.5 text-[11px] font-semibold text-[var(--cz-text-subtle)]">
          Vuốt ngang để xem toàn bộ sơ đồ ghế
        </span>
      )}

      <div className="mt-4.5 w-full border-t border-[var(--cz-border)] pt-4">
        <CinemaSeatLegend showCouple={coupleRows.length > 0} />
      </div>
    </div>
  );
}

export const CinemaAuditoriumMap = memo(CinemaAuditoriumMapInner);

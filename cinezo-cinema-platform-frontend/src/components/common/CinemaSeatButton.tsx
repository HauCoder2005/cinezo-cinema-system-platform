"use client";

import React, { useMemo } from "react";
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
  if (state === "sold" || state === "held") {
    return {
      backFill: "rgba(113, 113, 122, 0.08)",
      seatFill: "rgba(113, 113, 122, 0.14)",
      stroke: "rgba(113, 113, 122, 0.58)",
      textColor: "rgba(161, 161, 170, 0.72)",
      dashed: true,
    };
  }

  if (state === "selected") {
    return {
      backFill: "#FF4D5E",
      seatFill: "#E13748",
      stroke: "#FF8591",
      textColor: "#FFFFFF",
      accentBar: "rgba(255, 255, 255, 0.75)",
      glow: "0 0 12px rgba(255, 77, 94, 0.55)",
    };
  }

  if (variant === "couple") {
    return {
      backFill: "rgba(236, 72, 153, 0.16)",
      seatFill: "rgba(236, 72, 153, 0.28)",
      stroke: "#EC4899",
      textColor: "#F9A8D4",
    };
  }

  if (variant === "vip") {
    return {
      backFill: "rgba(245, 158, 11, 0.16)",
      seatFill: "rgba(245, 158, 11, 0.28)",
      stroke: "#F59E0B",
      textColor: "#FCD34D",
      accentBar: "#F59E0B",
    };
  }

  return {
    backFill: "rgba(148, 163, 184, 0.14)",
    seatFill: "rgba(148, 163, 184, 0.26)",
    stroke: "#94A3B8",
    textColor: "var(--cz-text)",
  };
}

export interface CinemaSeatButtonProps {
  code: string;
  variant?: CinemaSeatVariant;
  state?: CinemaSeatState;
  tooltip?: string;
  onClick?: () => void;
  size?: "sm" | "md";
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
  const isUnavailable = state === "sold" || state === "held";
  const iconOpacity = state === "sold" ? 0.24 : state === "held" ? 0.34 : 1;
  const dashArray = palette.dashed ? "3 2.5" : undefined;

  if (isCouple) {
    return (
      <svg
        width={width}
        height={height}
        viewBox="0 0 76 42"
        fill="none"
        aria-hidden="true"
        style={{
          opacity: iconOpacity,
          filter: isUnavailable
            ? "grayscale(1)"
            : palette.glow
              ? `drop-shadow(${palette.glow})`
              : undefined,
        }}
      >
        {/* Twin-arch loveseat backrest */}
        <path
          d="M10 21V11C10 6.5 13.5 3.5 18 3.5H32C35.2 3.5 37.2 5 38 6.8C38.8 5 40.8 3.5 44 3.5H58C62.5 3.5 66 6.5 66 11V21"
          fill={palette.backFill}
          stroke={palette.stroke}
          strokeWidth="1.9"
          strokeDasharray={dashArray}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Sofa armrests & plush seat base */}
        <path
          d="M6.5 17.5C4.5 17.5 3 19 3 21V29C3 31.8 5.2 34 8 34H68C70.8 34 73 31.8 73 29V21C73 19 71.5 17.5 69.5 17.5C67.5 17.5 66 19 66 21V24.5H10V21C10 19 8.5 17.5 6.5 17.5Z"
          fill={palette.seatFill}
          stroke={palette.stroke}
          strokeWidth="1.9"
          strokeDasharray={dashArray}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Center seam */}
        <line
          x1="38"
          y1="24.5"
          x2="38"
          y2="34"
          stroke={palette.stroke}
          strokeWidth="1.2"
          strokeOpacity="0.45"
        />
        {/* Sofa feet */}
        <path
          d="M11 34V38.5M65 34V38.5"
          stroke={palette.stroke}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        {isUnavailable ? (
          <path
            d="M32.5 11.5L43.5 21.5M43.5 11.5L32.5 21.5"
            stroke={palette.textColor}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        ) : (
          label && (
            <text
              x="38"
              y="18"
              textAnchor="middle"
              fill={palette.textColor}
              fontSize="10.5"
              fontWeight="800"
              fontFamily="var(--font-mono), monospace"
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
      viewBox="0 0 46 42"
      fill="none"
      aria-hidden="true"
      style={{
        opacity: iconOpacity,
        filter: isUnavailable
          ? "grayscale(1)"
          : palette.glow
            ? `drop-shadow(${palette.glow})`
            : undefined,
      }}
    >
      {/* Sculpted armchair backrest */}
      <path
        d="M10 22V10.5C10 6.4 13.4 3.5 17.5 3.5H28.5C32.6 3.5 36 6.4 36 10.5V22"
        fill={palette.backFill}
        stroke={palette.stroke}
        strokeWidth="1.9"
        strokeDasharray={dashArray}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* VIP subtle crown highlight */}
      {palette.accentBar && !isUnavailable && (
        <line
          x1="17"
          y1="7"
          x2="29"
          y2="7"
          stroke={palette.accentBar}
          strokeWidth="2"
          strokeLinecap="round"
        />
      )}
      {/* Curved side armrests + seat cushion */}
      <path
        d="M6.5 17.5C4.5 17.5 3 19 3 21V29C3 31.8 5.2 34 8 34H38C40.8 34 43 31.8 43 29V21C43 19 41.5 17.5 39.5 17.5C37.5 17.5 36 19 36 21V24.5H10V21C10 19 8.5 17.5 6.5 17.5Z"
        fill={palette.seatFill}
        stroke={palette.stroke}
        strokeWidth="1.9"
        strokeDasharray={dashArray}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Chair feet */}
      <path
        d="M11 34V38.5M35 34V38.5"
        stroke={palette.stroke}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      {isUnavailable ? (
        <path
          d="M18 10.5L28 19.5M28 10.5L18 19.5"
          stroke={palette.textColor}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      ) : (
        label && (
          <text
            x="23"
            y="18.5"
            textAnchor="middle"
            fill={palette.textColor}
            fontSize="10"
            fontWeight="800"
            fontFamily="var(--font-mono), monospace"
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
}: CinemaSeatButtonProps) {
  const isAvailable = state === "available" || state === "selected";
  const isCouple = variant === "couple";
  const width =
    size === "sm" ? (isCouple ? 62 : 38) : isCouple ? 72 : 44;
  const height = size === "sm" ? 34 : 40;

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
        userSelect: "none",
        cursor: isAvailable ? "pointer" : "not-allowed",
        transition: "transform 130ms ease, opacity 130ms ease",
        "&:disabled": {
          cursor: "not-allowed",
          transform: "none",
        },
        "&:hover": isAvailable
          ? {
              transform: "translateY(-2px) scale(1.07)",
            }
          : {
              transform: "none",
            },
        "&:active": isAvailable
          ? {
              transform: "translateY(0) scale(0.97)",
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

export function CinemaScreenArc({ label = "MÀN HÌNH CHIẾU" }: { label?: string }) {
  return (
    <Box
      sx={{
        width: "100%",
        maxWidth: 580,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        mb: 3.5,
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
            id="czScreenGlow"
            x1="280"
            y1="6"
            x2="280"
            y2="44"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#FF4D5E" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#FF4D5E" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M 24 26 Q 280 -4 536 26 L 516 44 Q 280 18 44 44 Z"
          fill="url(#czScreenGlow)"
        />
        <path
          d="M 24 26 Q 280 -4 536 26"
          stroke="#FF4D5E"
          strokeWidth="4"
          strokeLinecap="round"
        />
      </svg>
      <Typography
        variant="caption"
        sx={{
          mt: -1,
          fontWeight: 800,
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
    { label: "Đã bán / Đang giữ", variant: "standard", state: "sold" },
  ];

  return (
    <Box
      sx={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "center",
        gap: { xs: 2, sm: 3 },
      }}
    >
      {items.map((item) => (
        <Box
          key={item.label}
          sx={{ display: "inline-flex", alignItems: "center", gap: 0.9 }}
        >
          <CinemaSeatIcon
            variant={item.variant}
            state={item.state}
            width={item.variant === "couple" ? 38 : 24}
            height={22}
          />
          <Typography
            variant="caption"
            sx={{ fontWeight: 700, color: "var(--cz-text-muted)" }}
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
  onToggleSeat: (seatCode: string) => void;
  seatSize?: "sm" | "md";
}

/**
 * Shared cinema auditorium layout with curved glowing screen, balanced center aisle,
 * dual left/right row indicators, dedicated Sweetbox/Couple back rows, and armchair SVG legend.
 */
export function CinemaAuditoriumMap({
  rows,
  selectedSeats,
  onToggleSeat,
  seatSize = "md",
}: CinemaAuditoriumMapProps) {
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

  return (
    <Box
      sx={{
        width: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
      }}
    >
      <CinemaScreenArc />

      {/* Auditorium seating area */}
      <Box
        sx={{
          width: "100%",
          overflowX: "auto",
          pb: 1.5,
        }}
      >
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: seatSize === "sm" ? 1 : 1.35,
            minWidth: "fit-content",
            mx: "auto",
            px: 1,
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
                  gap: seatSize === "sm" ? 0.75 : 1,
                }}
              >
                <Typography
                  variant="caption"
                  sx={{
                    width: 24,
                    textAlign: "center",
                    fontWeight: 800,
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
                        mr: seatIdx === aisleAfterIndex ? { xs: 2, sm: 3.5 } : 0,
                      }}
                    >
                      <CinemaSeatButton
                        code={seatCode}
                        variant={variant}
                        state={state}
                        tooltip={tooltip}
                        size={seatSize}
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
                    width: 24,
                    textAlign: "center",
                    fontWeight: 800,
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
                mt: 1.75,
                pt: 1.75,
                borderTop: "1px dashed var(--cz-border)",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 1.25,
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
                      gap: seatSize === "sm" ? 0.75 : 1,
                    }}
                  >
                    <Typography
                      variant="caption"
                      sx={{
                        width: 24,
                        textAlign: "center",
                        fontWeight: 800,
                        color: "#F472B6",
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
                                ? { xs: 2, sm: 3.5 }
                                : 0,
                          }}
                        >
                          <CinemaSeatButton
                            code={seatCode}
                            variant="couple"
                            state={state}
                            tooltip={tooltip}
                            size={seatSize}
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
                        width: 24,
                        textAlign: "center",
                        fontWeight: 800,
                        color: "#F472B6",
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

      {/* Matching Armchair SVG Legend */}
      <Box
        sx={{
          mt: 2.5,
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

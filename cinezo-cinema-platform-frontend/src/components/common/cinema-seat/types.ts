import type { ISeat } from "@/types/data/seat/type";

export type CinemaSeatVariant = "standard" | "vip" | "couple";
export type CinemaSeatState = "available" | "selected" | "sold" | "held";

export interface SeatPalette {
  backFill: string;
  seatFill: string;
  stroke: string;
  textColor: string;
  accentBar?: string;
  dashed?: boolean;
}

export function isSeatAvailable(seat: Pick<ISeat, "status">): boolean {
  return String(seat.status ?? "").trim().toUpperCase() === "AVAILABLE";
}

export function resolveSeatVariant(type?: string): CinemaSeatVariant {
  const upper = String(type ?? "").toUpperCase();
  if (upper === "COUPLE") return "couple";
  if (upper === "VIP") return "vip";
  return "standard";
}

export function resolveSeatState(seat: ISeat, isSelected: boolean): CinemaSeatState {
  if (!isSeatAvailable(seat)) {
    const status = String(seat.status ?? "").trim().toUpperCase();
    return status === "HELD" ? "held" : "sold";
  }
  return isSelected ? "selected" : "available";
}

const SEAT_PALETTES: Record<string, SeatPalette> = {
  sold: {
    backFill: "var(--cz-seat-sold-bg)",
    seatFill: "var(--cz-seat-sold-cushion)",
    stroke: "var(--cz-seat-sold-stroke)",
    textColor: "var(--cz-seat-sold-text)",
  },
  held: {
    backFill: "var(--cz-seat-held-bg)",
    seatFill: "var(--cz-seat-held-cushion)",
    stroke: "var(--cz-seat-held-stroke)",
    textColor: "var(--cz-seat-held-text)",
    dashed: true,
  },
  selected: {
    backFill: "var(--cz-seat-selected-bg)",
    seatFill: "var(--cz-seat-selected-cushion)",
    stroke: "var(--cz-seat-selected-stroke)",
    textColor: "var(--cz-seat-selected-text)",
    accentBar: "rgba(255, 255, 255, 0.72)",
  },
  couple: {
    backFill: "var(--cz-seat-couple-bg)",
    seatFill: "var(--cz-seat-couple-cushion)",
    stroke: "var(--cz-seat-couple-stroke)",
    textColor: "var(--cz-seat-couple-text)",
  },
  vip: {
    backFill: "var(--cz-seat-vip-bg)",
    seatFill: "var(--cz-seat-vip-cushion)",
    stroke: "var(--cz-seat-vip-stroke)",
    textColor: "var(--cz-seat-vip-text)",
    accentBar: "var(--cz-seat-vip-stroke)",
  },
  standard: {
    backFill: "var(--cz-seat-std-bg)",
    seatFill: "var(--cz-seat-std-cushion)",
    stroke: "var(--cz-seat-std-stroke)",
    textColor: "var(--cz-seat-std-text)",
  },
};

export function getSeatPalette(
  variant: CinemaSeatVariant,
  state: CinemaSeatState,
): SeatPalette {
  if (state !== "available") return SEAT_PALETTES[state];
  return SEAT_PALETTES[variant] ?? SEAT_PALETTES.standard;
}

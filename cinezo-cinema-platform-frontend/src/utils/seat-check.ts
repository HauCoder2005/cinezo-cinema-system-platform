import type { SeatRow } from "@/types/data/seat/type";

export interface ISeatValidationResult {
  valid: boolean;
  message?: string;
}

interface INormalizedSeat {
  id: string;
  available: boolean;
}

function countAvailableLeft(seats: INormalizedSeat[], startIndex: number): number {
  let count = 0;
  for (let i = startIndex - 1; i >= 0; i--) {
    if (!seats[i].available) break;
    count++;
  }
  return count;
}

function countAvailableRight(seats: INormalizedSeat[], startIndex: number): number {
  let count = 0;
  for (let i = startIndex + 1; i < seats.length; i++) {
    if (!seats[i].available) break;
    count++;
  }
  return count;
}

export function validateSeatRules(
  seatMap: SeatRow[],
  selectedSeats: string[],
  isFinalCheck = false,
): ISeatValidationResult {
  const selectedSet = new Set(selectedSeats);

  for (const row of seatMap) {
    // Chỉ lọc ghế thường để áp dụng quy tắc (ghế đôi thường có logic riêng)
    const standardSeats =
      row.seats?.filter((seat) => String(seat.type).toUpperCase() !== "COUPLE") ?? [];
    if (standardSeats.length === 0) continue;

    const seatsInRow: INormalizedSeat[] = standardSeats.map((seat) => ({
      id: seat.code || `${row.rowLabel}${seat.number}`,
      available: String(seat.status).toUpperCase() === "AVAILABLE",
    }));

    const selectedIndices = seatsInRow
      .map((seat, index) => (selectedSet.has(seat.id) ? index : -1))
      .filter((index) => index >= 0);

    if (selectedIndices.length === 0) continue;

    const leftmost = selectedIndices[0];
    const rightmost = selectedIndices[selectedIndices.length - 1];

    // 1. Kiểm tra ghế trống ở giữa các ghế đã chọn
    if (selectedIndices.length > 1) {
      for (let i = leftmost; i <= rightmost; i++) {
        if (seatsInRow[i].available && !selectedSet.has(seatsInRow[i].id)) {
          return {
            valid: false,
            message: `Hàng ${row.rowLabel}: Không được bỏ trống ghế ở giữa các ghế bạn đã chọn.`,
          };
        }
      }
    }

    // 2. Kiểm tra ghế đơn độc hai bên (chỉ áp dụng khi nhấn Tiếp tục)
    if (isFinalCheck) {
      if (leftmost > 0 && countAvailableLeft(seatsInRow, leftmost) === 1) {
        return {
          valid: false,
          message: `Hàng ${row.rowLabel}: Không để lại duy nhất ghế ${seatsInRow[leftmost - 1].id} trống phía bên trái.`,
        };
      }

      if (
        rightmost < seatsInRow.length - 1 &&
        countAvailableRight(seatsInRow, rightmost) === 1
      ) {
        return {
          valid: false,
          message: `Hàng ${row.rowLabel}: Không để lại duy nhất ghế ${seatsInRow[rightmost + 1].id} trống phía bên phải.`,
        };
      }
    }
  }

  return { valid: true };
}

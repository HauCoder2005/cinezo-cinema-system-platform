/* eslint-disable @next/next/no-img-element */
"use client";

import {
  Schedule as ScheduleIcon,
  LocationOn as LocationOnIcon,
  CalendarMonth as CalendarIcon,
  Alarm as AlarmIcon,
  MeetingRoom as RoomIcon,
  EventSeat as SeatIcon,
  Info as InfoIcon,
  Category as CategoryIcon,
  Fastfood as ComboIcon,
} from "@mui/icons-material";
import dayjs from "dayjs";
import { useAppSelector } from "@/store/hooks";
import {
  selectBooking,
  selectSeatPrice,
  selectTotalPrice,
  selectVoucherDiscountAmount,
} from "@/store/selectors";
import type { ISeatMap } from "@/types/data/seat/type";
import { resolveMediaUrl } from "@/utils/media";

export type BookingStep = 1 | 2 | 3;

interface BookingSidebarProps {
  step: BookingStep;
  /** Dữ liệu từ API (step 1). Step 2/3 dùng thông tin từ Redux. */
  seatMapData?: ISeatMap | null;
  actionButton: {
    label: string;
    onClick: () => void;
    disabled?: boolean;
  };
  onBack?: () => void;
}

export default function BookingSidebar({
  step,
  seatMapData,
  actionButton,
}: BookingSidebarProps) {
  const booking = useAppSelector(selectBooking);
  const seatPrice = useAppSelector(selectSeatPrice);
  const totalPrice = useAppSelector(selectTotalPrice);
  const voucherDiscountAmount = useAppSelector(selectVoucherDiscountAmount);

  const hasCombos = step >= 2 && booking.combos.some((c) => c.quantity > 0);

  const rawPosterUrl = seatMapData?.moviePosterUrl || booking.moviePosterUrl;
  const posterUrl = rawPosterUrl ? resolveMediaUrl(rawPosterUrl) : "";
  const movieTitle = seatMapData?.movieTitle ?? booking.movie;
  const genre = seatMapData?.genre ?? booking.genre ?? "";
  const duration = seatMapData?.duration ?? booking.duration;
  const cinemaName = seatMapData?.cinemaName ?? booking.cinema;
  const startTime = seatMapData?.startTime ?? booking.startTime;
  const roomName = seatMapData?.roomName ?? booking.roomName ?? "";
  const seatsDisplay =
    booking.seats.length > 0 ? booking.seats.join(", ") : "—";

  const showTotal = step >= 2;
  const showVoucherDiscount = step >= 2 && voucherDiscountAmount > 0;
  const amount = showTotal ? totalPrice : seatPrice;
  const amountLabel = showTotal ? "Tổng thanh toán" : "Tạm tính";

  return (
    <div className="lg:col-span-4 space-y-5">
      <div className="bg-[var(--cz-window)] border border-[var(--cz-border)] rounded-[var(--cz-radius-window)] overflow-hidden shadow-[var(--cz-shadow-window)]">
        {/* PHẦN TRÊN: THÔNG TIN PHIM */}
        <div className="p-6 bg-[var(--cz-window)]">
          <div className="flex gap-4 mb-6">
            {posterUrl ? (
              <img
                alt="Movie Poster"
                className="w-24 h-36 object-cover rounded-[var(--cz-radius-control)] shadow-md border border-[var(--cz-border)]"
                src={posterUrl}
              />
            ) : (
              <div className="w-24 h-36 rounded-[var(--cz-radius-control)] border border-[var(--cz-border)] bg-[var(--cz-subtle)] flex items-center justify-center text-[var(--cz-text-subtle)] text-xs">
                No poster
              </div>
            )}
            <div className="space-y-1 min-w-0">
              <h2 className="text-xl font-bold uppercase tracking-tight text-[var(--cz-text)] leading-tight">
                {movieTitle}
              </h2>
              {genre && (
                <p className="text-[var(--cz-accent)] font-bold text-sm">{genre}</p>
              )}
              <p className="text-[10px] text-[var(--cz-text-subtle)] font-medium uppercase tracking-wider">
                {movieTitle}
              </p>
            </div>
          </div>

          <div className="border-t border-dashed border-[var(--cz-border-strong)] mb-6" />

          <div className="space-y-4">
            {genre && (
              <div className="flex justify-between items-center gap-3 text-sm">
                <div className="flex items-center gap-3 text-[var(--cz-text-muted)] shrink-0">
                  <CategoryIcon sx={{ fontSize: 20, color: "var(--cz-text-subtle)" }} />
                  <span className="font-medium">Thể loại</span>
                </div>
                <span className="font-semibold text-[var(--cz-text)] text-right">{genre}</span>
              </div>
            )}

            {duration != null && (
              <div className="flex justify-between items-center gap-3 text-sm">
                <div className="flex items-center gap-3 text-[var(--cz-text-muted)] shrink-0">
                  <ScheduleIcon sx={{ fontSize: 20, color: "var(--cz-text-subtle)" }} />
                  <span className="font-medium">Thời lượng</span>
                </div>
                <span className="font-semibold text-[var(--cz-text)] tabular-nums">
                  {duration} phút
                </span>
              </div>
            )}

            {cinemaName && (
              <div className="flex justify-between items-center gap-3 text-sm">
                <div className="flex items-center gap-3 text-[var(--cz-text-muted)] shrink-0">
                  <LocationOnIcon sx={{ fontSize: 20, color: "var(--cz-text-subtle)" }} />
                  <span className="font-medium">Rạp chiếu</span>
                </div>
                <span className="font-semibold text-[var(--cz-text)] text-right">
                  {cinemaName}
                </span>
              </div>
            )}

            {startTime && (
              <>
                <div className="flex justify-between items-center gap-3 text-sm">
                  <div className="flex items-center gap-3 text-[var(--cz-text-muted)] shrink-0">
                    <CalendarIcon sx={{ fontSize: 20, color: "var(--cz-text-subtle)" }} />
                    <span className="font-medium">Ngày chiếu</span>
                  </div>
                  <span className="font-semibold text-[var(--cz-text)] tabular-nums">
                    {dayjs(startTime).format("DD/MM/YYYY")}
                  </span>
                </div>
                <div className="flex justify-between items-center gap-3 text-sm">
                  <div className="flex items-center gap-3 text-[var(--cz-text-muted)] shrink-0">
                    <AlarmIcon sx={{ fontSize: 20, color: "var(--cz-text-subtle)" }} />
                    <span className="font-medium">Giờ chiếu</span>
                  </div>
                  <span className="font-semibold text-[var(--cz-text)] tabular-nums">
                    {dayjs(startTime).format("HH:mm")}
                  </span>
                </div>
              </>
            )}

            {roomName && (
              <div className="flex justify-between items-center gap-3 text-sm">
                <div className="flex items-center gap-3 text-[var(--cz-text-muted)] shrink-0">
                  <RoomIcon sx={{ fontSize: 20, color: "var(--cz-text-subtle)" }} />
                  <span className="font-medium">Phòng chiếu</span>
                </div>
                <span className="font-semibold text-[var(--cz-text)]">{roomName}</span>
              </div>
            )}

            <div className="flex justify-between items-start gap-3 text-sm pt-2">
              <div className="flex items-center gap-3 text-[var(--cz-text-muted)] shrink-0">
                <SeatIcon sx={{ fontSize: 20, color: "var(--cz-text-subtle)" }} />
                <span className="font-medium">Ghế</span>
              </div>
              <span className="font-bold text-[var(--cz-accent)] max-w-[180px] text-right">
                {seatsDisplay}
              </span>
            </div>

            {/* Step 2/3: thêm Combo nếu có */}
            {hasCombos && (
              <div className="border-t border-dashed border-[var(--cz-border-strong)] pt-4 mt-2 space-y-3">
                <div className="flex items-center gap-2 text-[var(--cz-text-muted)] text-sm font-medium mb-2">
                  <ComboIcon sx={{ fontSize: 20, color: "var(--cz-text-subtle)" }} />
                  Combo & Món đi kèm
                </div>
                {booking.combos
                  .filter((c) => c.quantity > 0)
                  .map((combo) => (
                    <div
                      key={combo.id}
                      className="flex justify-between items-center text-sm"
                    >
                      <span className="text-[var(--cz-text-muted)]">
                        {combo.name} x{combo.quantity}
                      </span>
                      <span className="font-semibold text-[var(--cz-text)] tabular-nums">
                        {(combo.price * combo.quantity).toLocaleString("vi-VN")}
                        đ
                      </span>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>

        {/* PHẦN DƯỚI: TỔNG TIỀN + NÚT */}
        <div className="bg-[var(--cz-elevated)] p-6 border-t border-[var(--cz-border)]">
          {showVoucherDiscount && (
            <div className="flex justify-between items-center mb-3 text-sm">
              <span className="text-[var(--cz-text-muted)] font-medium">
                Giảm giá voucher:
              </span>
              <span className="font-semibold text-[var(--cz-success)] tabular-nums">
                -{voucherDiscountAmount.toLocaleString("vi-VN")}đ
              </span>
            </div>
          )}

          <div className="flex justify-between items-center mb-6">
            <span className="text-[var(--cz-text-muted)] font-medium">{amountLabel}:</span>
            <span className="text-2xl font-bold text-[var(--cz-text)] tracking-tight tabular-nums">
              {amount.toLocaleString("vi-VN")}đ
            </span>
          </div>

          <div className="flex flex-col gap-3">
            <button
              onClick={actionButton.onClick}
              disabled={actionButton.disabled}
              className="w-full cursor-pointer bg-[var(--cz-accent)] hover:bg-[var(--cz-accent-hover)] disabled:opacity-50 disabled:cursor-not-allowed text-white py-3.5 rounded-[var(--cz-radius-control)] font-bold shadow-sm transition-all active:scale-[0.98] flex items-center justify-center gap-2"
            >
              {actionButton.label}
            </button>
          </div>
        </div>
      </div>

      <div className="bg-[var(--cz-accent-soft)] border border-[var(--cz-accent)]/25 rounded-[var(--cz-radius-window)] p-4 flex gap-3">
        <InfoIcon sx={{ color: "var(--cz-accent)", fontSize: 20, marginTop: "2px" }} />
        <p className="text-[13px] text-[var(--cz-text-muted)] leading-relaxed">
          Vui lòng xác nhận chính xác thông tin suất chiếu và ghế ngồi. Vé không
          thể thay đổi sau khi thanh toán thành công.
        </p>
      </div>
    </div>
  );
}

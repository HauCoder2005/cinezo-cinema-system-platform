/* eslint-disable @next/next/no-img-element */
"use client";

import {
  IconAlarm,
  IconCalendar,
  IconCategory,
  IconClock,
  IconDoor,
  IconInfo,
  IconMapPin,
  IconPopcorn,
  IconSeat,
} from "@/components/icons/CinezoIcons";
import dayjs from "dayjs";
import { useAppSelector } from "@/store/hooks";
import {
  selectBooking,
  selectSeatPrice,
  selectServerCalculation,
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
  const serverCalculation = useAppSelector(selectServerCalculation);

  const hasCombos = step >= 2 && booking.combos.some((c) => c.quantity > 0);
  const holidaySurcharge =
    step >= 3 ? Number(serverCalculation?.holidaySurcharge ?? 0) : 0;
  const holidayName = serverCalculation?.breakdown?.holiday?.holidayName;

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
    <div className="lg:col-span-4 lg:sticky lg:top-[128px] lg:self-start space-y-4">
      <div className="bg-[var(--cz-window)] border border-[var(--cz-border)] rounded-[var(--cz-radius-window)] overflow-hidden shadow-[var(--cz-shadow-window)]">
        {/* PHẦN TRÊN: THÔNG TIN PHIM */}
        <div className="p-5 sm:p-6 bg-[var(--cz-window)]">
          <div className="flex gap-4 mb-5">
            {posterUrl ? (
              <img
                alt={movieTitle || "Movie Poster"}
                className="w-[84px] h-[126px] shrink-0 object-cover rounded-[var(--cz-radius-control)] shadow-sm border border-[var(--cz-border)]"
                src={posterUrl}
              />
            ) : (
              <div className="w-[84px] h-[126px] shrink-0 rounded-[var(--cz-radius-control)] border border-[var(--cz-border)] bg-[var(--cz-subtle)] flex items-center justify-center text-[var(--cz-text-subtle)] text-xs">
                No poster
              </div>
            )}
            <div className="flex flex-col justify-center gap-1.5 min-w-0">
              <h2 className="text-lg font-bold uppercase tracking-tight text-[var(--cz-text)] leading-snug line-clamp-3">
                {movieTitle}
              </h2>
              {genre && (
                <p className="text-[var(--cz-accent)] font-bold text-xs sm:text-sm truncate">
                  {genre}
                </p>
              )}
              {duration != null && (
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--cz-text-muted)] tabular-nums">
                  <IconClock size={14} className="text-[var(--cz-text-subtle)]" />
                  {duration} phút
                </p>
              )}
            </div>
          </div>

          <div className="border-t border-dashed border-[var(--cz-border-strong)] mb-5" />

          <div className="space-y-3.5">
            {genre && (
              <div className="flex justify-between items-center gap-3 text-sm">
                <div className="flex items-center gap-2.5 text-[var(--cz-text-muted)] shrink-0">
                  <IconCategory size={17} className="text-[var(--cz-text-subtle)]" />
                  <span className="font-medium">Thể loại</span>
                </div>
                <span className="font-semibold text-[var(--cz-text)] text-right truncate">{genre}</span>
              </div>
            )}

            {cinemaName && (
              <div className="flex justify-between items-center gap-3 text-sm">
                <div className="flex items-center gap-2.5 text-[var(--cz-text-muted)] shrink-0">
                  <IconMapPin size={17} className="text-[var(--cz-text-subtle)]" />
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
                  <div className="flex items-center gap-2.5 text-[var(--cz-text-muted)] shrink-0">
                    <IconCalendar size={17} className="text-[var(--cz-text-subtle)]" />
                    <span className="font-medium">Ngày chiếu</span>
                  </div>
                  <span className="font-semibold text-[var(--cz-text)] tabular-nums">
                    {dayjs(startTime).format("DD/MM/YYYY")}
                  </span>
                </div>
                <div className="flex justify-between items-center gap-3 text-sm">
                  <div className="flex items-center gap-2.5 text-[var(--cz-text-muted)] shrink-0">
                    <IconAlarm size={17} className="text-[var(--cz-text-subtle)]" />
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
                <div className="flex items-center gap-2.5 text-[var(--cz-text-muted)] shrink-0">
                  <IconDoor size={17} className="text-[var(--cz-text-subtle)]" />
                  <span className="font-medium">Phòng chiếu</span>
                </div>
                <span className="font-semibold text-[var(--cz-text)]">{roomName}</span>
              </div>
            )}

            <div className="flex justify-between items-start gap-3 text-sm pt-1.5 border-t border-[var(--cz-border)]">
              <div className="flex items-center gap-2.5 text-[var(--cz-text-muted)] shrink-0 pt-0.5">
                <IconSeat size={17} className="text-[var(--cz-accent)]" />
                <span className="font-medium">Ghế</span>
              </div>
              <span className="font-bold text-[var(--cz-accent)] max-w-[190px] text-right font-mono">
                {seatsDisplay}
              </span>
            </div>

            {/* Step 2/3: thêm Combo nếu có */}
            {hasCombos && (
              <div className="border-t border-dashed border-[var(--cz-border-strong)] pt-3.5 mt-2 space-y-2.5">
                <div className="flex items-center gap-2 text-[var(--cz-text-muted)] text-sm font-medium mb-1">
                  <IconPopcorn size={17} className="text-[var(--cz-text-subtle)]" />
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
          {holidaySurcharge > 0 && (
            <div className="flex justify-between items-center mb-3 text-sm">
              <span className="text-[var(--cz-text-muted)] font-medium">
                Phụ thu{holidayName ? ` (${holidayName})` : " ngày lễ"}:
              </span>
              <span className="font-semibold text-[var(--cz-warning)] tabular-nums">
                +{holidaySurcharge.toLocaleString("vi-VN")}đ
              </span>
            </div>
          )}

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

      <div className="bg-[var(--cz-accent-soft)] border border-[var(--cz-accent)]/25 rounded-[var(--cz-radius-window)] p-4 flex items-start gap-3">
        <IconInfo size={18} className="text-[var(--cz-accent)] shrink-0 mt-0.5" />
        <p className="text-[13px] text-[var(--cz-text-muted)] leading-relaxed">
          Vui lòng xác nhận chính xác thông tin suất chiếu và ghế ngồi. Vé không
          thể thay đổi sau khi thanh toán thành công.
        </p>
      </div>
    </div>
  );
}

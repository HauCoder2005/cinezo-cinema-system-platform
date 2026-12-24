/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Home, Ticket, X } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useAppDispatch } from "@/store/hooks";
import { resetBooking } from "@/store/bookingSlice";
import { formatTime } from "@/utils/format";
import { Booking, useRetryPayment } from "@/types/data/booking";
import { notify } from "@/lib/notifications";
import PaymentSandboxNotice from "./PaymentSandboxNotice";

const PAYMENT_METHODS = [
  {
    id: "momo" as const,
    name: "Thanh toán bằng MoMo",
    description: "Ví điện tử MoMo / Thẻ ATM",
    img: "/payment/momo.png",
  },
  {
    id: "vnpay" as const,
    name: "Thanh toán bằng VNPay",
    description: "Hỗ trợ thẻ ATM & QR ngân hàng",
    img: "/payment/vnpay.png",
  },
];

const SUCCESS_STATUSES = new Set(["0", "00", "SUCCESS", "COMPLETED", "PAID"]);

interface PaymentResultProps {
  status: string;
  bookingCode: string;
}

const PENDING_BOOKING_CODE_KEY = "cz_pending_booking_code";

function readPendingBookingCode(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.sessionStorage.getItem(PENDING_BOOKING_CODE_KEY)?.trim() ?? "";
  } catch {
    return "";
  }
}

function clearPendingBookingCode(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(PENDING_BOOKING_CODE_KEY);
  } catch {
    // Ignore storage errors
  }
}

function TicketSuccess({ bookingCode }: { bookingCode: string }) {
  const dispatch = useAppDispatch();

  useEffect(() => {
    clearPendingBookingCode();
    dispatch(resetBooking());
  }, [dispatch]);

  const { data: bookingDetail } = useQuery({
    ...Booking.getDetailBooking(bookingCode),
    enabled: Boolean(bookingCode),
  });
  const detail = bookingDetail?.data;

  return (
    <div className="min-h-screen bg-[#090A0C] text-white flex flex-col items-center justify-center p-4 md:p-8">
      <div className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#121218] p-6 md:p-8 text-center shadow-2xl">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-[#FF4D5E]/15 border border-[#FF4D5E]/40">
          <Check className="h-9 w-9 text-[#FF4D5E]" />
        </div>

        <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight mb-2">
          Thanh toán thành công!
        </h1>
        <PaymentSandboxNotice />
        <p className="text-white/65 text-sm leading-relaxed mb-6">
          Chúc mừng bạn đã đặt vé thành công. Xuất trình mã QR dưới đây tại rạp
          hoặc quầy soát vé để vào phòng chiếu.
        </p>

        {bookingCode && (
          <div className="mb-6 rounded-xl border border-white/10 bg-white/[0.03] p-5 text-left">
            <div className="flex flex-col sm:flex-row items-center gap-5">
              <div className="rounded-xl bg-white p-2.5 shrink-0">
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&margin=4&data=${encodeURIComponent(detail?.qrData || bookingCode)}`}
                  alt={`QR ${bookingCode}`}
                  className="h-32 w-32 object-contain"
                />
              </div>
              <div className="flex-1 min-w-0 space-y-1.5 text-center sm:text-left">
                <p className="text-[11px] font-bold uppercase tracking-wider text-white/50">
                  Mã đặt vé
                </p>
                <p className="font-mono text-lg font-black tracking-widest text-[#FF4D5E]">
                  #{bookingCode}
                </p>
                {detail?.movieTitle && (
                  <p className="text-sm font-bold text-white truncate">
                    {detail.movieTitle}
                  </p>
                )}
                {detail?.cinemaName && (
                  <p className="text-xs text-white/65">
                    {detail.cinemaName}
                    {detail.roomName ? ` · ${detail.roomName}` : ""}
                  </p>
                )}
                {detail?.seatCodes && (
                  <p className="text-xs text-white/80">
                    Ghế: <strong className="text-white">{detail.seatCodes}</strong>
                  </p>
                )}
                {detail?.totalPrice != null && (
                  <p className="text-xs text-white/80">
                    Tổng tiền:{" "}
                    <strong className="text-[#FF4D5E]">
                      {Number(detail.totalPrice).toLocaleString("vi-VN")}đ
                    </strong>
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link
            href={bookingCode ? `/my-tickets/${bookingCode}` : "/my-tickets"}
            className="flex items-center justify-center gap-2 h-11 px-5 bg-[#FF4D5E] hover:bg-[#e13c4d] text-white rounded-lg font-bold text-sm transition-all"
          >
            <Ticket size={18} />
            <span>Xem vé của tôi</span>
          </Link>
          <Link
            href="/"
            className="flex items-center justify-center gap-2 h-11 px-5 bg-white/10 hover:bg-white/15 text-white rounded-lg font-bold text-sm transition-all border border-white/10"
          >
            <Home size={18} />
            <span>Về trang chủ</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

function HoldCountdown({ initialSeconds }: { initialSeconds: number }) {
  const [timeLeft, setTimeLeft] = useState<number>(initialSeconds);
  const isExpired = timeLeft <= 0;

  useEffect(() => {
    if (isExpired) {
      notify.error("Thời gian giữ ghế của bạn đã hết");
      window.location.href = "/";
      return;
    }

    const timer = setInterval(() => {
      setTimeLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [isExpired]);

  return (
    <div className="flex items-center justify-between p-3 bg-white/5 rounded-lg mb-6 text-sm">
      <span className="text-white/70">Thời gian giữ ghế còn lại:</span>
      <span className="font-mono font-bold text-[#FF4D5E]">
        {formatTime(timeLeft)}
      </span>
    </div>
  );
}

function TicketFailed({ bookingCode }: { bookingCode: string }) {
  const { data: holdDetail, dataUpdatedAt } = useQuery({
    ...Booking.getHoldDetailBooking(bookingCode),
    enabled: Boolean(bookingCode),
  });

  const [selected, setSelected] = useState<"momo" | "vnpay">("momo");
  const { mutate: retryPayment, isPending: isRetrying } = useRetryPayment();
  const remainingSeconds: number | undefined =
    holdDetail?.data?.remainingSeconds;

  const handleRetryPaymentSubmit = () => {
    if (!bookingCode) {
      notify.error("Không tìm thấy mã đơn hàng để thanh toán lại.");
      return;
    }
    if (!selected) {
      notify.error("Vui lòng chọn phương thức thanh toán");
      return;
    }

    retryPayment(
      {
        bookingCode,
        paymentMethod: selected.toUpperCase(),
        bankCode: selected === "momo" ? "ATM" : null,
      },
      {
        onSuccess: (res) => {
          const redirectUrl =
            res?.url || res?.data?.url || res?.data?.paymentUrl || res?.paymentUrl;
          if (redirectUrl) {
            window.location.href = redirectUrl;
          } else {
            notify.error("Không tạo được liên kết thanh toán lại.");
          }
        },
        onError: (err) => {
          notify.error(err.message || "Thanh toán lại không thành công.");
        },
      },
    );
  };

  return (
    <div className="min-h-screen bg-[#090A0C] text-white flex flex-col items-center justify-center p-4">
      <div className="max-w-md w-full bg-[#101216] border border-white/10 rounded-xl p-6 text-center">
        <div className="w-16 h-16 bg-red-500/10 border border-red-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
          <X className="text-red-500" size={32} />
        </div>
        <h2 className="text-2xl font-bold mb-2">Thanh toán không thành công</h2>
        <PaymentSandboxNotice />
        <p className="text-white/60 text-sm mb-6">
          Giao dịch thanh toán chưa thể hoàn tất. Bạn có thể thử thanh toán lại
          trong thời gian giữ ghế.
        </p>

        {bookingCode && remainingSeconds !== undefined && (
          <HoldCountdown
            key={`${bookingCode}-${dataUpdatedAt}-${remainingSeconds}`}
            initialSeconds={remainingSeconds}
          />
        )}

        {bookingCode ? (
          <>
            <div className="space-y-3 mb-6 text-left">
              {PAYMENT_METHODS.map((pm) => (
                <button
                  key={pm.id}
                  type="button"
                  onClick={() => setSelected(pm.id)}
                  className={`w-full cursor-pointer p-3 rounded-lg border flex items-center justify-between transition-all ${
                    selected === pm.id
                      ? "border-[#FF4D5E] bg-[#FF4D5E]/10"
                      : "border-white/10 bg-white/5 hover:bg-white/10"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-md bg-white p-1 flex items-center justify-center">
                      <img
                        src={pm.img}
                        alt={pm.name}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div>
                      <div className="font-bold text-sm">{pm.name}</div>
                      <div className="text-xs text-white/50">
                        {pm.description}
                      </div>
                    </div>
                  </div>
                  <div
                    className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                      selected === pm.id
                        ? "border-[#FF4D5E] bg-[#FF4D5E]"
                        : "border-white/30"
                    }`}
                  >
                    {selected === pm.id && (
                      <Check size={12} className="text-white" />
                    )}
                  </div>
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleRetryPaymentSubmit}
              disabled={isRetrying}
              className="w-full cursor-pointer py-3 bg-[#FF4D5E] hover:bg-[#e13c4d] disabled:opacity-50 text-white font-bold rounded-lg transition-all mb-3"
            >
              {isRetrying ? "Đang tạo liên kết..." : "Thanh Toán Lại"}
            </button>
          </>
        ) : (
          <p className="text-xs text-amber-400/90 bg-amber-500/10 border border-amber-500/20 rounded-lg p-3 mb-5">
            Không nhận được mã đơn hàng từ cổng thanh toán. Vui lòng kiểm tra
            lịch sử vé hoặc đặt lại.
          </p>
        )}

        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm text-white/60 hover:text-white transition-all"
        >
          <ArrowLeft size={16} />
          <span>Về trang chủ</span>
        </Link>
      </div>
    </div>
  );
}

export default function PaymentResult({
  status,
  bookingCode,
}: PaymentResultProps) {
  const [fallbackCode] = useState<string>(() =>
    bookingCode ? "" : readPendingBookingCode(),
  );
  const resolvedBookingCode = bookingCode || fallbackCode;
  const isSuccess = SUCCESS_STATUSES.has(String(status ?? "").trim().toUpperCase());
  return isSuccess ? (
    <TicketSuccess bookingCode={resolvedBookingCode} />
  ) : (
    <TicketFailed bookingCode={resolvedBookingCode} />
  );
}

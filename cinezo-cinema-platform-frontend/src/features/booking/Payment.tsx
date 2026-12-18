/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { IconArrowLeft } from "@/components/icons/CinezoIcons";
import { useQueryClient } from "@tanstack/react-query";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  resetBooking,
  setPaymentMethod,
  setShowtimeId,
  setStep,
} from "@/store/bookingSlice";
import { selectBooking, selectHoldExpiresAt } from "@/store/selectors";
import { Seat } from "@/types/data/seat";
import { useCreateBookingMutation } from "@/types/data/booking";
import { useAuth } from "@/contexts/AuthContext";
import { useNotification } from "@/hooks/useNotification";
import StepIndicator from "./StepIndicator";
import BookingSidebar from "./BookingSidebar";
import PaymentSandboxNotice from "@/features/payment/PaymentSandboxNotice";
import { extractConcessionNumericId } from "./ComboSelection";
import {
  formatHoldCountdown,
  getRemainingHoldSeconds,
} from "@/utils/booking-timer";

const paymentMethods = [
  {
    id: "momo" as const,
    name: "Thanh toán bằng MoMo",
    description: "Ví điện tử MoMo / Thẻ ATM nội địa",
    img: "/payment/momo.png",
  },
  {
    id: "vnpay" as const,
    name: "Thanh toán bằng VNPay",
    description: "Quét mã QR ngân hàng / Thẻ nội địa & quốc tế",
    img: "/payment/vnpay.png",
  },
];

export default function PaymentMethodStep() {
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const n = useNotification();
  const bookingState = useAppSelector(selectBooking);
  const holdExpiresAt = useAppSelector(selectHoldExpiresAt);

  const [selected, setSelected] = useState<"momo" | "vnpay">(
    bookingState.paymentMethod ?? "momo",
  );
  const [now, setNow] = useState(() => Date.now());
  const { mutate: createBooking, isPending: isSubmitting } =
    useCreateBookingMutation();

  const remainingSeconds = useMemo(
    () => getRemainingHoldSeconds(holdExpiresAt, now),
    [holdExpiresAt, now],
  );

  const timer =
    remainingSeconds != null ? formatHoldCountdown(remainingSeconds) : "—";

  useEffect(() => {
    if (holdExpiresAt == null) return;
    const interval = setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, [holdExpiresAt]);

  const hasExpiredRef = useRef(false);
  useEffect(() => {
    if (
      remainingSeconds !== null &&
      remainingSeconds <= 0 &&
      !hasExpiredRef.current
    ) {
      hasExpiredRef.current = true;
      const currentShowtimeId = bookingState.showtimeId;
      dispatch(resetBooking());
      if (currentShowtimeId) {
        dispatch(setShowtimeId(currentShowtimeId));
      }
      dispatch(setStep(1));
      queryClient.invalidateQueries({ queryKey: [Seat.queryKeys.getSeatMap] });
      n.error("Hết thời gian giữ ghế. Vui lòng chọn lại ghế.");
    }
  }, [remainingSeconds, bookingState.showtimeId, dispatch, queryClient, n]);

  const handleSelect = (method: "momo" | "vnpay") => {
    setSelected(method);
    dispatch(setPaymentMethod(method));
  };

  const handleProceed = () => {
    if (isSubmitting) return;

    const userId = Number(user?.id);
    if (!user?.id || Number.isNaN(userId) || userId <= 0) {
      n.error("Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại.");
      return;
    }

    const seatIds = bookingState.heldSeatIds ?? [];
    if (seatIds.length === 0) {
      n.error("Không có thông tin ghế. Vui lòng quay lại bước chọn ghế.");
      return;
    }

    const selectedConcessions = (bookingState.combos ?? []).filter(
      (c) => c.quantity > 0,
    );

    const combosPayload = selectedConcessions
      .filter((c) => c.itemType !== "SINGLE")
      .map((c) => ({
        comboId: extractConcessionNumericId(c),
        quantity: c.quantity,
      }))
      .filter((c) => !Number.isNaN(c.comboId) && c.comboId > 0);

    const productsPayload = selectedConcessions
      .filter((c) => c.itemType === "SINGLE")
      .map((c) => ({
        productId: extractConcessionNumericId(c),
        quantity: c.quantity,
      }))
      .filter((p) => !Number.isNaN(p.productId) && p.productId > 0);

    const payload = {
      userId,
      showtimeId: Number(bookingState.showtimeId),
      seatIds,
      combos: combosPayload,
      products: productsPayload,
      voucherCode: bookingState.voucherCode || "",
      paymentMethod: selected.toUpperCase(),
      bankCode: selected === "momo" ? "ATM" : null,
    };

    dispatch(setPaymentMethod(selected));

    createBooking(payload, {
      onSuccess: (data) => {
        if (data?.paymentUrl) {
          window.location.href = data.paymentUrl;
          return;
        }
        n.error(
          "Không tạo được liên kết thanh toán. Vui lòng thử lại.",
        );
      },
      onError: (error) => {
        n.error(error.message || "Không thể khởi tạo giao dịch thanh toán.");
      },
    });
  };

  return (
    <div className="min-h-screen bg-[var(--cz-canvas)] text-[var(--cz-text)] pb-10">
      <StepIndicator currentStep={3} />

      <div className="mx-auto w-full max-w-[1220px] px-4 sm:px-6 lg:px-8 py-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
          <div className="lg:col-span-8">
            <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
              <div>
                <h1 className="text-[var(--cz-text)] text-2xl md:text-3xl font-bold mb-1.5">
                  Chọn Phương thức Thanh toán
                </h1>
                <p className="text-[var(--cz-text-muted)] text-sm">
                  Chọn cổng thanh toán an toàn để hoàn tất đặt vé.
                </p>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => dispatch(setStep(2))}
                  disabled={isSubmitting}
                  className="text-[var(--cz-text)] cursor-pointer text-sm bg-[var(--cz-window)] hover:bg-[var(--cz-elevated)] border border-[var(--cz-border-strong)] px-4 py-2.5 rounded-[var(--cz-radius-control)] inline-flex items-center gap-1.5 transition-colors font-medium disabled:opacity-50"
                >
                  <IconArrowLeft size={16} />
                  <span>Chọn lại combo</span>
                </button>

                <div className="bg-[var(--cz-window)] border border-[var(--cz-border)] rounded-[var(--cz-radius-control)] px-4 py-2.5 inline-flex items-center gap-2">
                  <span className="text-[var(--cz-text-muted)] text-xs font-medium">Giữ ghế:</span>
                  <span className="text-[var(--cz-accent)] font-mono font-bold text-sm tabular-nums">
                    {timer}
                  </span>
                </div>
              </div>
            </div>

            <PaymentSandboxNotice />
            <div className="space-y-4">
              {paymentMethods.map((method) => {
                const isSelected = selected === method.id;
                return (
                  <button
                    key={method.id}
                    type="button"
                    onClick={() => handleSelect(method.id)}
                    disabled={isSubmitting}
                    className={`w-full cursor-pointer bg-[var(--cz-window)] border-2 rounded-[var(--cz-radius-window)] p-5 shadow-[var(--cz-shadow-window)] transition-all hover:border-[var(--cz-accent)]/80 disabled:opacity-60 ${
                      isSelected
                        ? "border-[var(--cz-accent)] bg-[var(--cz-accent-soft)]"
                        : "border-[var(--cz-border)]"
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-14 h-14 rounded-xl bg-white p-2 flex items-center justify-center shrink-0 border border-[var(--cz-border)]">
                        <img
                          src={method.img}
                          alt={method.name}
                          className="w-full h-full object-contain"
                        />
                      </div>

                      <div className="flex-1 text-left">
                        <h3 className="text-[var(--cz-text)] text-lg font-bold mb-0.5">
                          {method.name}
                        </h3>
                        <p className="text-[var(--cz-text-muted)] text-sm">
                          {method.description}
                        </p>
                      </div>

                      <div
                        className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 ${
                          isSelected
                            ? "border-[var(--cz-accent)] bg-[var(--cz-accent)]"
                            : "border-[var(--cz-border-strong)]"
                        }`}
                      >
                        {isSelected && (
                          <div className="w-2.5 h-2.5 bg-white rounded-full" />
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <BookingSidebar
            step={3}
            actionButton={{
              label: isSubmitting
                ? "ĐANG CHUYỂN CỔNG THANH TOÁN..."
                : "THANH TOÁN NGAY",
              onClick: handleProceed,
              disabled: !selected || isSubmitting,
            }}
          />
        </div>
      </div>
    </div>
  );
}

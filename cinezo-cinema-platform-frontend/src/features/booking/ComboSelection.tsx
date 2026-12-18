/* eslint-disable @next/next/no-img-element */
"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  setStep,
  setShowtimeId,
  setCombos,
  resetBooking,
  setVoucherInfo,
  clearVoucherInfo,
} from "@/store/bookingSlice";
import {
  selectBooking,
  selectHoldExpiresAt,
  selectSeatPrice,
} from "@/store/selectors";
import { useNotification } from "@/hooks/useNotification";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Seat } from "@/types/data/seat/seat";
import {
  ICalculateBookingFeeForm,
  ICombo,
  useCalculateBookingFeeMutation,
  useReleaseSeatMutation,
} from "@/types/data/booking";
import StepIndicator from "./StepIndicator";
import BookingSidebar from "./BookingSidebar";
import {
  IconArrowLeft,
  IconCheckCircle,
  IconChevronLeft,
  IconChevronRight,
  IconXCircle,
} from "@/components/icons/CinezoIcons";
import ConfirmBackStep from "@/components/popup/ConfirmBackStep";
import { Combo, IComboItem } from "@/types/data/combo";
import { useCheckVoucherMutation } from "@/types/data/voucher/voucher";
import { resolveMediaUrl } from "@/utils/media";
import {
  formatHoldCountdown,
  getRemainingHoldSeconds,
} from "@/utils/booking-timer";

type ConcessionTab = "ALL" | "COMBO" | "SINGLE";

/** Map item từ API (COMBO và SINGLE) sang ICombo dùng trong booking */
function mapApiConcessionToBooking(item: IComboItem): ICombo {
  const normalizedType =
    String(item.type ?? "").toUpperCase() === "SINGLE" ? "SINGLE" : "COMBO";
  return {
    id: `${normalizedType}:${item.id}`,
    name: item.name,
    description: item.description ?? "",
    price: item.price,
    image: resolveMediaUrl(item.imageUrl, "/poster/poster.jpg"),
    quantity: 0,
    itemType: normalizedType,
  };
}

export function extractConcessionNumericId(combo: ICombo): number {
  const raw = String(combo.id ?? "");
  const numericPart = raw.includes(":") ? raw.split(":")[1] : raw;
  return Number(numericPart);
}

export default function ComboSelectionStep() {
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();

  const { data: combosData, isLoading: isLoadingConcessions } = useQuery({
    ...Combo.getCombos({ page: 1, perPage: 50 }),
  });

  const apiConcessionList = useMemo(() => {
    const raw = combosData?.data?.data;
    if (!Array.isArray(raw)) return [];
    return raw.map(mapApiConcessionToBooking);
  }, [combosData?.data?.data]);

  const n = useNotification();
  const bookingState = useAppSelector(selectBooking);
  const seatPrice = useAppSelector(selectSeatPrice);
  const holdExpiresAt = useAppSelector(selectHoldExpiresAt);
  const [combos, setCombosLocal] = useState<ICombo[]>([]);
  const [activeTab, setActiveTab] = useState<ConcessionTab>("ALL");

  const [openConfirmBackStep, setOpenConfirmBackStep] = useState(false);
  const { mutate: releaseSeat } = useReleaseSeatMutation();
  const { mutate: calculateBookingFee, isPending: isCalculating } =
    useCalculateBookingFeeMutation();
  const [now, setNow] = useState(() => Date.now());

  // === VOUCHER STATES ===
  const [voucherInput, setVoucherInput] = useState("");
  const [appliedVoucher, setAppliedVoucher] = useState<{
    code: string;
    discountAmount: number;
  } | null>(() => {
    if (bookingState.voucherCode && bookingState.voucherDiscountAmount > 0) {
      return {
        code: bookingState.voucherCode,
        discountAmount: bookingState.voucherDiscountAmount,
      };
    }
    return null;
  });

  const remainingSeconds = useMemo(
    () => getRemainingHoldSeconds(holdExpiresAt, now),
    [holdExpiresAt, now],
  );

  const timer =
    remainingSeconds != null ? formatHoldCountdown(remainingSeconds) : "—";

  const prevApiIdsRef = useRef<string>("");
  useEffect(() => {
    if (apiConcessionList.length === 0) return;
    const ids = apiConcessionList.map((c) => c.id).join(",");
    if (prevApiIdsRef.current === ids) return;
    prevApiIdsRef.current = ids;
    const merged =
      bookingState.combos.length > 0
        ? apiConcessionList.map((apiItem) => {
            const fromStore = bookingState.combos.find(
              (c) => c.id === apiItem.id,
            );
            return fromStore
              ? { ...apiItem, quantity: fromStore.quantity }
              : apiItem;
          })
        : apiConcessionList;
    queueMicrotask(() => {
      setCombosLocal(merged);
      dispatch(setCombos(merged));
    });
  }, [apiConcessionList, bookingState.combos, dispatch]);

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

  const updateQuantity = (comboId: string, change: number) => {
    setCombosLocal((prev) => {
      const next = prev.map((combo) => {
        if (combo.id === comboId) {
          const newQuantity = Math.max(0, combo.quantity + change);
          return { ...combo, quantity: newQuantity };
        }
        return combo;
      });
      dispatch(setCombos(next));
      return next;
    });
  };

  const comboCount = useMemo(
    () => combos.filter((c) => c.itemType !== "SINGLE").length,
    [combos],
  );
  const singleCount = useMemo(
    () => combos.filter((c) => c.itemType === "SINGLE").length,
    [combos],
  );
  const visibleItems = useMemo(() => {
    if (activeTab === "COMBO") {
      return combos.filter((c) => c.itemType !== "SINGLE");
    }
    if (activeTab === "SINGLE") {
      return combos.filter((c) => c.itemType === "SINGLE");
    }
    return combos;
  }, [activeTab, combos]);

  const comboPrice = useMemo(
    () => combos.reduce((sum, combo) => sum + combo.price * combo.quantity, 0),
    [combos],
  );
  const subtotalPrice = seatPrice + comboPrice + bookingState.bookingFee;
  const { mutate: checkVoucher, isPending: isCheckingVoucher } =
    useCheckVoucherMutation();

  // === XỬ LÝ NÚT ÁP DỤNG VOUCHER ===
  const handleApplyVoucher = () => {
    const normalizedCode = voucherInput.trim().toUpperCase();
    if (!normalizedCode) {
      n.error("Vui lòng nhập mã giảm giá.");
      return;
    }

    checkVoucher(
      {
        code: normalizedCode,
        price: subtotalPrice,
      },
      {
        onSuccess: (res) => {
          const voucherData = res.data;
          setAppliedVoucher({
            code: voucherData.voucherCode,
            discountAmount: voucherData.discountAmount,
          });
          dispatch(
            setVoucherInfo({
              voucherCode: voucherData.voucherCode,
              discountAmount: voucherData.discountAmount,
            }),
          );
          n.success("Đã áp dụng mã giảm giá.");
        },
        onError: (error) => {
          n.error(error.message);
        },
      },
    );
  };

  const handleRemoveVoucher = () => {
    setAppliedVoucher(null);
    setVoucherInput("");
    dispatch(clearVoucherInfo());
    n.success("Đã gỡ mã giảm giá.");
  };

  const handleProceed = () => {
    const seatIds = bookingState.heldSeatIds ?? [];
    if (seatIds.length === 0) {
      n.error("Không có thông tin ghế. Vui lòng quay lại bước chọn ghế.");
      return;
    }

    const selectedItems = combos.filter((c) => c.quantity > 0);
    const combosPayload = selectedItems
      .filter((c) => c.itemType !== "SINGLE")
      .map((c) => ({
        comboId: extractConcessionNumericId(c),
        quantity: c.quantity,
      }))
      .filter((c) => !Number.isNaN(c.comboId) && c.comboId > 0);

    const productsPayload = selectedItems
      .filter((c) => c.itemType === "SINGLE")
      .map((c) => ({
        productId: extractConcessionNumericId(c),
        quantity: c.quantity,
      }))
      .filter((p) => !Number.isNaN(p.productId) && p.productId > 0);

    const payload: ICalculateBookingFeeForm = {
      showtimeId: Number(bookingState.showtimeId),
      seatIds,
      combos: combosPayload,
      products: productsPayload,
      voucherCode: bookingState.voucherCode || "",
    };

    dispatch(setCombos(combos));
    calculateBookingFee(payload, {
      onSuccess: () => {
        dispatch(setStep(3));
      },
      onError: (error) => {
        n.error(error.message || "Không thể tính tạm tính đơn hàng.");
      },
    });
  };

  const handleBack = () => {
    const showtimeIdNum = Number(bookingState.showtimeId);
    releaseSeat(
      {
        showtimeId: showtimeIdNum,
        seatIds: bookingState.heldSeatIds ?? [],
      },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({
            queryKey: [Seat.queryKeys.getSeatMap, showtimeIdNum],
          });
          dispatch(setStep(1));
        },
        onError: (error) => {
          n.error(error.message);
        },
      },
    );
  };

  return (
    <div className="min-h-screen bg-[var(--cz-canvas)] text-[var(--cz-text)] pb-10">
      <StepIndicator currentStep={2} />

      <div className="mx-auto w-full max-w-[1220px] px-4 sm:px-6 lg:px-8 py-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
          <div className="lg:col-span-8">
            <div className="mb-6">
              <div className="flex flex-wrap items-center justify-between gap-4 mb-3">
                <div>
                  <h1 className="text-[var(--cz-text)] text-2xl md:text-3xl font-bold mb-1.5">
                    Chọn Combo & Món đi kèm
                  </h1>
                  <p className="text-[var(--cz-text-muted)] text-sm">
                    Thêm combo tiết kiệm hoặc bắp nước lẻ cho buổi xem phim trọn
                    vẹn hơn.
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setOpenConfirmBackStep(true)}
                    className="text-[var(--cz-text)] cursor-pointer text-sm bg-[var(--cz-window)] hover:bg-[var(--cz-elevated)] border border-[var(--cz-border-strong)] px-4 py-2.5 rounded-[var(--cz-radius-control)] inline-flex items-center gap-1.5 transition-colors font-medium"
                  >
                    <IconArrowLeft size={16} />
                    <span>Chọn lại ghế</span>
                  </button>

                  <div className="bg-[var(--cz-window)] border border-[var(--cz-border)] rounded-[var(--cz-radius-control)] px-4 py-2.5 inline-flex items-center gap-2">
                    <span className="text-[var(--cz-text-muted)] text-xs font-medium">Giữ ghế:</span>
                    <span className="text-[var(--cz-accent)] font-mono font-bold text-sm tabular-nums">
                      {timer}
                    </span>
                  </div>
                </div>
              </div>

              {/* Tabs: Tất cả / Combo / Món đi kèm */}
              <div className="flex flex-wrap items-center gap-2 pt-2">
                {(
                  [
                    { id: "ALL", label: `Tất cả (${combos.length})` },
                    { id: "COMBO", label: `Combo tiết kiệm (${comboCount})` },
                    { id: "SINGLE", label: `Món lẻ đi kèm (${singleCount})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`cursor-pointer px-4 py-2 rounded-[var(--cz-radius-control)] text-sm font-bold transition-all border ${
                      activeTab === tab.id
                        ? "bg-[var(--cz-accent)] border-[var(--cz-accent)] text-white"
                        : "bg-[var(--cz-window)] border-[var(--cz-border)] text-[var(--cz-text-muted)] hover:border-[var(--cz-border-strong)] hover:text-[var(--cz-text)]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {isLoadingConcessions ? (
              <div className="space-y-4">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-32 bg-[var(--cz-window)] rounded-[var(--cz-radius-window)] animate-pulse border border-[var(--cz-border)]"
                  />
                ))}
              </div>
            ) : visibleItems.length === 0 ? (
              <div className="bg-[var(--cz-window)] border border-[var(--cz-border)] rounded-[var(--cz-radius-window)] p-8 text-center text-[var(--cz-text-muted)] text-sm">
                Hiện chưa có sản phẩm nào trong mục này. Bạn có thể bấm tiếp tục
                để sang bước thanh toán.
              </div>
            ) : (
              <div className="space-y-4">
                {visibleItems.map((combo) => (
                  <div
                    key={combo.id}
                    className={`bg-[var(--cz-window)] rounded-[var(--cz-radius-window)] p-5 flex items-center gap-5 border shadow-[var(--cz-shadow-window)] transition-colors ${
                      combo.quantity > 0
                        ? "border-[var(--cz-accent)]/60"
                        : "border-[var(--cz-border)]"
                    }`}
                  >
                    <div className="w-24 h-24 bg-[var(--cz-elevated)] rounded-[var(--cz-radius-control)] overflow-hidden shrink-0 border border-[var(--cz-border)]">
                      <img
                        src={combo.image}
                        alt={combo.name}
                        className="w-full h-full object-cover"
                      />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span
                          className={`text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-[var(--cz-radius-chip)] ${
                            combo.itemType === "SINGLE"
                              ? "bg-[var(--cz-gold-soft)] text-[var(--cz-gold)] border border-[var(--cz-gold)]/30"
                              : "bg-[var(--cz-accent-soft)] text-[var(--cz-accent)] border border-[var(--cz-accent)]/30"
                          }`}
                        >
                          {combo.itemType === "SINGLE" ? "Món lẻ" : "Combo"}
                        </span>
                      </div>
                      <h3 className="text-[var(--cz-text)] text-lg font-bold mb-1 truncate">
                        {combo.name}
                      </h3>
                      {combo.description && (
                        <p className="text-[var(--cz-text-muted)] text-sm mb-2.5 line-clamp-2">
                          {combo.description}
                        </p>
                      )}
                      <span className="text-[var(--cz-accent)] text-xl font-bold tabular-nums">
                        {combo.price.toLocaleString("vi-VN")}đ
                      </span>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <button
                        type="button"
                        onClick={() => updateQuantity(combo.id, -1)}
                        disabled={combo.quantity === 0}
                        className="cursor-pointer w-10 h-10 rounded-full bg-[var(--cz-subtle)] text-[var(--cz-text)] border border-[var(--cz-border)] flex items-center justify-center hover:border-[var(--cz-border-strong)] disabled:opacity-40 disabled:cursor-not-allowed transition"
                      >
                        <IconChevronLeft size={18} />
                      </button>

                      <span className="text-[var(--cz-text)] text-xl font-bold w-8 text-center font-mono tabular-nums">
                        {combo.quantity}
                      </span>

                      <button
                        type="button"
                        onClick={() => updateQuantity(combo.id, 1)}
                        className="cursor-pointer w-10 h-10 rounded-full bg-[var(--cz-accent)] text-white flex items-center justify-center hover:bg-[var(--cz-accent-hover)] transition"
                      >
                        <IconChevronRight size={18} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-4 lg:sticky lg:top-[128px] lg:self-start space-y-5">
            {/* KHỐI VOUCHER */}
            <div className="bg-[var(--cz-window)] rounded-[var(--cz-radius-window)] p-5 border border-[var(--cz-border)] shadow-[var(--cz-shadow-window)]">
              <h3 className="text-[var(--cz-text)] font-bold mb-4">Voucher & Ưu đãi</h3>

              {!appliedVoucher ? (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={voucherInput}
                    onChange={(e) => setVoucherInput(e.target.value)}
                    placeholder="Nhập mã voucher"
                    className="flex-1 bg-[var(--cz-elevated)] border border-[var(--cz-border-strong)] rounded-[var(--cz-radius-control)] px-4 py-2.5 text-[var(--cz-text)] placeholder:text-[var(--cz-text-subtle)] text-sm focus:outline-none focus:border-[var(--cz-accent)] focus:ring-1 focus:ring-[var(--cz-accent)] uppercase placeholder:normal-case transition-all"
                  />
                  <button
                    type="button"
                    onClick={handleApplyVoucher}
                    disabled={isCheckingVoucher}
                    className="cursor-pointer bg-[var(--cz-accent)] hover:bg-[var(--cz-accent-hover)] disabled:opacity-50 text-white px-5 py-2.5 rounded-[var(--cz-radius-control)] text-sm font-bold transition-colors whitespace-nowrap"
                  >
                    {isCheckingVoucher ? "Đang kiểm tra..." : "Áp dụng"}
                  </button>
                </div>
              ) : (
                <div className="flex justify-between items-center bg-[var(--cz-success-soft)] border border-[var(--cz-success)]/25 rounded-[var(--cz-radius-control)] px-4 py-3">
                  <div className="flex items-center gap-2">
                    <IconCheckCircle size={18} className="text-[var(--cz-success)] shrink-0" />
                    <div>
                      <span className="text-[var(--cz-text)] font-bold block leading-none">
                        {appliedVoucher.code}
                      </span>
                      <span className="text-[var(--cz-success)] text-xs font-semibold tabular-nums">
                        -{" "}
                        {appliedVoucher.discountAmount.toLocaleString("vi-VN")}đ
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleRemoveVoucher}
                    className="cursor-pointer text-[var(--cz-text-muted)] hover:text-[var(--cz-text)] transition-colors"
                  >
                    <IconXCircle size={18} />
                  </button>
                </div>
              )}
            </div>

            <BookingSidebar
              step={2}
              actionButton={{
                label: isCalculating
                  ? "Đang tính tạm tính..."
                  : "TIẾP TỤC THANH TOÁN",
                onClick: handleProceed,
                disabled: isCalculating,
              }}
            />
          </div>
          <ConfirmBackStep
            open={openConfirmBackStep}
            onClose={() => setOpenConfirmBackStep(false)}
            onConfirm={handleBack}
          />
        </div>
      </div>
    </div>
  );
}

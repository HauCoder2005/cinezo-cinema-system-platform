/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Check, Home, ArrowLeft, Calendar, X, Clock, AlertCircle } from "lucide-react";
import { formatTime } from "@/utils/helper";
import { useQuery } from "@tanstack/react-query";
import { Booking, useRetryPayment } from "@/types/data/booking/booking";
import { useRouteQuery } from "@/hooks/useRouteQuery";
import { notify } from "@/lib/notifications";

const TicketSuccess = () => {
  return (
    <div className="min-h-screen bg-background-dark text-white font-display flex flex-col items-center justify-center p-4 md:p-8">
      {/* --- PHẦN 1: HEADER THÔNG BÁO --- */}
      <div className="flex flex-col items-center mb-10 text-center animate-fade-in-up">
        <div className="mb-6 relative">
          <div className="absolute inset-0 bg-primary/30 blur-3xl rounded-full scale-150"></div>
          <div className="relative bg-[#D95763] h-20 w-20 rounded-full flex items-center justify-center border-4 border-background-dark">
            <Check className="text-white w-10 h-10 font-bold" />
          </div>
        </div>
        <h1 className="text-4xl md:text-[40px] font-bold leading-tight mb-3 tracking-tight">
          Thanh toán thành công!
        </h1>
        <p className="text-white/60 text-lg font-light leading-relaxed max-w-150">
          Chúc mừng! Bạn đã đặt vé thành công. Vui lòng xuất trình mã QR bên dưới tại rạp hoặc quầy soát vé.
        </p>
      </div>
      <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
        <Link
          href="/"
          className="flex items-center justify-center gap-2 h-12 px-6 bg-white/10 hover:bg-white/20 text-white rounded font-bold transition-all border border-white/10"
        >
          <Home size={20} />
          <span>Về trang chủ</span>
        </Link>
      </div>
    </div>
  );
};

const TicketFailed = () => {
  const { searchQuery } = useRouteQuery();

  const { data: dataBookingDetail } = useQuery({
    ...Booking.getDetailBooking(searchQuery.get("bookingCode") || ""),
    enabled: !!searchQuery.get("bookingCode"),
  });
  const [selected, setSelected] = useState<"momo" | "vnpay" | null>("momo");
  const urlPoster = process.env.NEXT_PUBLIC_IMAGE_URL + (dataBookingDetail?.data?.posterUrl || "");

  const paymentMethods = [
    {
      id: "momo" as const,
      name: "Thanh toán bằng Momo",
      description: "Ví điện tử",
      icon: "M",
      img: "/payment/momo.png",
      bankCode: "ATM",
    },
    {
      id: "vnpay" as const,
      name: "Thanh toán bằng VNPay",
      description: "Hỗ trợ thẻ ATM",
      img: "/payment/vnpay.png",
      icon: "V",
    },
  ];

  const handleSelect = (method: "momo" | "vnpay") => {
    setSelected(method);
  };

  const { mutate: retryPayment } = useRetryPayment();
  const initialTimeLeft = dataBookingDetail?.data?.remainingSeconds ?? 0;
  const [timeLeft, setTimeLeft] = useState<number>(initialTimeLeft);

  useEffect(() => {
    if (timeLeft <= 0 && dataBookingDetail?.data?.remainingSeconds !== undefined) {
      notify.error("Thời gian giữ ghế của bạn đã hết");
      window.location.href = "/";
      return;
    }
    const timer = setInterval(() => {
      setTimeLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [timeLeft, dataBookingDetail?.data?.remainingSeconds]);

  const handleRetryPaymentSubmit = () => {
    if (!selected) {
      notify.error("Vui lòng chọn phương thức thanh toán");
      return;
    }

    retryPayment(
      {
        bookingCode: searchQuery.get("bookingCode") || "",
        paymentMethod: selected,
      },
      {
        onSuccess: (data) => {
          if (data?.data?.paymentUrl) {
            window.location.href = data.data.paymentUrl;
          } else {
            notify.error("Không tạo được liên kết thanh toán lại.");
          }
        },
        onError: () => {
          notify.error("Thanh toán lại không thành công.");
        },
      }
    );
  };

  return (
    <div className="min-h-screen bg-[#090A0C] text-white flex flex-col items-center justify-center p-4">
      <div className="max-w-md w-full bg-[#101216] border border-white/10 rounded p-6 text-center">
        <div className="w-16 h-16 bg-red-500/10 border border-red-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
          <X className="text-red-500" size={32} />
        </div>
        <h2 className="text-2xl font-bold mb-2">Thanh toán không thành công</h2>
        <p className="text-white/60 text-sm mb-6">
          Giao dịch thanh toán chưa thể hoàn tất. Bạn có thể thử thanh toán lại trong thời gian giữ ghế.
        </p>

        <div className="flex items-center justify-between p-3 bg-white/5 rounded mb-6 text-sm">
          <span className="text-white/70">Thời gian giữ ghế còn lại:</span>
          <span className="font-mono font-bold text-[#D95763]">{formatTime(timeLeft)}</span>
        </div>

        <div className="space-y-3 mb-6 text-left">
          {paymentMethods.map((pm) => (
            <button
              key={pm.id}
              onClick={() => handleSelect(pm.id)}
              className={`w-full p-3 rounded border flex items-center justify-between transition-all ${
                selected === pm.id
                  ? "border-[#D95763] bg-[#D95763]/10"
                  : "border-white/10 bg-white/5 hover:bg-white/10"
              }`}
            >
              <div className="flex items-center gap-3">
                <img src={pm.img} alt={pm.name} className="w-8 h-8 object-contain" />
                <div>
                  <div className="font-bold text-sm">{pm.name}</div>
                  <div className="text-xs text-white/50">{pm.description}</div>
                </div>
              </div>
              <div className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                selected === pm.id ? "border-[#D95763] bg-[#D95763]" : "border-white/30"
              }`}>
                {selected === pm.id && <Check size={12} className="text-white" />}
              </div>
            </button>
          ))}
        </div>

        <button
          onClick={handleRetryPaymentSubmit}
          className="w-full py-3 bg-[#D95763] hover:bg-[#C94C57] text-white font-bold rounded transition-all mb-3"
        >
          Thanh Toán Lại
        </button>

        <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-white/60 hover:text-white transition-all">
          <ArrowLeft size={16} />
          <span>Về trang chủ</span>
        </Link>
      </div>
    </div>
  );
};

export default function PaymentResultPage() {
  const searchParams = useSearchParams();
  const status = searchParams.get("status") || searchParams.get("vnp_ResponseCode") || searchParams.get("resultCode");
  const isSuccess = status === "0" || status === "00" || status === "SUCCESS" || status === "COMPLETED";

  return isSuccess ? <TicketSuccess /> : <TicketFailed />;
}

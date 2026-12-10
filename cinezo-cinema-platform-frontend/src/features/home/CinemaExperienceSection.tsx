/* eslint-disable @next/next/no-img-element */
"use client";

import React, { memo } from "react";

const SERVICE_HIGHLIGHTS = [
  {
    id: "qr-ticket",
    illustration: "/illustrations/qr-ticket.svg",
    title: "Đặt vé & QR Check-in tức thì",
    description:
      "Chọn ghế trực quan theo sơ đồ phòng chiếu thật, nhận ngay vé điện tử QR trên điện thoại mà không cần xếp hàng in vé.",
  },
  {
    id: "cinema-hall",
    illustration: "/illustrations/cinema-hall.svg",
    title: "Phòng chiếu hiện đại, âm thanh sống động",
    description:
      "Lịch chiếu cập nhật theo thời gian thực với hệ thống màn ảnh lớn 2D, 3D, IMAX cùng ghế ngồi êm ái và combo bắp nước hấp dẫn.",
  },
  {
    id: "safe-payment",
    illustration: "/illustrations/safe-payment.svg",
    title: "Ưu đãi thành viên & Thanh toán an toàn",
    description:
      "Hỗ trợ VNPay, MoMo nhanh chóng, áp dụng mã giảm giá minh bạch, tích điểm đổi quà và giữ ghế an toàn trong suốt phiên đặt.",
  },
];

function CinemaExperienceSectionInner() {
  return (
    <section className="mt-16 sm:mt-20">
      <div className="mb-7 text-center">
        <h2 className="font-heading text-2xl font-bold text-[var(--cz-text)] sm:text-3xl">
          Trải nghiệm điện ảnh trọn vẹn tại Cinezo
        </h2>
        <p className="mt-2 text-sm text-[var(--cz-text-muted)] sm:text-base">
          Đặt vé nhanh gọn trên mọi thiết bị — từ điện thoại đến máy tính
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3 lg:gap-6">
        {SERVICE_HIGHLIGHTS.map((item) => (
          <div
            key={item.id}
            className="flex flex-col items-start gap-4 rounded-[8px] border border-[var(--cz-border)] bg-[var(--cz-window)] p-6 shadow-[var(--cz-shadow-window)] transition-transform duration-200 hover:-translate-y-0.5 hover:border-[var(--cz-border-strong)] sm:p-7"
          >
            <img
              src={item.illustration}
              alt={item.title}
              loading="lazy"
              className="h-20 w-20 shrink-0 object-contain select-none"
            />
            <div>
              <h3 className="font-heading text-lg font-bold text-[var(--cz-text)] sm:text-[19px]">
                {item.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--cz-text-muted)]">
                {item.description}
              </p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

const CinemaExperienceSection = memo(CinemaExperienceSectionInner);
export default CinemaExperienceSection;

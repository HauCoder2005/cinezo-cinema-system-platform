/* eslint-disable @next/next/no-img-element */
"use client";

import React, { memo } from "react";

const SERVICE_HIGHLIGHTS = [
  {
    id: "qr-ticket",
    illustration: "/illustrations/qr-ticket.svg",
    shortTitle: "Vé QR tức thì",
    title: "Đặt vé & QR Check-in tức thì",
    description:
      "Chọn ghế trực quan theo sơ đồ phòng chiếu thật, nhận ngay vé điện tử QR trên điện thoại mà không cần xếp hàng in vé.",
  },
  {
    id: "cinema-hall",
    illustration: "/illustrations/cinema-hall.svg",
    shortTitle: "Rạp 2D · 3D · IMAX",
    title: "Phòng chiếu hiện đại, âm thanh sống động",
    description:
      "Lịch chiếu cập nhật theo thời gian thực với hệ thống màn ảnh lớn 2D, 3D, IMAX cùng ghế ngồi êm ái và combo bắp nước hấp dẫn.",
  },
  {
    id: "safe-payment",
    illustration: "/illustrations/safe-payment.svg",
    shortTitle: "Thanh toán nhanh",
    title: "Ưu đãi thành viên & Thanh toán an toàn",
    description:
      "Hỗ trợ VNPay, MoMo nhanh chóng, áp dụng mã giảm giá minh bạch, tích điểm đổi quà và giữ ghế an toàn trong suốt phiên đặt.",
  },
];

function CinemaExperienceSectionInner() {
  return (
    <section className="mt-10 sm:mt-20">
      <div className="mb-4 text-center sm:mb-7">
        <h2 className="font-heading text-lg font-bold text-[var(--cz-text)] sm:text-3xl">
          <span className="sm:hidden">Tiện ích tại Cinezo</span>
          <span className="hidden sm:inline">Trải nghiệm điện ảnh trọn vẹn tại Cinezo</span>
        </h2>
        <p className="mt-2 hidden text-sm text-[var(--cz-text-muted)] sm:block sm:text-base">
          Đặt vé nhanh gọn trên mọi thiết bị — từ điện thoại đến máy tính
        </p>
      </div>

      <div className="grid grid-cols-3 gap-2.5 md:gap-5 lg:gap-6">
        {SERVICE_HIGHLIGHTS.map((item) => (
          <div
            key={item.id}
            className="flex flex-col items-center gap-2 rounded-[10px] border border-[var(--cz-border)] bg-[var(--cz-window)] p-3 text-center shadow-[var(--cz-shadow-window)] transition-transform duration-200 hover:-translate-y-0.5 hover:border-[var(--cz-border-strong)] md:items-start md:gap-4 md:rounded-[8px] md:p-6 md:text-left lg:p-7"
          >
            <img
              src={item.illustration}
              alt={item.title}
              loading="lazy"
              className="h-11 w-11 shrink-0 object-contain select-none md:h-20 md:w-20"
            />
            <div>
              <h3 className="font-heading text-xs font-bold leading-snug text-[var(--cz-text)] md:text-lg lg:text-[19px]">
                <span className="md:hidden">{item.shortTitle}</span>
                <span className="hidden md:inline">{item.title}</span>
              </h3>
              <p className="mt-2 hidden text-sm leading-relaxed text-[var(--cz-text-muted)] md:block">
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

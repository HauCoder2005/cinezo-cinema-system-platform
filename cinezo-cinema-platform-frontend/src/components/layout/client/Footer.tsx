"use client";

import React from "react";
import Link from "next/link";
import { PageContainer } from "@/components/ui/SectionWindow";
import CinezoLogo from "@/components/common/CinezoLogo";
import { IconChevronRight } from "@/components/icons/CinezoIcons";

export default function Footer() {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <footer className="relative mt-16 border-t border-transparent bg-[var(--cz-footer-bg)] text-white dark:border-[var(--cz-border)]">
      <PageContainer className="py-12 sm:py-14">
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-12">
          {/* Column 1: White Cinezo Logo & About */}
          <div className="lg:col-span-4">
            <Link href="/" className="inline-flex items-center no-underline">
              <CinezoLogo forceTone="dark" className="h-11 w-auto" />
            </Link>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/85">
              Hệ thống rạp chiếu phim & đặt vé trực tuyến Cinezo — không gian điện ảnh trẻ trung, thân thiện, đặt ghế nhanh chóng và nhận vé QR tức thì.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <span className="rounded-[4px] bg-white/12 px-3 py-1 text-xs font-bold text-white/95">
                2D · 3D · IMAX
              </span>
              <span className="rounded-[4px] bg-white/12 px-3 py-1 text-xs font-bold text-white/95">
                Dolby Atmos
              </span>
              <span className="rounded-[4px] bg-white/12 px-3 py-1 text-xs font-bold text-[#FFD166]">
                QR Check-in
              </span>
            </div>
          </div>

          {/* Column 2: Explore (Beta pink heading + 4px pink bar!) */}
          <div className="lg:col-span-3">
            <h3 className="inline-block border-b-4 border-[var(--cz-pink)] pb-2 font-heading text-base font-bold uppercase tracking-wider text-[var(--cz-pink)]">
              Khám phá Cinezo
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-white/90">
              <li>
                <Link
                  href="/movies?status=NOW_SHOWING"
                  className="inline-flex items-center gap-1.5 transition-colors hover:text-[#FFD166]"
                >
                  <IconChevronRight size={14} className="text-[var(--cz-pink)]" />
                  Phim đang chiếu
                </Link>
              </li>
              <li>
                <Link
                  href="/movies?status=COMING_SOON"
                  className="inline-flex items-center gap-1.5 transition-colors hover:text-[#FFD166]"
                >
                  <IconChevronRight size={14} className="text-[var(--cz-pink)]" />
                  Phim sắp chiếu
                </Link>
              </li>
              <li>
                <Link
                  href="/cinemas"
                  className="inline-flex items-center gap-1.5 transition-colors hover:text-[#FFD166]"
                >
                  <IconChevronRight size={14} className="text-[var(--cz-pink)]" />
                  Hệ thống cụm rạp
                </Link>
              </li>
              <li>
                <Link
                  href="/news"
                  className="inline-flex items-center gap-1.5 transition-colors hover:text-[#FFD166]"
                >
                  <IconChevronRight size={14} className="text-[var(--cz-pink)]" />
                  Tin mới & Ưu đãi
                </Link>
              </li>
              <li>
                <Link
                  href="/my-tickets"
                  className="inline-flex items-center gap-1.5 transition-colors hover:text-[#FFD166]"
                >
                  <IconChevronRight size={14} className="text-[var(--cz-pink)]" />
                  Tra cứu vé của tôi
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Policies & Membership */}
          <div className="lg:col-span-2">
            <h3 className="inline-block border-b-4 border-[var(--cz-pink)] pb-2 font-heading text-base font-bold uppercase tracking-wider text-[var(--cz-pink)]">
              Thành viên
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-white/90">
              <li>
                <Link
                  href="/register"
                  className="inline-flex items-center gap-1.5 transition-colors hover:text-[#FFD166]"
                >
                  <IconChevronRight size={14} className="text-[var(--cz-pink)]" />
                  Đăng ký thành viên
                </Link>
              </li>
              <li>
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1.5 transition-colors hover:text-[#FFD166]"
                >
                  <IconChevronRight size={14} className="text-[var(--cz-pink)]" />
                  Đăng nhập tài khoản
                </Link>
              </li>
              <li>
                <Link
                  href="/cinemas"
                  className="inline-flex items-center gap-1.5 transition-colors hover:text-[#FFD166]"
                >
                  <IconChevronRight size={14} className="text-[var(--cz-pink)]" />
                  Chính sách giá vé
                </Link>
              </li>
              <li>
                <Link
                  href="/news"
                  className="inline-flex items-center gap-1.5 transition-colors hover:text-[#FFD166]"
                >
                  <IconChevronRight size={14} className="text-[var(--cz-pink)]" />
                  Khuyến mãi định kỳ
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 4: Contact & Hotline */}
          <div className="lg:col-span-3">
            <h3 className="inline-block border-b-4 border-[var(--cz-pink)] pb-2 font-heading text-base font-bold uppercase tracking-wider text-[var(--cz-pink)]">
              Liên hệ hỗ trợ
            </h3>
            <div className="mt-4 space-y-2.5 text-sm text-white/90">
              <p className="font-bold text-white">CÔNG TY CỔ PHẦN CINEZO CINEMA</p>
              <p>
                Hotline:{" "}
                <strong className="font-mono text-base text-[#FFD166]">1900 1234</strong>
              </p>
              <p>Giờ hoạt động: 08:00 – 22:00 (Tất cả các ngày)</p>
              <p>
                Email: <strong className="text-white">support@cinezo.vn</strong>
              </p>
            </div>
          </div>
        </div>

        {/* Bottom Copyright & Scroll-to-Top */}
        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-white/15 pt-6 text-xs text-white/75">
          <span>© 2026 Cinezo Cinema Platform. Mọi quyền được bảo lưu.</span>

          <button
            type="button"
            onClick={scrollToTop}
            aria-label="Lên đầu trang"
            title="Lên đầu trang"
            className="inline-flex h-10 w-10 items-center justify-center rounded-[6px] border-2 border-[var(--cz-pink)] bg-white/10 text-white transition-colors hover:bg-[var(--cz-pink)] hover:text-slate-950"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M6.5 14.5L12 9l5.5 5.5"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>
      </PageContainer>
    </footer>
  );
}

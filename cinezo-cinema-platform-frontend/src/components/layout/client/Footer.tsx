"use client";

import React from "react";
import Link from "next/link";
import { PageContainer } from "@/components/ui/SectionWindow";
import CinezoLogo from "@/components/common/CinezoLogo";
import { IconChevronRight, IconChevronUp } from "@/components/icons/CinezoIcons";

export default function Footer() {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <footer className="relative mt-10 border-t border-transparent bg-[var(--cz-footer-bg)] text-white dark:border-[var(--cz-border)] sm:mt-16">
      <PageContainer className="py-8 sm:py-14">
        <div className="grid grid-cols-2 gap-x-6 gap-y-7 sm:gap-10 lg:grid-cols-12">
          {/* Column 1: White Cinezo Logo & About */}
          <div className="col-span-2 sm:col-span-1 lg:col-span-4">
            <Link href="/" className="inline-flex items-center no-underline">
              <CinezoLogo forceTone="dark" className="h-9 w-auto sm:h-11" />
            </Link>
            <p className="mt-4 hidden max-w-sm text-sm leading-relaxed text-white/85 sm:block">
              Hệ thống rạp chiếu phim & đặt vé trực tuyến Cinezo — không gian điện ảnh trẻ trung, thân thiện, đặt ghế nhanh chóng và nhận vé QR tức thì.
            </p>
            <div className="mt-3.5 flex flex-wrap gap-2 sm:mt-5">
              <span className="rounded-[4px] bg-white/12 px-2.5 py-1 text-[11px] font-bold text-white/95 sm:px-3 sm:text-xs">
                2D · 3D · IMAX
              </span>
              <span className="rounded-[4px] bg-white/12 px-2.5 py-1 text-[11px] font-bold text-white/95 sm:px-3 sm:text-xs">
                Dolby Atmos
              </span>
              <span className="rounded-[4px] bg-white/12 px-2.5 py-1 text-[11px] font-bold text-[#FFD166] sm:px-3 sm:text-xs">
                QR Check-in
              </span>
            </div>
          </div>

          {/* Column 2: Explore (Beta pink heading + 4px pink bar!) */}
          <div className="col-span-1 lg:col-span-3">
            <h3 className="inline-block border-b-4 border-[var(--cz-pink)] pb-1.5 font-heading text-sm font-bold uppercase tracking-wider text-[var(--cz-pink)] sm:pb-2 sm:text-base">
              <span className="sm:hidden">Khám phá</span>
              <span className="hidden sm:inline">Khám phá Cinezo</span>
            </h3>
            <ul className="mt-3 space-y-2 text-xs text-white/90 sm:mt-4 sm:space-y-2.5 sm:text-sm">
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
                  <span className="sm:hidden">Cụm rạp</span>
                  <span className="hidden sm:inline">Hệ thống cụm rạp</span>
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
                  <span className="sm:hidden">Vé của tôi</span>
                  <span className="hidden sm:inline">Tra cứu vé của tôi</span>
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Policies & Membership */}
          <div className="col-span-1 lg:col-span-2">
            <h3 className="inline-block border-b-4 border-[var(--cz-pink)] pb-1.5 font-heading text-sm font-bold uppercase tracking-wider text-[var(--cz-pink)] sm:pb-2 sm:text-base">
              Thành viên
            </h3>
            <ul className="mt-3 space-y-2 text-xs text-white/90 sm:mt-4 sm:space-y-2.5 sm:text-sm">
              <li>
                <Link
                  href="/register"
                  className="inline-flex items-center gap-1.5 transition-colors hover:text-[#FFD166]"
                >
                  <IconChevronRight size={14} className="text-[var(--cz-pink)]" />
                  <span className="sm:hidden">Đăng ký</span>
                  <span className="hidden sm:inline">Đăng ký thành viên</span>
                </Link>
              </li>
              <li>
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1.5 transition-colors hover:text-[#FFD166]"
                >
                  <IconChevronRight size={14} className="text-[var(--cz-pink)]" />
                  <span className="sm:hidden">Đăng nhập</span>
                  <span className="hidden sm:inline">Đăng nhập tài khoản</span>
                </Link>
              </li>
              <li>
                <Link
                  href="/cinemas"
                  className="inline-flex items-center gap-1.5 transition-colors hover:text-[#FFD166]"
                >
                  <IconChevronRight size={14} className="text-[var(--cz-pink)]" />
                  <span className="sm:hidden">Giá vé</span>
                  <span className="hidden sm:inline">Chính sách giá vé</span>
                </Link>
              </li>
              <li>
                <Link
                  href="/news"
                  className="inline-flex items-center gap-1.5 transition-colors hover:text-[#FFD166]"
                >
                  <IconChevronRight size={14} className="text-[var(--cz-pink)]" />
                  <span className="sm:hidden">Khuyến mãi</span>
                  <span className="hidden sm:inline">Khuyến mãi định kỳ</span>
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 4: Contact & Hotline */}
          <div className="col-span-2 sm:col-span-1 lg:col-span-3">
            <h3 className="inline-block border-b-4 border-[var(--cz-pink)] pb-1.5 font-heading text-sm font-bold uppercase tracking-wider text-[var(--cz-pink)] sm:pb-2 sm:text-base">
              <span className="sm:hidden">Hỗ trợ</span>
              <span className="hidden sm:inline">Liên hệ hỗ trợ</span>
            </h3>
            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-white/90 sm:mt-4 sm:block sm:space-y-2.5 sm:text-sm">
              <p className="hidden font-bold text-white sm:block">CÔNG TY CỔ PHẦN CINEZO CINEMA</p>
              <p>
                Hotline:{" "}
                <strong className="font-mono text-sm text-[#FFD166] sm:text-base">1900 1234</strong>
              </p>
              <p className="hidden sm:block">Giờ hoạt động: 08:00 – 22:00 (Tất cả các ngày)</p>
              <p>
                Email: <strong className="text-white">support@cinezo.vn</strong>
              </p>
            </div>
          </div>
        </div>

        {/* Bottom Copyright & Scroll-to-Top */}
        <div className="mt-7 flex flex-wrap items-center justify-between gap-4 border-t border-white/15 pt-5 text-xs text-white/75 sm:mt-10 sm:pt-6">
          <span>
            <span className="sm:hidden">© 2026 Cinezo Cinema</span>
            <span className="hidden sm:inline">© 2026 Cinezo Cinema Platform. Mọi quyền được bảo lưu.</span>
          </span>

          <button
            type="button"
            onClick={scrollToTop}
            aria-label="Lên đầu trang"
            title="Lên đầu trang"
            className="inline-flex h-10 w-10 items-center justify-center rounded-[6px] border-2 border-[var(--cz-pink)] bg-white/10 text-white transition-colors hover:bg-[var(--cz-pink)] hover:text-slate-950"
          >
            <IconChevronUp size={18} />
          </button>
        </div>
      </PageContainer>
    </footer>
  );
}

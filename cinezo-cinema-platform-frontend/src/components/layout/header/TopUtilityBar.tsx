"use client";

import React from "react";
import Link from "next/link";
import { PageContainer } from "@/components/ui/SectionWindow";
import { IconDashboard, IconPhone, IconTicket } from "@/components/icons/CinezoIcons";

interface TopUtilityBarProps {
  isAuthenticated: boolean;
  isStaffOrAdmin: boolean;
  onAdminNav: () => void;
}

export default function TopUtilityBar({
  isAuthenticated,
  isStaffOrAdmin,
  onAdminNav,
}: TopUtilityBarProps) {
  const hideOnMobile = isAuthenticated && !isStaffOrAdmin;

  return (
    <div
      className={`${hideOnMobile ? "hidden sm:block " : ""}border-b border-white/10 bg-[var(--cz-topbar)] text-white dark:border-[var(--cz-border)]`}
    >
      <PageContainer>
        <div className="flex h-8 items-center justify-between gap-4 text-xs sm:h-9 sm:text-[13px]">
          <div className="flex min-w-0 flex-1 items-center gap-2.5 text-white/90">
            <span className="inline-flex shrink-0 items-center gap-1.5">
              <IconPhone size={13} className="text-[#7DD3FC]" />
              <span>
                <span className="hidden sm:inline">Tổng đài: </span>
                <strong className="font-mono font-bold tracking-tight text-white">
                  1900 1234
                </strong>
              </span>
            </span>
            <span className="hidden text-white/30 sm:inline">|</span>
            <span className="hidden truncate font-medium text-white/85 sm:inline">
              Cinezo — Đặt vé nhanh, trải nghiệm điện ảnh vui mỗi ngày
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-3 whitespace-nowrap">
            {isAuthenticated ? (
              <>
                <Link
                  href="/my-tickets"
                  className="hidden items-center gap-1.5 font-semibold text-white/95 transition-colors hover:text-[#FFE082] sm:inline-flex"
                >
                  <IconTicket size={14} className="text-[#FF8FA3]" />
                  Vé của tôi
                </Link>
                {isStaffOrAdmin && (
                  <>
                    <span className="hidden text-white/30 sm:inline">|</span>
                    <button
                      type="button"
                      onClick={onAdminNav}
                      className="inline-flex items-center gap-1.5 font-bold text-[#FFD166] transition-colors hover:text-amber-200"
                    >
                      <IconDashboard size={13} />
                      Quản trị
                    </button>
                  </>
                )}
              </>
            ) : (
              <div className="flex items-center gap-2.5">
                <Link
                  href="/login"
                  className="font-semibold text-white/95 transition-colors hover:text-[#FFD166]"
                >
                  Đăng nhập
                </Link>
                <span className="text-white/35">|</span>
                <Link
                  href="/register"
                  className="font-bold text-[#FFD6DF] transition-colors hover:text-white"
                >
                  Đăng ký
                </Link>
              </div>
            )}
          </div>
        </div>
      </PageContainer>
    </div>
  );
}

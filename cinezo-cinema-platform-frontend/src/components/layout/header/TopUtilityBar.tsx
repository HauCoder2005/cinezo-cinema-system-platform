"use client";

import React from "react";
import Link from "next/link";
import { LayoutDashboard, Ticket } from "lucide-react";
import { PageContainer } from "@/components/ui/SectionWindow";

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
  return (
    <div className="border-b border-transparent bg-[var(--cz-topbar)] text-white dark:border-[var(--cz-border)]">
      <PageContainer>
        <div className="flex h-9 items-center justify-between gap-3 text-xs sm:text-[13px]">
          <div className="flex min-w-0 flex-1 items-center gap-3 text-white/90">
            <span className="hidden shrink-0 sm:inline">
              Hotline:{" "}
              <strong className="font-mono font-bold text-white">1900 1234</strong>
            </span>
            <span className="hidden shrink-0 text-white/35 sm:inline">|</span>
            <span className="truncate font-medium">
              Cinezo Cinema — Đặt vé nhanh, trải nghiệm rạp vui mỗi ngày
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-3.5 whitespace-nowrap">
            {isAuthenticated ? (
              <>
                <Link
                  href="/my-tickets"
                  className="hidden items-center gap-1.5 font-semibold text-white/95 transition-colors hover:text-[#FFE082] sm:inline-flex"
                >
                  <Ticket className="h-3.5 w-3.5 text-[#FF8FA3]" strokeWidth={2} />
                  Vé của tôi
                </Link>
                {isStaffOrAdmin && (
                  <>
                    <span className="hidden text-white/35 sm:inline">|</span>
                    <button
                      type="button"
                      onClick={onAdminNav}
                      className="inline-flex items-center gap-1.5 font-bold text-[#FFD166] transition-colors hover:text-amber-200"
                    >
                      <LayoutDashboard className="h-3.5 w-3.5" strokeWidth={2} />
                      Quản trị
                    </button>
                  </>
                )}
              </>
            ) : (
              <div className="flex items-center gap-2.5">
                <Link
                  href="/login"
                  className="font-semibold text-white transition-colors hover:text-[#FFD166]"
                >
                  Đăng nhập
                </Link>
                <span className="text-white/45">|</span>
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

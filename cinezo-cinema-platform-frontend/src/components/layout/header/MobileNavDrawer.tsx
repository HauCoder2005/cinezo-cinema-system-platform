"use client";

import React from "react";
import Link from "next/link";
import { IconDashboard, IconTicket } from "@/components/icons/CinezoIcons";

export interface NavItem {
  label: string;
  href: string;
}

interface MobileNavDrawerProps {
  open: boolean;
  navItems: NavItem[];
  isNavActive: (_href: string) => boolean;
  isAuthenticated: boolean;
  isStaffOrAdmin?: boolean;
  onAdminNav?: () => void;
  onClose: () => void;
}

export default function MobileNavDrawer({
  open,
  navItems,
  isNavActive,
  isAuthenticated,
  isStaffOrAdmin = false,
  onAdminNav,
  onClose,
}: MobileNavDrawerProps) {
  if (!open) return null;

  return (
    <div className="border-t border-[var(--cz-border)] py-3.5 lg:hidden">
      <div className="flex flex-col gap-1">
        {navItems.map((item) => {
          const active = isNavActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onClose}
              className={`rounded-[8px] px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                active
                  ? "bg-[var(--cz-brand-blue-soft)] text-[var(--cz-brand-blue)]"
                  : "text-[var(--cz-text)] hover:bg-[var(--cz-elevated)]"
              }`}
            >
              {item.label}
            </Link>
          );
        })}

        {isAuthenticated ? (
          <div className="mt-2 flex flex-col gap-1 border-t border-[var(--cz-border)] pt-2.5 sm:hidden">
            <Link
              href="/my-tickets"
              onClick={onClose}
              className="flex items-center gap-2 rounded-[8px] px-3.5 py-2.5 text-sm font-semibold text-[var(--cz-text)] hover:bg-[var(--cz-elevated)]"
            >
              <IconTicket size={15} className="text-[var(--cz-accent)]" />
              Vé của tôi
            </Link>
            {isStaffOrAdmin && onAdminNav && (
              <button
                type="button"
                onClick={onAdminNav}
                className="flex items-center gap-2 rounded-[8px] px-3.5 py-2.5 text-left text-sm font-semibold text-amber-600 hover:bg-amber-500/10 dark:text-amber-400"
              >
                <IconDashboard size={15} />
                Trang quản trị
              </button>
            )}
          </div>
        ) : (
          <div className="mt-3 flex gap-2.5 border-t border-[var(--cz-border)] pt-3">
            <Link
              href="/login"
              onClick={onClose}
              className="flex h-10 flex-1 items-center justify-center rounded-full border border-[var(--cz-border-strong)] text-sm font-semibold text-[var(--cz-text)] transition-colors hover:bg-[var(--cz-elevated)]"
            >
              Đăng nhập
            </Link>
            <Link
              href="/movies"
              onClick={onClose}
              className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-[var(--cz-accent)] text-sm font-bold text-white transition-colors hover:bg-[var(--cz-accent-hover)]"
            >
              <IconTicket size={15} className="-rotate-12" />
              Mua vé
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

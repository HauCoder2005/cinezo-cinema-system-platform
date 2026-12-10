"use client";

import React from "react";
import Link from "next/link";

export interface NavItem {
  label: string;
  href: string;
}

interface MobileNavDrawerProps {
  open: boolean;
  navItems: NavItem[];
  isNavActive: (_href: string) => boolean;
  isAuthenticated: boolean;
  onClose: () => void;
}

export default function MobileNavDrawer({
  open,
  navItems,
  isNavActive,
  isAuthenticated,
  onClose,
}: MobileNavDrawerProps) {
  if (!open) return null;

  return (
    <div className="border-t border-[var(--cz-border)] py-4 lg:hidden">
      <div className="flex flex-col gap-1.5">
        {navItems.map((item) => {
          const active = isNavActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onClose}
              className={`rounded-[6px] px-4 py-3 text-sm font-bold ${
                active
                  ? "bg-[var(--cz-brand-blue-soft)] text-[var(--cz-brand-blue)]"
                  : "text-[var(--cz-text)] hover:bg-[var(--cz-elevated)]"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
        {!isAuthenticated && (
          <div className="mt-3 flex gap-2.5 border-t border-[var(--cz-border)] pt-3.5">
            <Link
              href="/login"
              onClick={onClose}
              className="flex-1 rounded-[6px] border border-[var(--cz-border-strong)] py-2.5 text-center text-sm font-bold text-[var(--cz-text)]"
            >
              Đăng nhập
            </Link>
            <Link
              href="/register"
              onClick={onClose}
              className="flex-1 rounded-[6px] bg-[var(--cz-accent)] py-2.5 text-center text-sm font-bold text-white"
            >
              Đăng ký
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

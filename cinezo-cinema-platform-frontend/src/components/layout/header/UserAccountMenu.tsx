/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  IconDashboard,
  IconLogout,
  IconTicket,
  IconUser,
} from "@/components/icons/CinezoIcons";
import { resolveMediaUrl } from "@/utils/media";
import type { User } from "@/contexts/AuthContext";

interface UserAccountMenuProps {
  user: User;
  isStaffOrAdmin: boolean;
  onAdminNav: () => void;
  onLogout: () => void;
}

function resolveAvatarUrl(avatarUrl?: string): string | undefined {
  if (!avatarUrl || !avatarUrl.trim()) return undefined;
  return resolveMediaUrl(avatarUrl, "");
}

export default function UserAccountMenu({
  user,
  isStaffOrAdmin,
  onAdminNav,
  onLogout,
}: UserAccountMenuProps) {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const avatarUrl = avatarFailed ? undefined : resolveAvatarUrl(user.avatar);
  const initial = (user.fullName || user.email || "U").trim().charAt(0).toUpperCase();

  useEffect(() => {
    if (!menuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  return (
    <div className="relative" ref={menuRef}>
      {/* Avatar-only trigger button */}
      <button
        type="button"
        onClick={() => setMenuOpen((prev) => !prev)}
        title={user.fullName || user.email || "Tài khoản"}
        aria-label={user.fullName ? `Tài khoản ${user.fullName}` : "Mở menu tài khoản"}
        aria-expanded={menuOpen}
        aria-haspopup="menu"
        className="inline-flex h-10 w-10 items-center justify-center overflow-hidden rounded-[6px] border border-[var(--cz-border-strong)] bg-[var(--cz-elevated)] p-0 transition-colors hover:border-[var(--cz-brand-blue)]"
      >
        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt={user.fullName || "Avatar"}
            onError={() => setAvatarFailed(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <span className="flex h-full w-full items-center justify-center bg-[var(--cz-accent)] text-sm font-extrabold text-white">
            {initial}
          </span>
        )}
      </button>

      {menuOpen && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-60 overflow-hidden rounded-[8px] border border-[var(--cz-border-strong)] bg-[var(--cz-window)] p-1.5 shadow-[var(--cz-shadow-popover)]"
        >
          <div className="border-b border-[var(--cz-border)] px-3 py-2.5">
            <p className="truncate text-sm font-bold text-[var(--cz-text)]">
              {user.fullName || "Tài khoản"}
            </p>
            <p className="truncate text-xs text-[var(--cz-text-muted)]">{user.email}</p>
          </div>
          <div className="mt-1 flex flex-col gap-0.5">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                router.push("/profile");
              }}
              className="flex w-full items-center gap-2.5 rounded-[6px] px-3 py-2.5 text-left text-sm font-semibold text-[var(--cz-text)] hover:bg-[var(--cz-elevated)]"
            >
              <IconUser size={16} className="text-[var(--cz-text-muted)]" />
              Hồ sơ cá nhân
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                router.push("/my-tickets");
              }}
              className="flex w-full items-center gap-2.5 rounded-[6px] px-3 py-2.5 text-left text-sm font-semibold text-[var(--cz-text)] hover:bg-[var(--cz-elevated)]"
            >
              <IconTicket size={16} className="text-[var(--cz-text-muted)]" />
              Vé của tôi
            </button>
            {isStaffOrAdmin && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onAdminNav();
                }}
                className="flex w-full items-center gap-2.5 rounded-[6px] px-3 py-2.5 text-left text-sm font-semibold text-[var(--cz-text)] hover:bg-[var(--cz-elevated)]"
              >
                <IconDashboard size={16} className="text-[var(--cz-accent)]" />
                Trang quản trị
              </button>
            )}
            <div className="my-1 border-t border-[var(--cz-border)]" />
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                onLogout();
              }}
              className="flex w-full items-center gap-2.5 rounded-[6px] px-3 py-2.5 text-left text-sm font-semibold text-[var(--cz-danger)] hover:bg-[var(--cz-danger-soft)]"
            >
              <IconLogout size={16} />
              Đăng xuất
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

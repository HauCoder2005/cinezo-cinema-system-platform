/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, LayoutDashboard, LogOut, Ticket, User as UserIcon } from "lucide-react";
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
      {/* Sleek Pill Avatar Trigger */}
      <button
        type="button"
        onClick={() => setMenuOpen((prev) => !prev)}
        title={user.fullName || user.email || "Tài khoản"}
        aria-label={user.fullName ? `Tài khoản ${user.fullName}` : "Mở menu tài khoản"}
        aria-expanded={menuOpen}
        aria-haspopup="menu"
        className={`inline-flex h-9 items-center gap-1.5 rounded-full border p-0.5 pr-2 transition-all ${
          menuOpen
            ? "border-[var(--cz-brand-blue)] bg-[var(--cz-elevated)] ring-2 ring-[var(--cz-brand-blue)]/20"
            : "border-[var(--cz-border)] bg-[var(--cz-elevated)]/80 hover:border-[var(--cz-border-strong)] hover:bg-[var(--cz-elevated)]"
        }`}
      >
        <span className="flex h-7.5 w-7.5 items-center justify-center overflow-hidden rounded-full bg-[var(--cz-accent)] text-xs font-extrabold text-white">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={user.fullName || "Avatar"}
              onError={() => setAvatarFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            initial
          )}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-[var(--cz-text-muted)] transition-transform duration-150 ${
            menuOpen ? "rotate-180 text-[var(--cz-text)]" : ""
          }`}
          strokeWidth={2}
        />
      </button>

      {menuOpen && (
        <div
          role="menu"
          className="absolute right-0 mt-2.5 w-64 overflow-hidden rounded-[12px] border border-[var(--cz-border-strong)] bg-[var(--cz-window)]/95 p-1.5 shadow-[var(--cz-shadow-popover)] backdrop-blur-xl"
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
              className="flex w-full items-center gap-2.5 rounded-[8px] px-3 py-2 text-left text-sm font-medium text-[var(--cz-text)] transition-colors hover:bg-[var(--cz-elevated)]"
            >
              <UserIcon className="h-4 w-4 text-[var(--cz-text-muted)]" strokeWidth={1.85} />
              Hồ sơ cá nhân
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                router.push("/my-tickets");
              }}
              className="flex w-full items-center gap-2.5 rounded-[8px] px-3 py-2 text-left text-sm font-medium text-[var(--cz-text)] transition-colors hover:bg-[var(--cz-elevated)]"
            >
              <Ticket className="h-4 w-4 text-[var(--cz-text-muted)]" strokeWidth={1.85} />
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
                className="flex w-full items-center gap-2.5 rounded-[8px] px-3 py-2 text-left text-sm font-medium text-[var(--cz-text)] transition-colors hover:bg-[var(--cz-elevated)]"
              >
                <LayoutDashboard className="h-4 w-4 text-amber-500" strokeWidth={1.85} />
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
              className="flex w-full items-center gap-2.5 rounded-[8px] px-3 py-2 text-left text-sm font-semibold text-[var(--cz-danger)] transition-colors hover:bg-[var(--cz-danger-soft)]"
            >
              <LogOut className="h-4 w-4" strokeWidth={1.85} />
              Đăng xuất
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

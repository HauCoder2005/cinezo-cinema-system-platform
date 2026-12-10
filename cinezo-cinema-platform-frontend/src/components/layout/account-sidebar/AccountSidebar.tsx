/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { notify } from "@/lib/notifications";
import { useAuth } from "@/contexts/AuthContext";
import { Avatar as AvatarModel } from "@/types/data/user/avatar";
import { getRoleLabel, isManagementRole } from "@/types/role";
import { resolveMediaUrl } from "@/utils/media";
import {
  IconDashboard,
  IconLoader,
  IconLock,
  IconLogout,
  IconTicket,
  IconUser,
} from "@/components/icons/CinezoIcons";

function getInitials(name?: string) {
  if (!name) return "CZ";
  return name
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

export default function AccountSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, refreshUser, logout } = useAuth();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  const isProfile =
    pathname === "/profile" || pathname.startsWith("/account/profile");
  const isMyTickets = pathname.startsWith("/my-tickets");
  const isChangePassword =
    pathname === "/change-password" ||
    pathname.startsWith("/account/change-password");
  const isStaffOrAdmin = Boolean(user?.role && isManagementRole(user.role));

  const handleChangeAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    e.target.value = "";

    if (!file.type.startsWith("image/")) {
      notify.error("Vui lòng chọn tệp hình ảnh hợp lệ");
      return;
    }

    if (file.size > 1 * 1024 * 1024) {
      notify.error("Ảnh đại diện không được vượt quá 1MB");
      return;
    }

    const previewUrl = URL.createObjectURL(file);
    setAvatarPreview(previewUrl);
    setAvatarFailed(false);

    try {
      setIsUploading(true);
      await AvatarModel.uploadAvatar(file);
      notify.success("Cập nhật ảnh đại diện thành công!");
      await refreshUser?.();
    } catch (error) {
      console.error(error);
      notify.error("Cập nhật ảnh đại diện thất bại");
      setAvatarPreview(null);
    } finally {
      setIsUploading(false);
    }
  };

  useEffect(() => {
    return () => {
      if (avatarPreview) {
        URL.revokeObjectURL(avatarPreview);
      }
    };
  }, [avatarPreview]);

  const handleLogout = async () => {
    await logout();
    notify.success("Đăng xuất thành công!");
    router.push("/login");
  };

  const resolvedUserAvatar =
    !avatarFailed && user?.avatar ? resolveMediaUrl(user.avatar, "") : "";
  const avatarSrc = avatarPreview || resolvedUserAvatar || null;
  const roleLabel = user?.role ? getRoleLabel(user.role) : "Thành viên";

  const navItems = [
    {
      id: "profile",
      label: "Thông tin tài khoản",
      href: "/profile",
      active: isProfile,
      icon: IconUser,
    },
    {
      id: "tickets",
      label: "Vé của tôi",
      href: "/my-tickets",
      active: isMyTickets,
      icon: IconTicket,
    },
    {
      id: "change-password",
      label: "Đổi mật khẩu",
      href: "/change-password",
      active: isChangePassword,
      icon: IconLock,
    },
  ];

  return (
    <aside className="w-full shrink-0 lg:w-[290px]">
      <div className="overflow-hidden rounded-[10px] border border-[var(--cz-border)] bg-[var(--cz-window)] shadow-[var(--cz-shadow-window)]">
        {/* Identity Summary */}
        <div className="border-b border-[var(--cz-border)] p-5">
          <div className="flex items-center gap-3.5">
            <button
              type="button"
              onClick={() => !isUploading && fileInputRef.current?.click()}
              disabled={isUploading}
              title="Nhấn để đổi ảnh đại diện"
              aria-label="Đổi ảnh đại diện"
              className="group relative h-14 w-14 shrink-0 overflow-hidden rounded-[10px] border border-[var(--cz-border-strong)] bg-[var(--cz-elevated)] focus-visible:outline-2 focus-visible:outline-[var(--cz-brand-blue)]"
            >
              {avatarSrc ? (
                <img
                  src={avatarSrc}
                  alt={user?.fullName || "Avatar"}
                  onError={() => setAvatarFailed(true)}
                  className={`h-full w-full object-cover transition-transform duration-200 ${
                    isUploading ? "opacity-55" : "group-hover:scale-105"
                  }`}
                />
              ) : (
                <span className="flex h-full w-full items-center justify-center bg-[var(--cz-accent)] font-heading text-base font-bold text-white">
                  {getInitials(user?.fullName)}
                </span>
              )}

              <span
                className={`absolute inset-0 flex items-center justify-center bg-black/55 text-[11px] font-bold text-white transition-opacity ${
                  isUploading
                    ? "opacity-100"
                    : "opacity-0 group-hover:opacity-100"
                }`}
              >
                {isUploading ? <IconLoader size={18} /> : "Đổi ảnh"}
              </span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleChangeAvatar}
              disabled={isUploading}
            />

            <div className="min-w-0 flex-1">
              <p
                className="truncate font-heading text-base font-bold text-[var(--cz-text)]"
                title={user?.fullName || undefined}
              >
                {user?.fullName || "Thành viên Cinezo"}
              </p>
              <p
                className="mt-0.5 truncate text-xs font-medium text-[var(--cz-text-muted)]"
                title={user?.email || undefined}
              >
                {user?.email || "Chưa có email"}
              </p>
              <div className="mt-2 flex items-center gap-2">
                <span className="inline-flex items-center rounded-[5px] bg-[var(--cz-brand-blue-soft)] px-2 py-0.5 text-[11px] font-bold text-[var(--cz-brand-blue)]">
                  {roleLabel}
                </span>
                <button
                  type="button"
                  onClick={() => !isUploading && fileInputRef.current?.click()}
                  disabled={isUploading}
                  className="text-[11px] font-bold text-[var(--cz-text-muted)] transition-colors hover:text-[var(--cz-brand-blue)] disabled:opacity-50"
                >
                  {isUploading ? "Đang tải..." : "Đổi avatar"}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Clean Navigation Matching Dashboard & Home Style */}
        <nav aria-label="Điều hướng tài khoản" className="p-2.5">
          <div className="flex flex-col gap-1">
            {navItems.map((item) => {
              const IconComp = item.icon;
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  aria-current={item.active ? "page" : undefined}
                  className={`relative flex items-center gap-3 rounded-[8px] border px-3.5 py-2.5 text-sm transition-colors ${
                    item.active
                      ? "border-[var(--cz-border)] bg-[var(--cz-elevated)] font-bold text-[var(--cz-text)]"
                      : "border-transparent font-semibold text-[var(--cz-text-muted)] hover:bg-[var(--cz-elevated)]/60 hover:text-[var(--cz-text)]"
                  }`}
                >
                  {item.active && (
                    <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-[3px] bg-[var(--cz-accent)]" />
                  )}
                  <IconComp size={20} className="shrink-0" />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}

            {isStaffOrAdmin && (
              <Link
                href="/admin"
                className="flex items-center gap-3 rounded-[8px] border border-transparent px-3.5 py-2.5 text-sm font-semibold text-[var(--cz-text-muted)] transition-colors hover:bg-[var(--cz-elevated)]/60 hover:text-[var(--cz-text)]"
              >
                <IconDashboard size={20} className="shrink-0" />
                <span className="truncate">Trang quản trị</span>
              </Link>
            )}
          </div>

          <div className="my-2.5 border-t border-[var(--cz-border)]" />

          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-[8px] px-3.5 py-2.5 text-sm font-semibold text-[var(--cz-danger)] transition-colors hover:bg-[var(--cz-danger-soft)]"
          >
            <IconLogout size={18} className="shrink-0" />
            <span>Đăng xuất</span>
          </button>
        </nav>
      </div>
    </aside>
  );
}

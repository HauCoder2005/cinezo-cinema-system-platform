"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import dayjs from "dayjs";
import { useMutation } from "@tanstack/react-query";
import { notify } from "@/lib/notifications";
import { useAuth } from "@/contexts/AuthContext";
import { IUser } from "@/types/data/auth/type";
import { Profile } from "@/types/data/user/user";
import AccountSidebar from "@/components/layout/account-sidebar/AccountSidebar";
import { PageContainer } from "@/components/ui/SectionWindow";
import {
  IconArrowUpRight,
  IconCalendar,
  IconCheckCircle,
  IconLoader,
  IconMail,
  IconPhone,
  IconShield,
  IconTicket,
  IconUser,
  IconUserBadge,
} from "@/components/icons/CinezoIcons";

export default function AccountProfilePage() {
  const { user, refreshUser } = useAuth();
  const [editing, setEditing] = useState(false);

  const form = useForm<IUser>({
    defaultValues: {
      fullName: "",
      email: "",
      phone: "",
      createdAt: "",
    },
  });

  useEffect(() => {
    if (!user) return;

    form.reset({
      fullName: user.fullName || "",
      email: user.email || "",
      phone: user.phone || "",
      createdAt: user.createdAt
        ? dayjs(user.createdAt).format("DD/MM/YYYY")
        : "",
    });
  }, [user, form]);

  const updateProfileMutation = useMutation({
    mutationFn: (payload: { fullName?: string; phone?: string }) =>
      Profile.editProfile(payload),
  });

  const onSubmit = (values: IUser) => {
    updateProfileMutation.mutate(
      {
        fullName: values.fullName?.trim(),
        phone: values.phone?.trim(),
      },
      {
        onSuccess: async () => {
          notify.success("Cập nhật thông tin thành công!");
          setEditing(false);
          await refreshUser();
        },
        onError: (err: any) => {
          notify.error(err?.message || "Cập nhật thông tin thất bại!");
        },
      },
    );
  };

  const cancelEdit = () => {
    if (user) {
      form.reset({
        fullName: user.fullName || "",
        email: user.email || "",
        phone: user.phone || "",
        createdAt: user.createdAt
          ? dayjs(user.createdAt).format("DD/MM/YYYY")
          : "",
      });
    }
    setEditing(false);
  };

  const formattedJoinDate = user?.createdAt
    ? dayjs(user.createdAt).format("DD/MM/YYYY")
    : "Chưa rõ";

  const inputBase =
    "h-11 w-full rounded-[6px] border border-[var(--cz-border-strong)] bg-[var(--cz-elevated)] px-3.5 text-sm font-medium text-[var(--cz-text)] placeholder:text-[var(--cz-text-subtle)] transition-colors focus:border-[var(--cz-brand-blue)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-65";

  return (
    <main className="min-h-[calc(100vh-124px)] bg-[var(--cz-canvas)] py-8 text-[var(--cz-text)] sm:py-10">
      <PageContainer>
        {/* Page Heading */}
        <div className="mb-6">
          <h1 className="font-heading text-2xl font-bold text-[var(--cz-text)] sm:text-3xl">
            Tài khoản cá nhân
          </h1>
          <p className="mt-1 text-sm text-[var(--cz-text-muted)]">
            Quản lý thông tin hồ sơ, liên hệ và bảo mật tài khoản Cinezo của bạn.
          </p>
        </div>

        <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
          <AccountSidebar />

          {/* Main Content Column */}
          <div className="min-w-0 flex-1 space-y-5">
            <section className="overflow-hidden rounded-[10px] border border-[var(--cz-border)] bg-[var(--cz-window)] shadow-[var(--cz-shadow-window)]">
              {/* Panel Header */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--cz-border)] px-5 py-4 sm:px-6 sm:py-5">
                <div className="flex items-center gap-3">
                  <IconUserBadge size={28} className="shrink-0" />
                  <div>
                    <h2 className="font-heading text-lg font-bold text-[var(--cz-text)] sm:text-xl">
                      Hồ sơ cá nhân
                    </h2>
                    <p className="text-xs text-[var(--cz-text-muted)] sm:text-sm">
                      Thông tin dùng để nhận vé điện tử và liên hệ khi đặt chỗ
                    </p>
                  </div>
                </div>

                {!editing ? (
                  <button
                    type="button"
                    onClick={() => setEditing(true)}
                    className="inline-flex h-9 items-center gap-2 rounded-[6px] border border-[var(--cz-border-strong)] bg-[var(--cz-elevated)] px-4 text-sm font-bold text-[var(--cz-text)] transition-colors hover:border-[var(--cz-brand-blue)] hover:text-[var(--cz-brand-blue)]"
                  >
                    Chỉnh sửa
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={cancelEdit}
                      disabled={updateProfileMutation.isPending}
                      className="inline-flex h-9 items-center rounded-[6px] border border-[var(--cz-border-strong)] bg-[var(--cz-elevated)] px-4 text-sm font-bold text-[var(--cz-text-muted)] transition-colors hover:text-[var(--cz-text)] disabled:opacity-50"
                    >
                      Hủy
                    </button>
                    <button
                      type="button"
                      onClick={form.handleSubmit(onSubmit)}
                      disabled={updateProfileMutation.isPending}
                      className="inline-flex h-9 items-center gap-2 rounded-[6px] bg-[var(--cz-accent)] px-4 text-sm font-bold text-white transition-colors hover:bg-[var(--cz-accent-hover)] disabled:opacity-60"
                    >
                      {updateProfileMutation.isPending && (
                        <IconLoader size={15} />
                      )}
                      {updateProfileMutation.isPending
                        ? "Đang lưu..."
                        : "Lưu thay đổi"}
                    </button>
                  </div>
                )}
              </div>

              {/* Panel Body */}
              <div className="p-5 sm:p-6">
                {!editing ? (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {/* Full Name */}
                    <div className="rounded-[8px] border border-[var(--cz-border)] bg-[var(--cz-elevated)]/60 p-4">
                      <div className="flex items-center gap-2.5">
                        <IconUser size={20} className="shrink-0" />
                        <span className="text-xs font-semibold text-[var(--cz-text-muted)]">
                          Họ và tên
                        </span>
                      </div>
                      <p className="mt-2.5 text-[15px] font-bold text-[var(--cz-text)]">
                        {user?.fullName || "Chưa cập nhật"}
                      </p>
                    </div>

                    {/* Email */}
                    <div className="rounded-[8px] border border-[var(--cz-border)] bg-[var(--cz-elevated)]/60 p-4">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <IconMail size={20} className="shrink-0" />
                          <span className="text-xs font-semibold text-[var(--cz-text-muted)]">
                            Địa chỉ email
                          </span>
                        </div>
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--cz-success)]">
                          <IconCheckCircle size={14} />
                          Chính
                        </span>
                      </div>
                      <p className="mt-2.5 truncate text-[15px] font-bold text-[var(--cz-text)]" title={user?.email || undefined}>
                        {user?.email || "Chưa cập nhật"}
                      </p>
                    </div>

                    {/* Phone */}
                    <div className="rounded-[8px] border border-[var(--cz-border)] bg-[var(--cz-elevated)]/60 p-4">
                      <div className="flex items-center gap-2.5">
                        <IconPhone size={20} className="shrink-0" />
                        <span className="text-xs font-semibold text-[var(--cz-text-muted)]">
                          Số điện thoại
                        </span>
                      </div>
                      <div className="mt-2.5 flex items-center justify-between gap-2">
                        <p className="text-[15px] font-bold text-[var(--cz-text)] tabular-nums">
                          {user?.phone || (
                            <span className="font-medium text-[var(--cz-text-subtle)]">
                              Chưa cập nhật
                            </span>
                          )}
                        </p>
                        {!user?.phone && (
                          <button
                            type="button"
                            onClick={() => setEditing(true)}
                            className="text-xs font-bold text-[var(--cz-brand-blue)] hover:underline"
                          >
                            Bổ sung
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Joined Date */}
                    <div className="rounded-[8px] border border-[var(--cz-border)] bg-[var(--cz-elevated)]/60 p-4">
                      <div className="flex items-center gap-2.5">
                        <IconCalendar size={20} className="shrink-0" />
                        <span className="text-xs font-semibold text-[var(--cz-text-muted)]">
                          Ngày tham gia
                        </span>
                      </div>
                      <p className="mt-2.5 text-[15px] font-bold text-[var(--cz-text)] tabular-nums">
                        {formattedJoinDate}
                      </p>
                    </div>
                  </div>
                ) : (
                  <form
                    onSubmit={form.handleSubmit(onSubmit)}
                    className="grid grid-cols-1 gap-4 sm:grid-cols-2"
                  >
                    <div>
                      <label
                        htmlFor="profile-fullName"
                        className="mb-1.5 block text-sm font-bold text-[var(--cz-text)]"
                      >
                        Họ và tên
                      </label>
                      <input
                        id="profile-fullName"
                        {...form.register("fullName", {
                          required: "Vui lòng nhập họ và tên",
                        })}
                        placeholder="Nhập họ và tên của bạn"
                        className={inputBase}
                      />
                      {form.formState.errors.fullName && (
                        <p className="mt-1 text-xs font-semibold text-[var(--cz-danger)]">
                          {form.formState.errors.fullName.message}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="profile-email"
                        className="mb-1.5 block text-sm font-bold text-[var(--cz-text)]"
                      >
                        Email (không thể thay đổi)
                      </label>
                      <input
                        id="profile-email"
                        disabled
                        {...form.register("email")}
                        className={inputBase}
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="profile-phone"
                        className="mb-1.5 block text-sm font-bold text-[var(--cz-text)]"
                      >
                        Số điện thoại
                      </label>
                      <input
                        id="profile-phone"
                        {...form.register("phone")}
                        placeholder="Ví dụ: 0912345678"
                        className={inputBase}
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="profile-createdAt"
                        className="mb-1.5 block text-sm font-bold text-[var(--cz-text)]"
                      >
                        Ngày tham gia
                      </label>
                      <input
                        id="profile-createdAt"
                        disabled
                        {...form.register("createdAt")}
                        className={inputBase}
                      />
                    </div>
                  </form>
                )}
              </div>
            </section>

            {/* Compact Related Shortcuts */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Link
                href="/my-tickets"
                className="group flex items-center justify-between gap-3 rounded-[10px] border border-[var(--cz-border)] bg-[var(--cz-window)] p-4 shadow-[var(--cz-shadow-window)] transition-colors hover:border-[var(--cz-border-strong)]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <IconTicket size={28} className="shrink-0" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[var(--cz-text)] group-hover:text-[var(--cz-brand-blue)]">
                      Vé điện tử của tôi
                    </p>
                    <p className="truncate text-xs text-[var(--cz-text-muted)]">
                      Tra cứu lịch sử đặt vé và mã QR vào rạp
                    </p>
                  </div>
                </div>
                <IconArrowUpRight
                  size={16}
                  className="shrink-0 text-[var(--cz-text-subtle)] transition-colors group-hover:text-[var(--cz-brand-blue)]"
                />
              </Link>

              <Link
                href="/change-password"
                className="group flex items-center justify-between gap-3 rounded-[10px] border border-[var(--cz-border)] bg-[var(--cz-window)] p-4 shadow-[var(--cz-shadow-window)] transition-colors hover:border-[var(--cz-border-strong)]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <IconShield size={28} className="shrink-0" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[var(--cz-text)] group-hover:text-[var(--cz-brand-blue)]">
                      Bảo mật & Đổi mật khẩu
                    </p>
                    <p className="truncate text-xs text-[var(--cz-text-muted)]">
                      Cập nhật mật khẩu với xác thực mã OTP qua email
                    </p>
                  </div>
                </div>
                <IconArrowUpRight
                  size={16}
                  className="shrink-0 text-[var(--cz-text-subtle)] transition-colors group-hover:text-[var(--cz-brand-blue)]"
                />
              </Link>
            </div>
          </div>
        </div>
      </PageContainer>
    </main>
  );
}

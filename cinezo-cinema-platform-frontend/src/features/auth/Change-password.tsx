"use client";

import React, { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { useMutation } from "@tanstack/react-query";
import { notify } from "@/lib/notifications";
import AccountSidebar from "@/components/layout/account-sidebar/AccountSidebar";
import { PageContainer } from "@/components/ui/SectionWindow";
import { ChangePassword } from "@/types/data/user/changePassword";
import {
  IconEye,
  IconEyeOff,
  IconKey,
  IconLoader,
  IconLock,
  IconMail,
  IconShield,
} from "@/components/icons/CinezoIcons";

interface FormData {
  otp: string;
  newPassword: string;
  confirmNewPassword: string;
}

export default function ChangePasswordPage() {
  const [otpSent, setOtpSent] = useState(false);
  const [resendCountdown, setResendCountdown] = useState(0);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const form = useForm<FormData>({
    defaultValues: { otp: "", newPassword: "", confirmNewPassword: "" },
  });

  const { mutate: sendOtp } = useMutation({
    mutationFn: () => ChangePassword.sendOtp(),
    onSuccess: () => {
      notify.success("Mã OTP đã được gửi tới email của bạn!");
      setOtpSent(true);
      setResendCountdown(60);
    },
    onError: () => notify.error("Gửi OTP thất bại, vui lòng thử lại"),
  });

  const handleSendOtp = () => {
    setSendingOtp(true);
    sendOtp(undefined, { onSettled: () => setSendingOtp(false) });
  };

  useEffect(() => {
    if (resendCountdown <= 0) return;
    const timer = setInterval(() => setResendCountdown((prev) => prev - 1), 1000);
    return () => clearInterval(timer);
  }, [resendCountdown]);

  const { mutate: changePassword, isPending: isChanging } = useMutation({
    mutationFn: (data: { otp: string; newPassword: string }) =>
      ChangePassword.verify(data),
    onSuccess: () => {
      notify.success("Đổi mật khẩu thành công!");
      form.reset();
      setOtpSent(false);
    },
    onError: () => notify.error("Đổi mật khẩu thất bại, vui lòng thử lại"),
  });

  const onSubmit = (data: FormData) => {
    if (!otpSent) return notify.error("Vui lòng gửi mã OTP trước khi đổi mật khẩu");
    if (!data.otp.trim()) return notify.error("Vui lòng nhập mã xác nhận OTP");
    if (data.newPassword !== data.confirmNewPassword)
      return notify.error("Mật khẩu mới không khớp");
    if (data.newPassword.length < 6)
      return notify.error("Mật khẩu phải có ít nhất 6 ký tự");

    changePassword({ otp: data.otp.trim(), newPassword: data.newPassword });
  };

  const inputBase =
    "h-11 w-full rounded-[6px] border border-[var(--cz-border-strong)] bg-[var(--cz-elevated)] pl-10 pr-11 text-sm font-medium text-[var(--cz-text)] placeholder:text-[var(--cz-text-subtle)] transition-colors focus:border-[var(--cz-brand-blue)] focus:outline-none";

  return (
    <main className="min-h-[calc(100vh-124px)] bg-[var(--cz-canvas)] py-8 text-[var(--cz-text)] sm:py-10">
      <PageContainer>
        {/* Page Heading */}
        <div className="mb-6">
          <h1 className="font-heading text-2xl font-bold text-[var(--cz-text)] sm:text-3xl">
            Tài khoản cá nhân
          </h1>
          <p className="mt-1 text-sm text-[var(--cz-text-muted)]">
            Xác thực qua email và cập nhật mật khẩu để bảo vệ tài khoản của bạn.
          </p>
        </div>

        <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
          <AccountSidebar />

          <section className="min-w-0 flex-1 overflow-hidden rounded-[10px] border border-[var(--cz-border)] bg-[var(--cz-window)] shadow-[var(--cz-shadow-window)]">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--cz-border)] px-5 py-4 sm:px-6 sm:py-5">
              <div className="flex items-center gap-3">
                <IconShield size={28} className="shrink-0" />
                <div>
                  <h2 className="font-heading text-lg font-bold text-[var(--cz-text)] sm:text-xl">
                    Đổi mật khẩu
                  </h2>
                  <p className="text-xs text-[var(--cz-text-muted)] sm:text-sm">
                    Nhận mã xác thực OTP qua email để đặt lại mật khẩu mới
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleSendOtp}
                disabled={sendingOtp || resendCountdown > 0}
                className="inline-flex h-10 items-center gap-2 rounded-[6px] bg-[var(--cz-brand-blue-fill)] px-4 text-sm font-bold text-white transition-colors hover:bg-[var(--cz-brand-blue-fill-hover)] disabled:cursor-not-allowed disabled:opacity-55"
              >
                {sendingOtp ? <IconLoader size={16} /> : <IconMail size={18} />}
                <span>
                  {sendingOtp
                    ? "Đang gửi..."
                    : resendCountdown > 0
                      ? `Gửi lại (${resendCountdown}s)`
                      : otpSent
                        ? "Gửi lại mã OTP"
                        : "Gửi mã OTP"}
                </span>
              </button>
            </div>

            {/* Form */}
            <form
              onSubmit={form.handleSubmit(onSubmit)}
              className="space-y-4 p-5 sm:p-6"
            >
              {otpSent && (
                <div className="rounded-[6px] border border-[var(--cz-success)]/30 bg-[var(--cz-success-soft)] px-4 py-2.5 text-xs font-semibold text-[var(--cz-success)]">
                  Mã OTP đã được gửi đến email đăng ký của bạn. Vui lòng kiểm tra hộp thư để nhập mã bên dưới.
                </div>
              )}

              <div>
                <label
                  htmlFor="cp-otp"
                  className="mb-1.5 block text-sm font-bold text-[var(--cz-text)]"
                >
                  Mã xác nhận OTP
                </label>
                <div className="relative">
                  <IconKey
                    size={18}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
                  />
                  <input
                    id="cp-otp"
                    {...form.register("otp")}
                    placeholder="Nhập mã OTP từ email"
                    className={inputBase}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="cp-new-password"
                    className="mb-1.5 block text-sm font-bold text-[var(--cz-text)]"
                  >
                    Mật khẩu mới
                  </label>
                  <div className="relative">
                    <IconLock
                      size={18}
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
                    />
                    <input
                      id="cp-new-password"
                      type={showNewPassword ? "text" : "password"}
                      {...form.register("newPassword")}
                      placeholder="Tối thiểu 6 ký tự"
                      className={inputBase}
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword((p) => !p)}
                      aria-label={showNewPassword ? "Ẩn mật khẩu mới" : "Hiện mật khẩu mới"}
                      className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-[4px] text-[var(--cz-text-muted)] hover:bg-[var(--cz-subtle)] hover:text-[var(--cz-text)]"
                    >
                      {showNewPassword ? <IconEyeOff size={16} /> : <IconEye size={16} />}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="cp-confirm-password"
                    className="mb-1.5 block text-sm font-bold text-[var(--cz-text)]"
                  >
                    Xác nhận mật khẩu mới
                  </label>
                  <div className="relative">
                    <IconLock
                      size={18}
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
                    />
                    <input
                      id="cp-confirm-password"
                      type={showConfirmPassword ? "text" : "password"}
                      {...form.register("confirmNewPassword")}
                      placeholder="Nhập lại mật khẩu mới"
                      className={inputBase}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((p) => !p)}
                      aria-label={
                        showConfirmPassword
                          ? "Ẩn xác nhận mật khẩu"
                          : "Hiện xác nhận mật khẩu"
                      }
                      className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-[4px] text-[var(--cz-text-muted)] hover:bg-[var(--cz-subtle)] hover:text-[var(--cz-text)]"
                    >
                      {showConfirmPassword ? (
                        <IconEyeOff size={16} />
                      ) : (
                        <IconEye size={16} />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isChanging}
                  className="inline-flex h-11 items-center gap-2 rounded-[6px] bg-[var(--cz-accent)] px-6 text-sm font-bold text-white transition-colors hover:bg-[var(--cz-accent-hover)] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isChanging && <IconLoader size={16} />}
                  {isChanging ? "Đang cập nhật..." : "Cập nhật mật khẩu"}
                </button>
              </div>
            </form>
          </section>
        </div>
      </PageContainer>
    </main>
  );
}

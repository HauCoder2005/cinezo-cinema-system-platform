"use client";

import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { useMutation } from "@tanstack/react-query";
import { notify } from "@/lib/notifications";
import { AccountPageShell, ClientFormField } from "@/components/common/client";
import { useOtpCountdown } from "@/hooks/useOtpCountdown";
import { ChangePassword } from "@/types/data/user/changePassword";
import {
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
  const { otpSent, secondsLeft, isCoolingDown, markSent, reset } =
    useOtpCountdown(60);
  const [sendingOtp, setSendingOtp] = useState(false);

  const form = useForm<FormData>({
    defaultValues: { otp: "", newPassword: "", confirmNewPassword: "" },
  });

  const { mutate: sendOtp } = useMutation({
    mutationFn: () => ChangePassword.sendOtp(),
    onSuccess: () => {
      notify.success("Mã OTP đã được gửi tới email của bạn!");
      markSent(60);
    },
    onError: () => notify.error("Gửi OTP thất bại, vui lòng thử lại"),
  });

  const handleSendOtp = () => {
    setSendingOtp(true);
    sendOtp(undefined, { onSettled: () => setSendingOtp(false) });
  };

  const { mutate: changePassword, isPending: isChanging } = useMutation({
    mutationFn: (data: { otp: string; newPassword: string }) =>
      ChangePassword.verify(data),
    onSuccess: () => {
      notify.success("Đổi mật khẩu thành công!");
      form.reset();
      reset();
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

  return (
    <AccountPageShell
      title="Tài khoản cá nhân"
      subtitle="Xác thực qua email và cập nhật mật khẩu để bảo vệ tài khoản của bạn."
    >
      <section className="overflow-hidden rounded-[10px] border border-[var(--cz-border)] bg-[var(--cz-window)] shadow-[var(--cz-shadow-window)]">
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
            disabled={sendingOtp || isCoolingDown}
            className="inline-flex h-10 items-center gap-2 rounded-[6px] bg-[var(--cz-brand-blue-fill)] px-4 text-sm font-bold text-white transition-colors hover:bg-[var(--cz-brand-blue-fill-hover)] disabled:cursor-not-allowed disabled:opacity-55"
          >
            {sendingOtp ? <IconLoader size={16} /> : <IconMail size={18} />}
            <span>
              {sendingOtp
                ? "Đang gửi..."
                : isCoolingDown
                  ? `Gửi lại (${secondsLeft}s)`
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

          <ClientFormField
            id="cp-otp"
            label="Mã xác nhận OTP"
            icon={<IconKey size={18} />}
            heightClass="h-11"
            placeholder="Nhập mã OTP từ email"
            {...form.register("otp")}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <ClientFormField
              id="cp-new-password"
              label="Mật khẩu mới"
              icon={<IconLock size={18} />}
              heightClass="h-11"
              passwordToggle
              toggleShowAriaLabel="Hiện mật khẩu mới"
              toggleHideAriaLabel="Ẩn mật khẩu mới"
              placeholder="Tối thiểu 6 ký tự"
              {...form.register("newPassword")}
            />

            <ClientFormField
              id="cp-confirm-password"
              label="Xác nhận mật khẩu mới"
              icon={<IconLock size={18} />}
              heightClass="h-11"
              passwordToggle
              toggleShowAriaLabel="Hiện xác nhận mật khẩu"
              toggleHideAriaLabel="Ẩn xác nhận mật khẩu"
              placeholder="Nhập lại mật khẩu mới"
              {...form.register("confirmNewPassword")}
            />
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
    </AccountPageShell>
  );
}

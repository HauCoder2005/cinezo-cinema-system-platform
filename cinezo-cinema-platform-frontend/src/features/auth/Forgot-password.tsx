"use client";

import React from "react";
import { useForm } from "react-hook-form";
import { useMutation } from "@tanstack/react-query";
import { notify } from "@/lib/notifications";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  IconArrowLeft as ArrowLeft,
  IconKey as KeyRound,
  IconLoader as Loader2,
  IconLock as Lock,
  IconMail as Mail,
  IconShield as ShieldCheck,
} from "@/components/icons/CinezoIcons";
import { AuthSplitLayout, ClientFormField } from "@/components/common/client";
import { useOtpCountdown } from "@/hooks/useOtpCountdown";
import { ForgotPassword } from "@/types/data/user/forgotPassword";

interface FormData {
  email: string;
  otp: string;
  newPassword: string;
  confirmNewPassword: string;
}

export default function ForgotPasswordPage() {
  const router = useRouter();
  const { otpSent, secondsLeft, isCoolingDown, markSent } = useOtpCountdown(60);

  const form = useForm<FormData>({
    defaultValues: {
      email: "",
      otp: "",
      newPassword: "",
      confirmNewPassword: "",
    },
  });

  const sendOtpMutation = useMutation({
    mutationFn: (email: string) => ForgotPassword.sendOtp(email),
    onSuccess: (res) => {
      notify.success(res.data?.message || "OTP đã được gửi!");
      markSent(60);
    },
    onError: (err: any) =>
      notify.error(err?.response?.data?.message || err.message),
  });

  const handleSendOtp = () => {
    const email = form.getValues("email");
    if (!email) return notify.error("Vui lòng nhập email");

    sendOtpMutation.mutate(email);
  };

  const resetMutation = useMutation({
    mutationFn: (data: { email: string; otp: string; newPassword: string }) =>
      ForgotPassword.verify(data),
    onSuccess: (res) => {
      notify.success(res.data?.message || "Đổi mật khẩu thành công!");
      router.push("/login");
    },
    onError: (err: any) =>
      notify.error(err?.response?.data?.message || err.message),
  });

  const onSubmit = (data: FormData) => {
    if (!otpSent) return notify.error("Vui lòng gửi OTP trước");

    if (data.newPassword !== data.confirmNewPassword)
      return notify.error("Mật khẩu không khớp");

    if (data.newPassword.length < 6)
      return notify.error("Mật khẩu phải >= 6 ký tự");

    resetMutation.mutate({
      email: data.email,
      otp: data.otp,
      newPassword: data.newPassword,
    });
  };

  return (
    <AuthSplitLayout
      title="Khôi phục mật khẩu"
      subtitle="Nhập email đã đăng ký để nhận mã xác thực OTP và đặt lại mật khẩu mới."
      maxWidthClass="max-w-[980px]"
      minHeightClass="min-h-[580px]"
      formColClass="lg:col-span-7 lg:p-12"
      showcaseColClass="lg:col-span-5 lg:p-10"
      showcase={{
        backgroundClassName: "bg-[linear-gradient(145deg,#0B1220_0%,#03599D_100%)]",
        topIcon: <ShieldCheck size={34} className="shrink-0 text-[#FFB43B]" />,
        heading: "Bảo mật tài khoản hai lớp qua mã OTP",
        description:
          "Mã xác thực OTP chỉ có hiệu lực trong thời gian ngắn để bảo vệ lịch sử đặt vé và điểm thưởng thành viên của bạn.",
      }}
    >
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <ClientFormField
          label="Email tài khoản"
          type="email"
          icon={<Mail size={18} />}
          placeholder="nhapemail@example.com"
          trailingAction={
            <button
              type="button"
              onClick={handleSendOtp}
              disabled={sendOtpMutation.isPending || isCoolingDown}
              className="h-12 shrink-0 rounded-[6px] bg-[var(--cz-brand-blue-fill)] px-5 text-sm font-bold text-white transition-colors hover:bg-[var(--cz-brand-blue-fill-hover)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {sendOtpMutation.isPending
                ? "Đang gửi..."
                : isCoolingDown
                  ? `${secondsLeft}s`
                  : "Gửi OTP"}
            </button>
          }
          {...form.register("email")}
        />

        <ClientFormField
          label="Mã OTP"
          icon={<KeyRound size={18} />}
          placeholder="Nhập mã OTP từ email"
          disabled={!otpSent}
          {...form.register("otp")}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <ClientFormField
            label="Mật khẩu mới"
            icon={<Lock size={18} />}
            passwordToggle
            toggleShowAriaLabel="Hiện mật khẩu mới"
            toggleHideAriaLabel="Ẩn mật khẩu mới"
            placeholder="Tối thiểu 6 ký tự"
            {...form.register("newPassword")}
          />

          <ClientFormField
            label="Xác nhận mật khẩu"
            icon={<Lock size={18} />}
            passwordToggle
            toggleShowAriaLabel="Hiện xác nhận mật khẩu"
            toggleHideAriaLabel="Ẩn xác nhận mật khẩu"
            placeholder="Nhập lại mật khẩu"
            {...form.register("confirmNewPassword")}
          />
        </div>

        <button
          type="submit"
          disabled={resetMutation.isPending}
          className="mt-2 flex h-[52px] w-full items-center justify-center gap-2 rounded-[6px] bg-[var(--cz-accent)] text-[15px] font-bold uppercase tracking-wider text-white transition-colors hover:bg-[var(--cz-accent-hover)] disabled:cursor-not-allowed disabled:opacity-65"
        >
          {resetMutation.isPending && <Loader2 size={18} className="animate-spin" />}
          {resetMutation.isPending ? "Đang xử lý..." : "Đặt lại mật khẩu"}
        </button>

        <div className="pt-2 text-center">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--cz-brand-blue)] hover:underline"
          >
            <ArrowLeft size={16} />
            Quay lại đăng nhập
          </Link>
        </div>
      </form>
    </AuthSplitLayout>
  );
}

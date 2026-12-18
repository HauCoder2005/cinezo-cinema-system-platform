"use client";

import { useState, useEffect } from "react";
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
import { ForgotPassword } from "@/types/data/user/forgotPassword";
import CinezoLogo from "@/components/common/CinezoLogo";

interface FormData {
  email: string;
  otp: string;
  newPassword: string;
  confirmNewPassword: string;
}

export default function ForgotPasswordPage() {
  const router = useRouter();

  const [otpSent, setOtpSent] = useState(false);
  const [countdown, setCountdown] = useState(0);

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
      setOtpSent(true);
      setCountdown(60);
    },
    onError: (err: any) =>
      notify.error(err?.response?.data?.message || err.message),
  });

  const handleSendOtp = () => {
    const email = form.getValues("email");
    if (!email) return notify.error("Vui lòng nhập email");

    sendOtpMutation.mutate(email);
  };

  useEffect(() => {
    if (countdown <= 0) return;

    const timer = setInterval(() => {
      setCountdown((prev) => prev - 1);
    }, 1000);

    return () => clearInterval(timer);
  }, [countdown]);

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

  const inputBase =
    "h-12 w-full rounded-[6px] border border-[var(--cz-border-strong)] bg-[var(--cz-elevated)] pl-11 pr-4 text-[15px] font-medium text-[var(--cz-text)] placeholder:text-[var(--cz-text-subtle)] transition-colors focus:border-[var(--cz-brand-blue)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-55";

  return (
    <main className="flex min-h-[calc(100vh-124px)] items-center justify-center bg-[var(--cz-canvas)] px-4 py-10 sm:px-6 lg:px-10">
      <div className="w-full max-w-[980px] overflow-hidden rounded-[8px] border border-[var(--cz-border-strong)] bg-[var(--cz-window)] shadow-[var(--cz-shadow-popover)]">
        <div className="grid min-h-[580px] grid-cols-1 lg:grid-cols-12">
          {/* Left Form */}
          <div className="flex flex-col justify-center p-7 sm:p-10 lg:col-span-7 lg:p-12">
            <div className="mb-6">
              <Link href="/" className="inline-flex items-center no-underline">
                <CinezoLogo className="h-11 w-auto" />
              </Link>
              <h1 className="mt-5 font-heading text-3xl font-bold text-[var(--cz-text)]">
                Khôi phục mật khẩu
              </h1>
              <p className="mt-1.5 text-sm text-[var(--cz-text-muted)] sm:text-base">
                Nhập email đã đăng ký để nhận mã xác thực OTP và đặt lại mật khẩu mới.
              </p>
            </div>

            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-bold text-[var(--cz-text)]">
                  Email tài khoản
                </label>
                <div className="flex gap-2.5">
                  <div className="relative flex-1">
                    <Mail
                      size={18}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--cz-text-subtle)]"
                    />
                    <input
                      type="email"
                      {...form.register("email")}
                      placeholder="nhapemail@example.com"
                      className={inputBase}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleSendOtp}
                    disabled={sendOtpMutation.isPending || countdown > 0}
                    className="h-12 shrink-0 rounded-[6px] bg-[var(--cz-brand-blue-fill)] px-5 text-sm font-bold text-white transition-colors hover:bg-[var(--cz-brand-blue-fill-hover)] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {sendOtpMutation.isPending
                      ? "Đang gửi..."
                      : countdown > 0
                        ? `${countdown}s`
                        : "Gửi OTP"}
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-bold text-[var(--cz-text)]">
                  Mã OTP
                </label>
                <div className="relative">
                  <KeyRound
                    size={18}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--cz-text-subtle)]"
                  />
                  <input
                    {...form.register("otp")}
                    placeholder="Nhập mã OTP từ email"
                    disabled={!otpSent}
                    className={inputBase}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-bold text-[var(--cz-text)]">
                    Mật khẩu mới
                  </label>
                  <div className="relative">
                    <Lock
                      size={18}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--cz-text-subtle)]"
                    />
                    <input
                      type="password"
                      {...form.register("newPassword")}
                      placeholder="Tối thiểu 6 ký tự"
                      className={inputBase}
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-bold text-[var(--cz-text)]">
                    Xác nhận mật khẩu
                  </label>
                  <div className="relative">
                    <Lock
                      size={18}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--cz-text-subtle)]"
                    />
                    <input
                      type="password"
                      {...form.register("confirmNewPassword")}
                      placeholder="Nhập lại mật khẩu"
                      className={inputBase}
                    />
                  </div>
                </div>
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
          </div>

          {/* Right Security Panel */}
          <div className="hidden flex-col justify-between bg-[linear-gradient(145deg,#0B1220_0%,#03599D_100%)] p-10 text-white lg:col-span-5 lg:flex">
            <CinezoLogo forceTone="dark" className="h-10 w-auto" />
            <div className="space-y-4">
              <ShieldCheck size={34} className="shrink-0 text-[#FFB43B]" />
              <h2 className="font-heading text-2xl font-bold leading-snug">
                Bảo mật tài khoản hai lớp qua mã OTP
              </h2>
              <p className="text-sm leading-relaxed text-slate-200">
                Mã xác thực OTP chỉ có hiệu lực trong thời gian ngắn để bảo vệ lịch sử đặt vé và điểm thưởng thành viên của bạn.
              </p>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

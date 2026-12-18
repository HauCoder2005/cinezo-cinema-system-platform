"use client";

/* eslint-disable @next/next/no-img-element */
import React, { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import {
  IconEye as Eye,
  IconEyeOff as EyeOff,
  IconGift as Gift,
  IconKey as KeyRound,
  IconLoader as Loader2,
  IconLock as Lock,
  IconMail as Mail,
  IconPhone as Phone,
  IconStar as Star,
  IconTicket as Ticket,
  IconUser as User,
} from "@/components/icons/CinezoIcons";

import {
  useRegisterMutation,
  useRegisterOtpMutation,
  IRegisterPayload,
} from "@/types/data/auth";
import { notify } from "@/lib/notifications";
import CinezoLogo from "@/components/common/CinezoLogo";
import {
  buildLoginRedirectUrl,
  buildRegisterRedirectUrl,
  extractRedirectFromSearchParams,
  peekPendingAuthRedirect,
  savePendingAuthRedirect,
} from "@/utils/auth-redirect";
import SocialOAuthButtons from "./SocialOAuthButtons";

export default function RegisterPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [time, setTime] = useState(120);
  const [otpSent, setOtpSent] = useState(false);

  const router = useRouter();
  const searchParams = useSearchParams();

  const storedRedirect = useSyncExternalStore(
    () => () => {},
    peekPendingAuthRedirect,
    () => null,
  );

  const redirectTarget = useMemo(
    () => extractRedirectFromSearchParams(searchParams) || storedRedirect,
    [searchParams, storedRedirect],
  );

  useEffect(() => {
    if (redirectTarget) {
      savePendingAuthRedirect(redirectTarget);
    }
  }, [redirectTarget]);

  const loginHref = buildLoginRedirectUrl(redirectTarget);
  const registerHref = buildRegisterRedirectUrl(redirectTarget);

  useEffect(() => {
    if (otpSent && time > 0) {
      const interval = setInterval(() => {
        setTime((prevTime) => prevTime - 1);
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [otpSent, time]);

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm<IRegisterPayload>({
    defaultValues: {
      fullName: "",
      email: "",
      phone: "",
      password: "",
      confirmPassword: "",
      otp: "",
    },
  });

  const { mutate: registerOtp, isPending: isSendingOtp } = useRegisterOtpMutation();
  const { mutate: registerUser, isPending: isRegistering } = useRegisterMutation();

  const handleOtp = (email: string) => {
    if (!email) {
      notify.error("Vui lòng nhập email trước khi gửi OTP");
      return;
    }
    registerOtp(
      { email },
      {
        onSuccess: () => {
          notify.success("Mã OTP đã được gửi đến email của bạn");
          setOtpSent(true);
          setTime(120);
        },
        onError: (error: any) => {
          notify.error(error?.message || "Gửi mã OTP thất bại");
        },
      },
    );
  };

  const onSubmit = (data: IRegisterPayload) => {
    if (data.password !== data.confirmPassword) {
      notify.error("Mật khẩu không khớp");
      return;
    }

    registerUser(data, {
      onSuccess: () => {
        notify.success("Đăng ký thành công! Vui lòng đăng nhập.");
        router.push(loginHref);
      },
      onError: (error: any) => {
        notify.error(error?.message || "Đăng ký thất bại");
      },
    });
  };

  const inputBase =
    "h-12 w-full rounded-[6px] border border-[var(--cz-border-strong)] bg-[var(--cz-elevated)] pl-11 pr-4 text-[15px] font-medium text-[var(--cz-text)] placeholder:text-[var(--cz-text-subtle)] transition-colors focus:border-[var(--cz-brand-blue)] focus:outline-none";

  return (
    <main className="flex min-h-[calc(100vh-124px)] items-center justify-center bg-[var(--cz-canvas)] px-4 py-10 sm:px-6 lg:px-10 lg:py-14">
      <div className="w-full max-w-[1160px] overflow-hidden rounded-[8px] border border-[var(--cz-border-strong)] bg-[var(--cz-window)] shadow-[var(--cz-shadow-popover)]">
        <div className="grid min-h-[680px] grid-cols-1 lg:grid-cols-12">
          {/* Left Form Column */}
          <div className="flex flex-col justify-center p-7 sm:p-10 lg:col-span-7 lg:p-12">
            <div className="mb-6">
              <Link href="/" className="inline-flex items-center no-underline">
                <CinezoLogo className="h-11 w-auto sm:h-12" />
              </Link>
            </div>

            {/* Beta-style Login / Register Tabs */}
            <div className="mb-7 flex border-b border-[var(--cz-border)]">
              <Link
                href={loginHref}
                className="flex-1 pb-3.5 text-center font-heading text-base font-bold uppercase tracking-wider text-[var(--cz-text-muted)] transition-colors hover:text-[var(--cz-text)] sm:text-lg"
              >
                Đăng nhập
              </Link>
              <Link
                href={registerHref}
                className="relative flex-1 pb-3.5 text-center font-heading text-base font-bold uppercase tracking-wider text-[var(--cz-brand-blue)] sm:text-lg"
              >
                Đăng ký
                <span className="absolute inset-x-0 -bottom-[1px] h-[3.5px] rounded-t-[2px] bg-[var(--cz-brand-blue)]" />
              </Link>
            </div>

            <div className="mb-6">
              <h1 className="font-heading text-3xl font-bold text-[var(--cz-text)] sm:text-[34px]">
                Tạo tài khoản Cinezo
              </h1>
              <p className="mt-1.5 text-sm text-[var(--cz-text-muted)] sm:text-base">
                Đăng ký thành viên miễn phí để nhận ưu đãi vé xem phim và bắp nước.
              </p>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-bold text-[var(--cz-text)]">
                    Họ và tên
                  </label>
                  <div className="relative">
                    <User
                      size={18}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--cz-text-subtle)]"
                    />
                    <input
                      {...register("fullName", { required: "Vui lòng nhập họ tên" })}
                      placeholder="Nguyễn Văn A"
                      className={inputBase}
                    />
                  </div>
                  {errors.fullName && (
                    <p className="mt-1 text-xs font-semibold text-[var(--cz-danger)]">
                      {errors.fullName.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-bold text-[var(--cz-text)]">
                    Số điện thoại
                  </label>
                  <div className="relative">
                    <Phone
                      size={18}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--cz-text-subtle)]"
                    />
                    <input
                      {...register("phone", { required: "Vui lòng nhập số điện thoại" })}
                      placeholder="0912345678"
                      className={inputBase}
                    />
                  </div>
                  {errors.phone && (
                    <p className="mt-1 text-xs font-semibold text-[var(--cz-danger)]">
                      {errors.phone.message}
                    </p>
                  )}
                </div>
              </div>

              {/* Email + OTP Button */}
              <div>
                <label className="mb-1.5 block text-sm font-bold text-[var(--cz-text)]">
                  Email nhận mã OTP
                </label>
                <div className="flex gap-2.5">
                  <div className="relative flex-1">
                    <Mail
                      size={18}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--cz-text-subtle)]"
                    />
                    <input
                      type="email"
                      {...register("email", { required: "Vui lòng nhập email" })}
                      placeholder="nhapemail@example.com"
                      className={inputBase}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => handleOtp(getValues("email"))}
                    disabled={isSendingOtp || (otpSent && time > 0)}
                    className="h-12 shrink-0 rounded-[6px] bg-[var(--cz-brand-blue-fill)] px-5 text-sm font-bold text-white transition-colors hover:bg-[var(--cz-brand-blue-fill-hover)] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isSendingOtp
                      ? "Đang gửi..."
                      : otpSent && time > 0
                        ? `Gửi lại (${time}s)`
                        : "Gửi OTP"}
                  </button>
                </div>
                {errors.email && (
                  <p className="mt-1 text-xs font-semibold text-[var(--cz-danger)]">
                    {errors.email.message}
                  </p>
                )}
              </div>

              {/* OTP */}
              <div>
                <label className="mb-1.5 block text-sm font-bold text-[var(--cz-text)]">
                  Mã xác thực OTP
                </label>
                <div className="relative">
                  <KeyRound
                    size={18}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--cz-text-subtle)]"
                  />
                  <input
                    {...register("otp", { required: "Vui lòng nhập mã OTP" })}
                    placeholder="Nhập 6 chữ số OTP từ email"
                    className={inputBase}
                  />
                </div>
                {errors.otp && (
                  <p className="mt-1 text-xs font-semibold text-[var(--cz-danger)]">
                    {errors.otp.message}
                  </p>
                )}
              </div>

              {/* Password + Confirm */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-bold text-[var(--cz-text)]">
                    Mật khẩu
                  </label>
                  <div className="relative">
                    <Lock
                      size={18}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--cz-text-subtle)]"
                    />
                    <input
                      type={showPassword ? "text" : "password"}
                      {...register("password", { required: "Vui lòng nhập mật khẩu" })}
                      placeholder="Tối thiểu 6 ký tự"
                      className={`${inputBase} pr-11`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label="Hiện/ẩn mật khẩu"
                      className="absolute right-2.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-[4px] text-[var(--cz-text-muted)] hover:bg-[var(--cz-subtle)]"
                    >
                      {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>
                  {errors.password && (
                    <p className="mt-1 text-xs font-semibold text-[var(--cz-danger)]">
                      {errors.password.message}
                    </p>
                  )}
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
                      type={showConfirmPassword ? "text" : "password"}
                      {...register("confirmPassword", {
                        required: "Vui lòng xác nhận mật khẩu",
                      })}
                      placeholder="Nhập lại mật khẩu"
                      className={`${inputBase} pr-11`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label="Hiện/ẩn xác nhận mật khẩu"
                      className="absolute right-2.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-[4px] text-[var(--cz-text-muted)] hover:bg-[var(--cz-subtle)]"
                    >
                      {showConfirmPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>
                  {errors.confirmPassword && (
                    <p className="mt-1 text-xs font-semibold text-[var(--cz-danger)]">
                      {errors.confirmPassword.message}
                    </p>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={isRegistering}
                className="mt-2 flex h-[52px] w-full items-center justify-center gap-2 rounded-[6px] bg-[var(--cz-accent)] text-[15px] font-bold uppercase tracking-wider text-white shadow-sm transition-colors hover:bg-[var(--cz-accent-hover)] disabled:cursor-not-allowed disabled:opacity-65"
              >
                {isRegistering && <Loader2 size={18} className="animate-spin" />}
                {isRegistering ? "Đang xử lý..." : "Hoàn tất đăng ký"}
              </button>

              <SocialOAuthButtons
                disabled={isRegistering}
                dividerLabel="Hoặc tiếp tục nhanh bằng"
                redirectTo={redirectTarget}
              />

              <p className="pt-1 text-center text-sm text-[var(--cz-text-muted)]">
                Đã có tài khoản?{" "}
                <Link
                  href={loginHref}
                  className="font-bold text-[var(--cz-brand-blue)] hover:underline"
                >
                  Đăng nhập ngay
                </Link>
              </p>
            </form>
          </div>

          {/* Right Benefits Showcase */}
          <div className="relative hidden flex-col justify-between overflow-hidden bg-[#0E1726] p-11 text-white lg:col-span-5 lg:flex">
            <img
              src="/auth/banner_login.png"
              alt="Cinezo Member"
              className="absolute inset-0 h-full w-full object-cover opacity-30"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#080D18] via-[#0E1726]/85 to-[#03599D]/45" />

            <div className="relative z-10">
              <CinezoLogo forceTone="dark" className="h-11 w-auto" />
              <span className="mt-5 inline-block rounded-[4px] bg-white/15 px-3.5 py-1.5 text-xs font-bold uppercase tracking-widest text-[#FFB43B]">
                Đặc quyền thành viên
              </span>
            </div>

            <div className="relative z-10 space-y-6">
              <h2 className="font-heading text-3xl font-bold leading-snug">
                Gia nhập cộng đồng yêu điện ảnh Cinezo
              </h2>
              <ul className="space-y-4 text-sm text-slate-200 sm:text-[15px]">
                <li className="flex items-center gap-3.5">
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-white/10 text-[#FF8FA3]">
                    <Gift size={19} />
                  </span>
                  <span>Quà tặng sinh nhật và voucher giảm giá thành viên</span>
                </li>
                <li className="flex items-center gap-3.5">
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-white/10 text-[#FFD166]">
                    <Star size={19} />
                  </span>
                  <span>Tích điểm cho mỗi giao dịch vé và combo bắp nước</span>
                </li>
                <li className="flex items-center gap-3.5">
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-white/10 text-[#38BDF8]">
                    <Ticket size={19} />
                  </span>
                  <span>Quản lý lịch sử đặt vé & quét mã QR không cần in vé</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

"use client";

/* eslint-disable @next/next/no-img-element */
import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  IconEye as Eye,
  IconEyeOff as EyeOff,
  IconLoader as Loader2,
  IconLock as Lock,
  IconMail as Mail,
  IconShield as ShieldCheck,
  IconSparkles as Sparkles,
  IconTicket as Ticket,
} from "@/components/icons/CinezoIcons";
import { useAuth } from "@/contexts/AuthContext";
import CinezoLogo from "@/components/common/CinezoLogo";
import { notify } from "@/lib/notifications";
import { getOAuthErrorMessage } from "@/types/data/auth/auth";
import {
  buildLoginRedirectUrl,
  buildRegisterRedirectUrl,
  extractRedirectFromSearchParams,
  peekPendingAuthRedirect,
  resolvePostLoginRedirect,
  savePendingAuthRedirect,
} from "@/utils/auth-redirect";
import SocialOAuthButtons from "./SocialOAuthButtons";

export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login, isLoggingIn } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [dismissedOAuthError, setDismissedOAuthError] = useState(false);

  const oauthErrorCode = searchParams.get("oauth_error");
  const oauthErrorMessage = useMemo(
    () => (dismissedOAuthError ? "" : getOAuthErrorMessage(oauthErrorCode)),
    [dismissedOAuthError, oauthErrorCode],
  );
  const lastToastedOAuthRef = useRef<string | null>(null);

  useEffect(() => {
    if (!oauthErrorCode || !oauthErrorMessage) return;
    if (lastToastedOAuthRef.current === oauthErrorCode) return;
    lastToastedOAuthRef.current = oauthErrorCode;
    notify.error(oauthErrorMessage);
  }, [oauthErrorCode, oauthErrorMessage]);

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

  const displayedError = error || oauthErrorMessage;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setDismissedOAuthError(true);

    try {
      const result = await login(email, password);

      if (result.success) {
        notify.success("Đăng nhập thành công!");
        const redirectUrl = resolvePostLoginRedirect(
          searchParams,
          result.user?.role,
          { consumeStorage: true },
        );
        router.replace(redirectUrl);
      } else {
        const errorMsg = result.error || "Đăng nhập thất bại";
        setError(errorMsg);
        notify.error(errorMsg);
      }
    } catch (err: any) {
      const errorMsg = err.message || "Đã có lỗi xảy ra";
      setError(errorMsg);
      notify.error(errorMsg);
    }
  };

  return (
    <main className="flex min-h-[calc(100vh-124px)] items-center justify-center bg-[var(--cz-canvas)] px-4 py-10 sm:px-6 lg:px-10 lg:py-14">
      <div className="w-full max-w-[1160px] overflow-hidden rounded-[8px] border border-[var(--cz-border-strong)] bg-[var(--cz-window)] shadow-[var(--cz-shadow-popover)]">
        <div className="grid min-h-[640px] grid-cols-1 lg:grid-cols-12">
          {/* Left Form Column — Spacious desktop proportions */}
          <div className="flex flex-col justify-center p-7 sm:p-10 lg:col-span-6 lg:p-14">
            <div className="mb-7">
              <Link href="/" className="inline-flex items-center no-underline">
                <CinezoLogo className="h-11 w-auto sm:h-12" />
              </Link>
            </div>

            {/* Beta-style Login / Register Tabs */}
            <div className="mb-8 flex border-b border-[var(--cz-border)]">
              <Link
                href={loginHref}
                className="relative flex-1 pb-3.5 text-center font-heading text-base font-bold uppercase tracking-wider text-[var(--cz-brand-blue)] sm:text-lg"
              >
                Đăng nhập
                <span className="absolute inset-x-0 -bottom-[1px] h-[3.5px] rounded-t-[2px] bg-[var(--cz-brand-blue)]" />
              </Link>
              <Link
                href={registerHref}
                className="flex-1 pb-3.5 text-center font-heading text-base font-bold uppercase tracking-wider text-[var(--cz-text-muted)] transition-colors hover:text-[var(--cz-text)] sm:text-lg"
              >
                Đăng ký
              </Link>
            </div>

            <div className="mb-7">
              <h1 className="font-heading text-3xl font-bold text-[var(--cz-text)] sm:text-[34px]">
                Chào mừng trở lại
              </h1>
              <p className="mt-2 text-sm text-[var(--cz-text-muted)] sm:text-base">
                Đăng nhập tài khoản Cinezo để đặt vé nhanh và tích điểm thành viên.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Email */}
              <div>
                <label
                  htmlFor="login-email"
                  className="mb-2 block text-sm font-bold text-[var(--cz-text)]"
                >
                  Email hoặc Tên đăng nhập
                </label>
                <div className="relative">
                  <Mail
                    size={18}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--cz-text-subtle)]"
                  />
                  <input
                    id="login-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nhapemail@example.com"
                    required
                    autoComplete="email"
                    className="h-12 w-full rounded-[6px] border border-[var(--cz-border-strong)] bg-[var(--cz-elevated)] pl-11 pr-4 text-[15px] font-medium text-[var(--cz-text)] placeholder:text-[var(--cz-text-subtle)] transition-colors focus:border-[var(--cz-brand-blue)] focus:outline-none"
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label
                    htmlFor="login-password"
                    className="text-sm font-bold text-[var(--cz-text)]"
                  >
                    Mật khẩu
                  </label>
                  <Link
                    href="/forgot-password"
                    className="text-sm font-bold text-[var(--cz-brand-blue)] hover:underline"
                  >
                    Quên mật khẩu?
                  </Link>
                </div>
                <div className="relative">
                  <Lock
                    size={18}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--cz-text-subtle)]"
                  />
                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Nhập mật khẩu của bạn..."
                    required
                    autoComplete="current-password"
                    className="h-12 w-full rounded-[6px] border border-[var(--cz-border-strong)] bg-[var(--cz-elevated)] pl-11 pr-12 text-[15px] font-medium text-[var(--cz-text)] placeholder:text-[var(--cz-text-subtle)] transition-colors focus:border-[var(--cz-brand-blue)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                    className="absolute right-2.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-[4px] text-[var(--cz-text-muted)] hover:bg-[var(--cz-subtle)] hover:text-[var(--cz-text)]"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              {displayedError && (
                <div className="rounded-[6px] border border-[var(--cz-danger)] bg-[var(--cz-danger-soft)] px-4 py-3 text-sm font-semibold text-[var(--cz-danger)]">
                  {displayedError}
                </div>
              )}

              <button
                type="submit"
                disabled={isLoggingIn}
                className="flex h-[52px] w-full items-center justify-center gap-2 rounded-[6px] bg-[var(--cz-accent)] text-[15px] font-bold uppercase tracking-wider text-white shadow-sm transition-colors hover:bg-[var(--cz-accent-hover)] disabled:cursor-not-allowed disabled:opacity-65"
              >
                {isLoggingIn && <Loader2 size={18} className="animate-spin" />}
                {isLoggingIn ? "Đang đăng nhập..." : "Đăng nhập"}
              </button>

              <SocialOAuthButtons
                disabled={isLoggingIn}
                dividerLabel="Hoặc đăng nhập bằng"
                redirectTo={redirectTarget}
              />

              <p className="pt-1 text-center text-sm text-[var(--cz-text-muted)]">
                Chưa có tài khoản?{" "}
                <Link
                  href={registerHref}
                  className="font-bold text-[var(--cz-brand-blue)] hover:underline"
                >
                  Đăng ký ngay
                </Link>
              </p>
            </form>
          </div>

          {/* Right Cinema Showcase Panel */}
          <div className="relative hidden flex-col justify-between overflow-hidden bg-[#0E1726] p-12 text-white lg:col-span-6 lg:flex">
            <img
              src="/auth/login.png"
              alt="Cinezo Cinema"
              className="absolute inset-0 h-full w-full object-cover opacity-30"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#080D18] via-[#0E1726]/80 to-[#03599D]/45" />

            <div className="relative z-10">
              <CinezoLogo forceTone="dark" className="h-11 w-auto" />
              <span className="mt-5 inline-block rounded-[4px] bg-white/15 px-3.5 py-1.5 text-xs font-bold uppercase tracking-widest text-[#FFB43B]">
                Thành viên Cinezo
              </span>
            </div>

            <div className="relative z-10 space-y-6">
              <h2 className="font-heading text-3xl font-bold leading-snug xl:text-4xl">
                Đặt vé siêu tốc, tận hưởng trọn vẹn từng khung hình
              </h2>
              <ul className="space-y-4 text-sm text-slate-200 sm:text-[15px]">
                <li className="flex items-center gap-3.5">
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-white/10 text-[#FF8FA3]">
                    <Ticket size={19} />
                  </span>
                  <span>Chọn ghế trực quan theo phòng chiếu, nhận mã QR vào rạp ngay</span>
                </li>
                <li className="flex items-center gap-3.5">
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-white/10 text-[#FFD166]">
                    <Sparkles size={19} />
                  </span>
                  <span>Tích lũy điểm thưởng & ưu đãi bắp nước hấp dẫn mỗi tuần</span>
                </li>
                <li className="flex items-center gap-3.5">
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-white/10 text-[#34D399]">
                    <ShieldCheck size={19} />
                  </span>
                  <span>Thanh toán VNPay, MoMo an toàn, nhanh chóng và minh bạch</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

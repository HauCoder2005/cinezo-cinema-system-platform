"use client";

import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  IconLoader as Loader2,
  IconLock as Lock,
  IconMail as Mail,
  IconShield as ShieldCheck,
  IconSparkles as Sparkles,
  IconTicket as Ticket,
} from "@/components/icons/CinezoIcons";
import { useAuth } from "@/contexts/AuthContext";
import { AuthSplitLayout, ClientFormField } from "@/components/common/client";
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
    <AuthSplitLayout
      title="Chào mừng trở lại"
      subtitle="Đăng nhập tài khoản Cinezo để đặt vé nhanh và tích điểm thành viên."
      tabs={{ active: "login", loginHref, registerHref }}
      showcase={{
        badge: "Thành viên Cinezo",
        imageSrc: "/auth/login.png",
        imageAlt: "Cinezo Cinema",
        heading: "Đặt vé siêu tốc, tận hưởng trọn vẹn từng khung hình",
        items: [
          {
            icon: <Ticket size={19} />,
            iconClassName: "text-[#FF8FA3]",
            text: "Chọn ghế trực quan theo phòng chiếu, nhận mã QR vào rạp ngay",
          },
          {
            icon: <Sparkles size={19} />,
            iconClassName: "text-[#FFD166]",
            text: "Tích lũy điểm thưởng & ưu đãi bắp nước hấp dẫn mỗi tuần",
          },
          {
            icon: <ShieldCheck size={19} />,
            iconClassName: "text-[#34D399]",
            text: "Thanh toán VNPay, MoMo an toàn, nhanh chóng và minh bạch",
          },
        ],
      }}
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <ClientFormField
          id="login-email"
          label="Email hoặc Tên đăng nhập"
          type="email"
          icon={<Mail size={18} />}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="nhapemail@example.com"
          required
          autoComplete="email"
        />

        <ClientFormField
          id="login-password"
          label="Mật khẩu"
          labelRight={
            <Link
              href="/forgot-password"
              className="text-sm font-bold text-[var(--cz-brand-blue)] hover:underline"
            >
              Quên mật khẩu?
            </Link>
          }
          icon={<Lock size={18} />}
          passwordToggle
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Nhập mật khẩu của bạn..."
          required
          autoComplete="current-password"
        />

        {displayedError && (
          <div
            role="alert"
            className="w-full break-words rounded-[6px] border border-[var(--cz-danger)] bg-[var(--cz-danger-soft)] px-3.5 py-3 text-sm font-semibold leading-relaxed text-[var(--cz-danger)] [overflow-wrap:anywhere] sm:px-4"
          >
            {displayedError}
          </div>
        )}

        <button
          type="submit"
          disabled={isLoggingIn}
          className="flex h-[52px] min-h-[48px] w-full items-center justify-center gap-2 rounded-[6px] bg-[var(--cz-accent)] px-4 text-[15px] font-bold uppercase tracking-wider text-white shadow-sm transition-colors hover:bg-[var(--cz-accent-hover)] disabled:cursor-not-allowed disabled:opacity-65"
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
    </AuthSplitLayout>
  );
}

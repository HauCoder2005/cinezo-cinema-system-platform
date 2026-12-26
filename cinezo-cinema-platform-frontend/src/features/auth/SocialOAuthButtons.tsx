"use client";

import React, { useState } from "react";
import { IconLoader } from "@/components/icons/CinezoIcons";
import { notify } from "@/lib/notifications";
import {
  Auth,
  useOAuthProvidersQuery,
  type OAuthProvider,
} from "@/types/data/auth";
import { savePendingAuthRedirect } from "@/utils/auth-redirect";

function GoogleLogo({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09Z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23Z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18A10.97 10.97 0 0 0 1 12c0 1.77.42 3.45 1.18 4.93l3.66-2.84Z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53Z"
      />
    </svg>
  );
}

function FacebookLogo({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="11" fill="#1877F2" />
      <path
        fill="#FFFFFF"
        d="M15.12 12.88l.46-2.98h-2.86V7.96c0-.82.4-1.61 1.68-1.61h1.3V3.81s-1.18-.2-2.31-.2c-2.36 0-3.9 1.43-3.9 4.02V9.9H6.88v2.98h2.61v7.21a10.5 10.5 0 0 0 3.23 0v-7.21h2.4Z"
      />
    </svg>
  );
}

interface SocialOAuthButtonsProps {
  disabled?: boolean;
  dividerLabel?: string;
  redirectTo?: string | null;
}

const PROVIDERS: Array<{
  id: OAuthProvider;
  label: string;
  logo: React.ReactNode;
}> = [
  { id: "google", label: "Google", logo: <GoogleLogo size={18} /> },
  { id: "facebook", label: "Facebook", logo: <FacebookLogo size={18} /> },
];

export default function SocialOAuthButtons({
  disabled = false,
  dividerLabel = "Hoặc tiếp tục với",
  redirectTo,
}: SocialOAuthButtonsProps) {
  const [redirectingProvider, setRedirectingProvider] =
    useState<OAuthProvider | null>(null);

  const { data: providers, isLoading, isError, refetch } = useOAuthProvidersQuery();

  const handleStartOAuth = async (provider: OAuthProvider, label: string) => {
    if (disabled || redirectingProvider) return;

    let currentProviders = providers;

    // Nếu lần tải đầu bị lỗi hoặc đang tải, thử gọi lại 1 lần để chắc chắn trạng thái mới nhất
    if (!currentProviders) {
      const result = await refetch();
      currentProviders = result.data;
      if (result.isError || !currentProviders) {
        notify.error(
          "Không thể kết nối tới API OAuth (/api/auth/oauth2/providers). Vui lòng kiểm tra backend đã khởi động lại với bản mới chưa.",
        );
        return;
      }
    }

    if (!currentProviders[provider]) {
      notify.error(
        `Đăng nhập bằng ${label} chưa được cấu hình trên máy chủ (thiếu Client ID / Secret).`,
      );
      return;
    }

    if (redirectTo) {
      savePendingAuthRedirect(redirectTo);
    }
    setRedirectingProvider(provider);
    window.location.assign(Auth.getOAuthStartUrl(provider));
  };

  return (
    <div className="mt-6">
      <div className="relative flex items-center justify-center">
        <div className="w-full border-t border-[var(--cz-border)]" />
        <span className="shrink-0 bg-[var(--cz-window)] px-3 text-xs font-semibold text-[var(--cz-text-subtle)]">
          {dividerLabel}
        </span>
        <div className="w-full border-t border-[var(--cz-border)]" />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {PROVIDERS.map((item) => {
          const isConfigured = Boolean(providers?.[item.id]);
          const isRedirecting = redirectingProvider === item.id;
          const isHardDisabled = disabled || redirectingProvider !== null;

          const tooltip = isLoading
            ? "Đang kiểm tra cấu hình OAuth..."
            : isError
              ? "Không thể kết nối API OAuth từ máy chủ"
              : !isConfigured
                ? `${item.label} OAuth chưa được cấu hình trên máy chủ`
                : `Đăng nhập bằng ${item.label}`;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleStartOAuth(item.id, item.label)}
              disabled={isHardDisabled}
              title={tooltip}
              aria-disabled={!isLoading && !isConfigured}
              className={`flex h-11 min-h-[44px] w-full items-center justify-center gap-2.5 rounded-[6px] border px-4 text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                !isLoading && !isConfigured
                  ? "cursor-not-allowed border-dashed border-[var(--cz-border)] bg-[var(--cz-subtle)]/50 text-[var(--cz-text-subtle)] opacity-55 grayscale"
                  : "border-[var(--cz-border-strong)] bg-[var(--cz-elevated)] text-[var(--cz-text)] hover:border-[var(--cz-brand-blue)] hover:bg-[var(--cz-subtle)]"
              }`}
            >
              {isRedirecting ? <IconLoader size={17} /> : item.logo}
              <span>{isRedirecting ? "Đang chuyển..." : item.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

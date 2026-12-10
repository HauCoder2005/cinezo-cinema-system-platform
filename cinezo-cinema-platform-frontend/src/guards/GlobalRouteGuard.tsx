"use client";

import React, { useEffect, useMemo } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { getRouteConfig } from "@/config";
import { isClient, isManagementRole, UserRole } from "@/types/role";
import { useStaffTicketSellingAccess } from "@/hooks/useStaffTicketSellingAccess";
import {
  buildLoginRedirectUrl,
  consumePendingAuthRedirect,
  isRedirectAllowedForRole,
  peekPendingAuthRedirect,
  resolvePostLoginRedirect,
  savePendingAuthRedirect,
} from "@/utils/auth-redirect";

function getCurrentFullPath(pathname: string): string {
  if (typeof window === "undefined") return pathname;
  return window.location.search ? `${pathname}${window.location.search}` : pathname;
}

function getCurrentSearchParams(): URLSearchParams | null {
  if (typeof window === "undefined") return null;
  return new URLSearchParams(window.location.search);
}

/**
 * Global Route Guard Component
 * - Public & Guest routes render immediately without blocking on Auth.getMe()
 *   so initial page load has zero auth waterfall lag.
 * - Protected routes verify session & role before revealing content.
 * - Preserves intended destination across Login, Register, and OAuth2 callbacks.
 */
export function GlobalRouteGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, isAuthenticated } = useAuth();

  const routeConfig = useMemo(() => getRouteConfig(pathname), [pathname]);
  const guard = routeConfig?.guard ?? "public";
  const isProtected =
    guard === "auth" ||
    guard === "client" ||
    guard === "admin" ||
    guard === "admin-only";

  const requiresTicketSellingAccess =
    pathname === "/admin/sell-tickets" ||
    /^\/admin\/tickets\/[^/]+$/.test(pathname);

  const { canAccessTicketSelling, isLoadingAccess } =
    useStaffTicketSellingAccess({
      enabled: requiresTicketSellingAccess && isAuthenticated && !loading,
    });

  const redirectDecision = useMemo<{
    target: string;
    mode: "to-login" | "post-login" | "role-fallback";
    returnPath?: string;
  } | null>(() => {
    if (loading || (requiresTicketSellingAccess && isLoadingAccess)) {
      return null;
    }

    // After OAuth2 callback lands on /home or /, restore any pending target (e.g. /booking/42)
    if (
      isAuthenticated &&
      user &&
      (pathname === "/" || pathname === "/home")
    ) {
      const pending = peekPendingAuthRedirect();
      if (
        pending &&
        pending !== pathname &&
        isRedirectAllowedForRole(pending, user.role)
      ) {
        return { target: pending, mode: "post-login" };
      }
    }

    if (!routeConfig) return null;

    const { fallbackUrl, roles } = routeConfig;

    switch (guard) {
      case "public":
        return null;

      case "guest":
        if (isAuthenticated && user) {
          const target = resolvePostLoginRedirect(
            getCurrentSearchParams(),
            user.role,
            { consumeStorage: false },
          );
          return { target, mode: "post-login" };
        }
        return null;

      case "auth":
        if (!isAuthenticated) {
          const fullPath = getCurrentFullPath(pathname);
          return {
            target: buildLoginRedirectUrl(fullPath),
            mode: "to-login",
            returnPath: fullPath,
          };
        }
        return null;

      case "client":
        if (!isAuthenticated) {
          const fullPath = getCurrentFullPath(pathname);
          return {
            target: buildLoginRedirectUrl(fullPath),
            mode: "to-login",
            returnPath: fullPath,
          };
        }
        if (user && !isClient(user.role)) {
          return {
            target: fallbackUrl || "/admin",
            mode: "role-fallback",
          };
        }
        return null;

      case "admin":
        if (!isAuthenticated) {
          const fullPath = getCurrentFullPath(pathname);
          return {
            target: buildLoginRedirectUrl(fullPath),
            mode: "to-login",
            returnPath: fullPath,
          };
        }
        if (user && !isManagementRole(user.role)) {
          return { target: "/not-authorized", mode: "role-fallback" };
        }
        if (user && roles && !roles.includes(user.role)) {
          return {
            target:
              user.role === UserRole.STAFF
                ? "/admin/staff-schedules/my/request"
                : "/not-authorized",
            mode: "role-fallback",
          };
        }
        if (
          user?.role === UserRole.STAFF &&
          requiresTicketSellingAccess &&
          !canAccessTicketSelling
        ) {
          return {
            target: "/admin/staff-schedules/my",
            mode: "role-fallback",
          };
        }
        return null;

      case "admin-only":
        if (!isAuthenticated) {
          const fullPath = getCurrentFullPath(pathname);
          return {
            target: buildLoginRedirectUrl(fullPath),
            mode: "to-login",
            returnPath: fullPath,
          };
        }
        if (user && user.role === UserRole.CLIENT) {
          return { target: "/not-authorized", mode: "role-fallback" };
        }
        return null;

      default:
        return null;
    }
  }, [
    canAccessTicketSelling,
    guard,
    isAuthenticated,
    isLoadingAccess,
    loading,
    pathname,
    requiresTicketSellingAccess,
    routeConfig,
    user,
  ]);

  useEffect(() => {
    if (!redirectDecision) return;

    if (redirectDecision.mode === "to-login" && redirectDecision.returnPath) {
      savePendingAuthRedirect(redirectDecision.returnPath);
    } else if (redirectDecision.mode === "post-login") {
      consumePendingAuthRedirect();
    }

    router.replace(redirectDecision.target);
  }, [redirectDecision, router]);

  // Only show blocking loader for protected routes while verifying session/access or redirecting
  const shouldBlockRender =
    (isProtected && (loading || (requiresTicketSellingAccess && isLoadingAccess))) ||
    Boolean(redirectDecision);

  if (shouldBlockRender) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--cz-canvas)]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-[3px] border-[var(--cz-accent)] border-t-transparent" />
          <p className="text-sm font-semibold text-[var(--cz-text-muted)]">
            Đang kiểm tra phiên làm việc...
          </p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

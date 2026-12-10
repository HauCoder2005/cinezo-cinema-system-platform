import { getRedirectUrlByRole, getRouteConfig } from "@/config/routes.config";
import { isClient, isManagementRole, UserRole } from "@/types/role";

export const AUTH_REDIRECT_STORAGE_KEY = "cinezo_auth_redirect";

const DISALLOWED_REDIRECT_PREFIXES = [
  "/login",
  "/register",
  "/forgot-password",
  "/not-authorized",
];

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

/**
 * Validates that a redirect target is a safe internal app path and cannot
 * cause open redirects or auth-page redirect loops.
 */
export function sanitizeRedirectPath(rawPath?: string | null): string | null {
  if (!rawPath) return null;

  const trimmed = rawPath.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.includes("://") ||
    trimmed.includes("\\")
  ) {
    return null;
  }

  const pathnameOnly = trimmed.split("?")[0].split("#")[0];
  if (
    DISALLOWED_REDIRECT_PREFIXES.some(
      (prefix) =>
        pathnameOnly === prefix || pathnameOnly.startsWith(`${prefix}/`),
    )
  ) {
    return null;
  }

  return trimmed;
}

export function buildLoginRedirectUrl(targetPath?: string | null): string {
  const safePath = sanitizeRedirectPath(targetPath);
  if (!safePath) return "/login";
  return `/login?redirect=${encodeURIComponent(safePath)}`;
}

export function buildRegisterRedirectUrl(targetPath?: string | null): string {
  const safePath = sanitizeRedirectPath(targetPath);
  if (!safePath) return "/register";
  return `/register?redirect=${encodeURIComponent(safePath)}`;
}

export function savePendingAuthRedirect(targetPath?: string | null): void {
  if (!isBrowser()) return;
  const safePath = sanitizeRedirectPath(targetPath);
  if (!safePath) return;

  try {
    sessionStorage.setItem(AUTH_REDIRECT_STORAGE_KEY, safePath);
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export function peekPendingAuthRedirect(): string | null {
  if (!isBrowser()) return null;

  try {
    return sanitizeRedirectPath(
      sessionStorage.getItem(AUTH_REDIRECT_STORAGE_KEY),
    );
  } catch {
    return null;
  }
}

export function consumePendingAuthRedirect(): string | null {
  if (!isBrowser()) return null;

  try {
    const raw = sessionStorage.getItem(AUTH_REDIRECT_STORAGE_KEY);
    sessionStorage.removeItem(AUTH_REDIRECT_STORAGE_KEY);
    return sanitizeRedirectPath(raw);
  } catch {
    return null;
  }
}

export function clearPendingAuthRedirect(): void {
  if (!isBrowser()) return;

  try {
    sessionStorage.removeItem(AUTH_REDIRECT_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function isRedirectAllowedForRole(
  targetPath: string,
  role?: UserRole | string | null,
): boolean {
  if (!role) return true;

  const pathnameOnly = targetPath.split("?")[0].split("#")[0];
  const config = getRouteConfig(pathnameOnly);
  if (!config) return true;

  switch (config.guard) {
    case "client":
      return isClient(role);
    case "admin":
      if (!isManagementRole(role)) return false;
      if (config.roles && !config.roles.includes(role as UserRole)) return false;
      return true;
    case "admin-only":
      return role !== UserRole.CLIENT;
    case "guest":
      return false;
    default:
      return true;
  }
}

interface SearchParamLike {
  get(name: string): string | null;
}

export function extractRedirectFromSearchParams(
  searchParams?: SearchParamLike | null,
): string | null {
  if (!searchParams) return null;
  return (
    sanitizeRedirectPath(searchParams.get("redirect")) ||
    sanitizeRedirectPath(searchParams.get("returnUrl"))
  );
}

export function resolvePostLoginRedirect(
  searchParams?: SearchParamLike | null,
  role?: UserRole | string | null,
  options: { consumeStorage?: boolean } = {},
): string {
  const fromQuery = extractRedirectFromSearchParams(searchParams);
  const fromStorage = options.consumeStorage
    ? consumePendingAuthRedirect()
    : peekPendingAuthRedirect();

  const candidate = fromQuery || fromStorage;
  if (candidate && isRedirectAllowedForRole(candidate, role)) {
    return candidate;
  }

  return role ? getRedirectUrlByRole(role) : "/";
}

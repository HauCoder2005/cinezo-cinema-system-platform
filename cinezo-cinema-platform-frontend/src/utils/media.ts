import { appConfig } from "@/config";

const DEFAULT_FALLBACK = "/poster/poster.jpg";

const LOCAL_PUBLIC_PREFIXES = [
  "/poster/",
  "/logo/",
  "/cinemas/",
  "/auth/",
  "/payment/",
  "/illustrations/",
] as const;

function isLocalPublicAsset(path: string): boolean {
  return LOCAL_PUBLIC_PREFIXES.some((prefix) => path.startsWith(prefix));
}

function isDirectUrl(path: string): boolean {
  return (
    path.startsWith("http://") ||
    path.startsWith("https://") ||
    path.startsWith("data:") ||
    path.startsWith("blob:")
  );
}

/**
 * Builds an ordered, deduplicated list of candidate URLs for a media path.
 * Normalizes accidental double slashes (e.g. `/media//cinemas/...`) and
 * resolves bundled local public assets directly without wasted failing API requests.
 */
export function getMediaCandidates(
  path?: string | null,
  fallback: string = DEFAULT_FALLBACK,
): string[] {
  const raw = path?.trim();
  if (!raw) {
    return [fallback];
  }

  if (isDirectUrl(raw)) {
    return Array.from(new Set([raw, fallback]));
  }

  const cleanPath = `/${raw.replace(/\\/g, "/").replace(/^\/+/, "").replace(/\/{2,}/g, "/")}`;

  if (isLocalPublicAsset(cleanPath)) {
    return Array.from(new Set([cleanPath, fallback]));
  }

  // Handle backend-prefixed seeded local assets like `/media//cinemas/cinema-2.jpeg`
  if (cleanPath.startsWith("/media/")) {
    const stripped = cleanPath.slice("/media".length);
    if (isLocalPublicAsset(stripped)) {
      return Array.from(new Set([stripped, fallback]));
    }
  }

  const base = appConfig.imageBaseUrl;
  const normalized = cleanPath.replace(/^\/+/, "");

  const candidates = normalized.startsWith("media/")
    ? [`${base}/${normalized}`, `${base}/${normalized.slice("media/".length)}`, fallback]
    : [`${base}/media/${normalized}`, `${base}/${normalized}`, fallback];

  return Array.from(new Set(candidates));
}

export function resolveMediaUrl(
  path?: string | null,
  fallback: string = DEFAULT_FALLBACK,
): string {
  return getMediaCandidates(path, fallback)[0];
}

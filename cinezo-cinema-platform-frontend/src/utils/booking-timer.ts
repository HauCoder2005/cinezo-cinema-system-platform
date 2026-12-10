const DEFAULT_HOLD_MINUTES = 10;
const MAX_REASONABLE_HOLD_MS = 60 * 60 * 1000; // 60 minutes

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function coerceToIsoLikeString(raw: unknown): string | null {
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    return trimmed.length > 0 ? trimmed : null;
  }

  // Handle Jackson array serialization for LocalDateTime: [year, month, day, hour, minute, second?, nano?]
  if (Array.isArray(raw) && raw.length >= 5) {
    const [year, month, day, hour, minute, second = 0] = raw.map(Number);
    if ([year, month, day, hour, minute, second].every(Number.isFinite)) {
      return `${year}-${pad2(month)}-${pad2(day)}T${pad2(hour)}:${pad2(minute)}:${pad2(second)}`;
    }
  }

  return null;
}

function hasExplicitTimezone(iso: string): boolean {
  return /([zZ]|[+-]\d{2}:?\d{2})$/.test(iso);
}

/**
 * Normalizes backend `expiresAt` (often Java LocalDateTime without timezone offset,
 * which may be serialized in UTC inside Docker while the browser runs in +07:00)
 * into an unambiguous UTC ISO timestamp string (`...Z`).
 */
export function normalizeHoldExpiresAt(
  rawExpiresAt: unknown,
  fallbackMinutes = DEFAULT_HOLD_MINUTES,
): string {
  const now = Date.now();
  const fallbackIso = new Date(now + fallbackMinutes * 60 * 1000).toISOString();
  const str = coerceToIsoLikeString(rawExpiresAt);

  if (!str) return fallbackIso;

  // Normalize space separator ("YYYY-MM-DD HH:mm:ss") to ISO "T"
  const iso = str.includes(" ") && !str.includes("T") ? str.replace(" ", "T") : str;

  if (hasExplicitTimezone(iso)) {
    const parsed = Date.parse(iso);
    if (Number.isFinite(parsed) && parsed > now) {
      return new Date(parsed).toISOString();
    }
    return fallbackIso;
  }

  // Timezone-less Java LocalDateTime: test both browser-local and UTC interpretations
  const asLocal = Date.parse(iso);
  const asUtc = Date.parse(`${iso}Z`);

  const isLocalValid =
    Number.isFinite(asLocal) &&
    asLocal > now &&
    asLocal - now <= MAX_REASONABLE_HOLD_MS;
  const isUtcValid =
    Number.isFinite(asUtc) &&
    asUtc > now &&
    asUtc - now <= MAX_REASONABLE_HOLD_MS;

  if (isLocalValid && !isUtcValid) {
    return new Date(asLocal).toISOString();
  }
  if (isUtcValid && !isLocalValid) {
    return new Date(asUtc).toISOString();
  }
  if (isLocalValid && isUtcValid) {
    // Pick whichever is closer to the expected hold duration
    const target = now + fallbackMinutes * 60 * 1000;
    const chosen =
      Math.abs(asUtc - target) < Math.abs(asLocal - target) ? asUtc : asLocal;
    return new Date(chosen).toISOString();
  }

  return fallbackIso;
}

export function getRemainingHoldSeconds(
  holdExpiresAt?: string | null,
  nowMs = Date.now(),
): number | null {
  if (!holdExpiresAt) return null;
  const endMs = Date.parse(holdExpiresAt);
  if (!Number.isFinite(endMs)) return null;
  return Math.max(0, Math.floor((endMs - nowMs) / 1000));
}

export function formatHoldCountdown(secondsLeft: number): string {
  if (secondsLeft <= 0) return "00:00";
  const m = Math.floor(secondsLeft / 60);
  const s = secondsLeft % 60;
  return `${pad2(m)}:${pad2(s)}`;
}

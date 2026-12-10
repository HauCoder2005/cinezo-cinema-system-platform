import React, { useId } from "react";

export interface CinezoIconProps extends React.SVGProps<SVGSVGElement> {
  size?: number | string;
}

const utilityBase = (size: number | string = 20): React.SVGProps<SVGSVGElement> => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  "aria-hidden": true,
});

const brandBase = (size: number | string = 22): React.SVGProps<SVGSVGElement> => ({
  width: size,
  height: size,
  viewBox: "0 0 32 32",
  fill: "none",
  "aria-hidden": true,
});

/* ============================================================================
 * BRAND & THEME
 * ========================================================================== */

export function CinezoLogoMark({ size = 28, ...props }: CinezoIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" fill="none" aria-hidden="true" {...props}>
      <rect width="120" height="120" rx="30" fill="#FF4D5E" />
      <rect x="26" y="26" width="68" height="18" rx="4" fill="#FFFFFF" />
      <rect x="26" y="76" width="68" height="18" rx="4" fill="#FFFFFF" />
      <polygon points="76,44 94,44 44,76 26,76" fill="#FFB547" />
      <circle cx="60" cy="60" r="15" fill="#0B0B12" />
      <polygon points="55,52 55,68 69,60" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

export function IconSun({ size = 20, ...props }: CinezoIconProps) {
  return (
    <svg {...utilityBase(size)} {...props}>
      <circle cx="12" cy="12" r="5.2" fill="#FFB43B" />
      <circle cx="12" cy="12" r="8.2" fill="#FFB43B" fillOpacity="0.18" />
      <path
        d="M12 2.2v2.1M12 19.7v2.1M4.9 4.9l1.5 1.5M17.6 17.6l1.5 1.5M2.2 12h2.1M19.7 12h2.1M4.9 19.1l1.5-1.5M17.6 6.4l1.5-1.5"
        stroke="#F59E0B"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function IconMoon({ size = 20, ...props }: CinezoIconProps) {
  return (
    <svg {...utilityBase(size)} {...props}>
      <path
        d="M20.3 14.5A8.2 8.2 0 0 1 9.5 3.7a8.3 8.3 0 1 0 10.8 10.8Z"
        fill="#3B82F6"
        fillOpacity="0.24"
        stroke="#2563EB"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M17.8 4.4l.6 1.7 1.7.6-1.7.6-.6 1.7-.6-1.7-1.7-.6 1.7-.6.6-1.7Z"
        fill="#F59E0B"
      />
    </svg>
  );
}

/* ============================================================================
 * UI CHROME & UTILITY (CLEAN MONOCHROME)
 * ========================================================================== */

export function IconMenu({ size = 20, ...props }: CinezoIconProps) {
  return (
    <svg {...utilityBase(size)} {...props}>
      <rect x="3" y="5.5" width="18" height="2.4" rx="1.2" fill="currentColor" />
      <rect x="3" y="10.8" width="13.5" height="2.4" rx="1.2" fill="currentColor" fillOpacity="0.65" />
      <rect x="3" y="16.1" width="18" height="2.4" rx="1.2" fill="currentColor" />
    </svg>
  );
}

export function IconClose({ size = 18, ...props }: CinezoIconProps) {
  return (
    <svg {...utilityBase(size)} {...props}>
      <path d="M7 7l10 10M17 7L7 17" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
    </svg>
  );
}

export function IconSearch({ size = 18, ...props }: CinezoIconProps) {
  return (
    <svg {...utilityBase(size)} {...props}>
      <circle cx="10.8" cy="10.8" r="6.6" stroke="currentColor" strokeWidth="1.9" />
      <path d="M16 16l4.2 4.2" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
    </svg>
  );
}

export function IconChevronRight({ size = 16, ...props }: CinezoIconProps) {
  return (
    <svg {...utilityBase(size)} {...props}>
      <path d="M9.5 6.5L15 12l-5.5 5.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconChevronLeft({ size = 16, ...props }: CinezoIconProps) {
  return (
    <svg {...utilityBase(size)} {...props}>
      <path d="M14.5 6.5L9 12l5.5 5.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconChevronDown({ size = 16, ...props }: CinezoIconProps) {
  return (
    <svg {...utilityBase(size)} {...props}>
      <path d="M6.5 9.5L12 15l5.5-5.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconArrowLeft({ size = 18, ...props }: CinezoIconProps) {
  return (
    <svg {...utilityBase(size)} {...props}>
      <path d="M19 12H5.5M11 6.5L5.5 12 11 17.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconArrowUpRight({ size = 16, ...props }: CinezoIconProps) {
  return (
    <svg {...utilityBase(size)} {...props}>
      <path d="M7 17L17 7M9.5 7H17v7.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconReset({ size = 18, ...props }: CinezoIconProps) {
  return (
    <svg {...utilityBase(size)} {...props}>
      <path d="M4.5 12a7.5 7.5 0 1 0 2.3-5.4L4.5 8.8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M4.5 4.2v4.6h4.6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconLoader({ size = 18, className = "", ...props }: CinezoIconProps) {
  return (
    <svg {...utilityBase(size)} className={`animate-spin ${className}`} {...props}>
      <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="2.4" strokeOpacity="0.25" />
      <path d="M20.5 12A8.5 8.5 0 0 0 12 3.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export function IconLogout({ size = 18, ...props }: CinezoIconProps) {
  return (
    <svg {...utilityBase(size)} {...props}>
      <path d="M10 20.5H5.5a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2H10" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
      <path d="M15.5 16.5L20.5 12l-5-4.5M20 12H9.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconEye({ size = 18, ...props }: CinezoIconProps) {
  return (
    <svg {...utilityBase(size)} {...props}>
      <path d="M2.5 12S6 6 12 6s9.5 6 9.5 6-3.5 6-9.5 6S2.5 12 2.5 12Z" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="12" cy="12" r="2.8" fill="currentColor" />
    </svg>
  );
}

export function IconEyeOff({ size = 18, ...props }: CinezoIconProps) {
  return (
    <svg {...utilityBase(size)} {...props}>
      <path d="M3 12s3.5-6 9-6c1.5 0 2.9.4 4.1 1.1M21 12s-3.5 6-9 6c-1.5 0-2.9-.4-4.1-1.1" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M3.5 3.5l17 17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function IconSidebarToggle({ size = 19, ...props }: CinezoIconProps) {
  return (
    <svg {...utilityBase(size)} {...props}>
      <rect x="3" y="4" width="18" height="16" rx="2.6" stroke="currentColor" strokeWidth="1.8" />
      <path d="M9.2 4.4v15.2" stroke="currentColor" strokeWidth="1.8" />
      <rect x="5.3" y="7.5" width="1.8" height="9" rx="0.9" fill="currentColor" fillOpacity="0.5" />
    </svg>
  );
}

export function IconFilter({ size = 18, ...props }: CinezoIconProps) {
  return (
    <svg {...utilityBase(size)} {...props}>
      <path
        d="M4 5.5h16l-6.2 7.2v5.3l-3.6 1.8v-7.1L4 5.5Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/* ============================================================================
 * CINEZO SIGNATURE ILLUSTRATED SVG ICONS (MATCHING HOME ILLUSTRATIONS)
 * Unified 4-Tone Cinema Palette:
 *   Royal Blue (#38BDF8 -> #03599D -> #0A3966)
 *   Coral Red  (#FF5E6A -> #E03140)
 *   Warm Gold  (#FFD166 -> #F59E0B)
 *   Emerald    (#34D399 -> #059669) + Cream White (#FFFDF9)
 * ========================================================================== */

export function IconTicket({ size = 20, ...props }: CinezoIconProps) {
  const uid = useId();
  return (
    <svg {...brandBase(size)} {...props}>
      <defs>
        <linearGradient id={`${uid}-b`} x1="4" y1="6" x2="26" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#258DCF" />
          <stop offset="100%" stopColor="#0A3966" />
        </linearGradient>
        <linearGradient id={`${uid}-r`} x1="4" y1="8" x2="28" y2="25" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF5E6A" />
          <stop offset="100%" stopColor="#E03140" />
        </linearGradient>
        <linearGradient id={`${uid}-g`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFD166" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>
      {/* Back blue ticket */}
      <g transform="rotate(-10 16 15)">
        <rect x="5" y="7" width="22" height="15" rx="3" fill={`url(#${uid}-b)`} />
      </g>
      {/* Front coral ticket with side notches */}
      <g transform="rotate(4 16 17)">
        <path
          d="M4 11.5A2.5 2.5 0 0 1 6.5 9h19A2.5 2.5 0 0 1 28 11.5v2.3a2.2 2.2 0 0 0 0 4.4v2.3A2.5 2.5 0 0 1 25.5 23h-19A2.5 2.5 0 0 1 4 20.5v-2.3a2.2 2.2 0 0 0 0-4.4v-2.3Z"
          fill={`url(#${uid}-r)`}
        />
        <rect x="7" y="11.2" width="11.5" height="9.6" rx="1.8" fill="#FFFDF9" />
        <path
          d="M11.6 13.1l.8 1.65 1.8.25-1.3 1.25.3 1.8-1.6-.85-1.6.85.3-1.8-1.3-1.25 1.8-.25.8-1.65Z"
          fill={`url(#${uid}-g)`}
        />
        <line x1="20.5" y1="10.8" x2="20.5" y2="21.2" stroke="#FFFFFF" strokeWidth="1.3" strokeDasharray="1.8 1.8" strokeLinecap="round" strokeOpacity="0.8" />
        <rect x="22.4" y="12.2" width="3.6" height="7.6" rx="1.1" fill="#FFFDF9" />
        <rect x="23.4" y="13.6" width="1.6" height="1.6" rx="0.4" fill="#0F172A" />
        <rect x="23.4" y="16.4" width="1.6" height="2" rx="0.4" fill="#03599D" />
      </g>
    </svg>
  );
}

export function IconFilm({ size = 20, ...props }: CinezoIconProps) {
  const uid = useId();
  return (
    <svg {...brandBase(size)} {...props}>
      <defs>
        <linearGradient id={`${uid}-b`} x1="4" y1="6" x2="28" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="55%" stopColor="#03599D" />
          <stop offset="100%" stopColor="#0A3966" />
        </linearGradient>
        <linearGradient id={`${uid}-r`} x1="4" y1="6" x2="28" y2="12" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF5E6A" />
          <stop offset="100%" stopColor="#E03140" />
        </linearGradient>
      </defs>
      {/* Film body */}
      <rect x="3.5" y="10.5" width="25" height="16.5" rx="3.5" fill={`url(#${uid}-b)`} />
      {/* Clapper top bar */}
      <path d="M3.5 9.5A3 3 0 0 1 6.5 6.5h19a3 3 0 0 1 3 3v2H3.5v-2Z" fill={`url(#${uid}-r)`} />
      {/* White clapper stripes */}
      <path d="M8.5 6.5h3l-2 5h-3l2-5ZM15.5 6.5h3l-2 5h-3l2-5ZM22.5 6.5h3l-2 5h-3l2-5Z" fill="#FFFDF9" fillOpacity="0.9" />
      {/* Play circle inside */}
      <circle cx="16" cy="19" r="5" fill="#FFFFFF" fillOpacity="0.2" />
      <path d="M14.6 16.5L19 19l-4.4 2.5v-5Z" fill="#FFFFFF" />
      {/* Tiny gold badge */}
      <rect x="22" y="13.5" width="4" height="2.2" rx="1" fill="#FFD166" />
    </svg>
  );
}

export function IconClock({ size = 18, ...props }: CinezoIconProps) {
  const uid = useId();
  return (
    <svg {...brandBase(size)} {...props}>
      <defs>
        <linearGradient id={`${uid}-b`} x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="60%" stopColor="#03599D" />
          <stop offset="100%" stopColor="#0A3966" />
        </linearGradient>
      </defs>
      <circle cx="16" cy="16" r="12.5" fill={`url(#${uid}-b)`} />
      <circle cx="16" cy="16" r="9" fill="#FFFDF9" />
      <path d="M16 10.5V16l3.8 2.2" stroke="#0F172A" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="16" cy="16" r="1.8" fill="#FF5E6A" />
      <circle cx="16" cy="8.5" r="1" fill="#F59E0B" />
    </svg>
  );
}

export function IconCalendar({ size = 20, ...props }: CinezoIconProps) {
  const uid = useId();
  return (
    <svg {...brandBase(size)} {...props}>
      <defs>
        <linearGradient id={`${uid}-r`} x1="4" y1="5" x2="28" y2="12" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF5E6A" />
          <stop offset="100%" stopColor="#E03140" />
        </linearGradient>
        <linearGradient id={`${uid}-b`} x1="4" y1="11" x2="28" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#E2E8F0" />
        </linearGradient>
      </defs>
      {/* Calendar body */}
      <rect x="4" y="6.5" width="24" height="21" rx="4" fill={`url(#${uid}-b)`} />
      {/* Coral top header */}
      <path d="M4 10.5a4 4 0 0 1 4-4h16a4 4 0 0 1 4 4v2.7H4v-2.7Z" fill={`url(#${uid}-r)`} />
      {/* Rings */}
      <rect x="9.5" y="3.5" width="3" height="5.5" rx="1.5" fill="#03599D" />
      <rect x="19.5" y="3.5" width="3" height="5.5" rx="1.5" fill="#03599D" />
      {/* Date tiles */}
      <rect x="7.8" y="16" width="4.4" height="4" rx="1.1" fill="#03599D" />
      <rect x="13.8" y="16" width="4.4" height="4" rx="1.1" fill="#38BDF8" />
      <rect x="19.8" y="16" width="4.4" height="4" rx="1.1" fill="#FFD166" />
      <rect x="7.8" y="21.6" width="4.4" height="3.2" rx="1" fill="#CBD5E1" />
      <rect x="13.8" y="21.6" width="4.4" height="3.2" rx="1" fill="#FF5E6A" />
      <rect x="19.8" y="21.6" width="4.4" height="3.2" rx="1" fill="#CBD5E1" />
    </svg>
  );
}

export function IconMapPin({ size = 20, ...props }: CinezoIconProps) {
  const uid = useId();
  return (
    <svg {...brandBase(size)} {...props}>
      <defs>
        <linearGradient id={`${uid}-r`} x1="8" y1="4" x2="24" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF5E6A" />
          <stop offset="100%" stopColor="#E03140" />
        </linearGradient>
      </defs>
      <ellipse cx="16" cy="28" rx="7" ry="2" fill="#03599D" fillOpacity="0.35" />
      <path
        d="M16 27.2S6.8 19.6 6.8 12.6a9.2 9.2 0 1 1 18.4 0c0 7-9.2 14.6-9.2 14.6Z"
        fill={`url(#${uid}-r)`}
      />
      <circle cx="16" cy="12.5" r="4.2" fill="#FFFDF9" />
      <circle cx="16" cy="12.5" r="2" fill="#03599D" />
    </svg>
  );
}

export function IconPlay({ size = 20, ...props }: CinezoIconProps) {
  const uid = useId();
  return (
    <svg {...brandBase(size)} {...props}>
      <defs>
        <linearGradient id={`${uid}-b`} x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="55%" stopColor="#03599D" />
          <stop offset="100%" stopColor="#0A3966" />
        </linearGradient>
      </defs>
      <circle cx="16" cy="16" r="12.5" fill={`url(#${uid}-b)`} />
      <path d="M13 10.6L22.2 16 13 21.4v-10.8Z" fill="#FFFFFF" />
    </svg>
  );
}

export function IconStar({
  size = 18,
  filled = true,
  ...props
}: CinezoIconProps & { filled?: boolean }) {
  const uid = useId();
  return (
    <svg {...brandBase(size)} {...props}>
      <defs>
        <linearGradient id={`${uid}-g`} x1="6" y1="4" x2="26" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFD166" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>
      <path
        d="M16 4l3.6 7.4 8.1 1.2-5.9 5.7 1.4 8.1L16 22.5l-7.2 3.9 1.4-8.1-5.9-5.7 8.1-1.2L16 4Z"
        fill={filled ? `url(#${uid}-g)` : "#94A3B8"}
        fillOpacity={filled ? 1 : 0.3}
      />
    </svg>
  );
}

export function IconNews({ size = 20, ...props }: CinezoIconProps) {
  const uid = useId();
  return (
    <svg {...brandBase(size)} {...props}>
      <defs>
        <linearGradient id={`${uid}-b`} x1="4" y1="5" x2="28" y2="27" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="55%" stopColor="#03599D" />
          <stop offset="100%" stopColor="#0A3966" />
        </linearGradient>
        <linearGradient id={`${uid}-r`} x1="7" y1="9" x2="15" y2="17" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF5E6A" />
          <stop offset="100%" stopColor="#E03140" />
        </linearGradient>
      </defs>
      <rect x="4" y="5.5" width="24" height="21" rx="3.8" fill={`url(#${uid}-b)`} />
      <rect x="6.5" y="8" width="19" height="16" rx="2.2" fill="#FFFDF9" />
      <rect x="8.5" y="10" width="7.2" height="6.8" rx="1.4" fill={`url(#${uid}-r)`} />
      <rect x="17.5" y="10.5" width="6" height="2.2" rx="1.1" fill="#03599D" />
      <rect x="17.5" y="14.2" width="4.8" height="2.2" rx="1.1" fill="#94A3B8" />
      <rect x="8.5" y="19" width="15" height="2.2" rx="1.1" fill="#0F172A" fillOpacity="0.6" />
    </svg>
  );
}

export function IconQrCode({ size = 20, ...props }: CinezoIconProps) {
  const uid = useId();
  return (
    <svg {...brandBase(size)} {...props}>
      <defs>
        <linearGradient id={`${uid}-b`} x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="60%" stopColor="#03599D" />
          <stop offset="100%" stopColor="#0A3966" />
        </linearGradient>
      </defs>
      <rect x="4" y="4" width="24" height="24" rx="4.5" fill={`url(#${uid}-b)`} />
      <rect x="7" y="7" width="18" height="18" rx="2.5" fill="#FFFDF9" />
      <rect x="9.2" y="9.2" width="5" height="5" rx="1" fill="#0F172A" />
      <rect x="17.8" y="9.2" width="5" height="5" rx="1" fill="#0F172A" />
      <rect x="9.2" y="17.8" width="5" height="5" rx="1" fill="#0F172A" />
      <rect x="17.8" y="17.8" width="2.2" height="2.2" rx="0.5" fill="#03599D" />
      <rect x="20.6" y="20.4" width="2.2" height="2.4" rx="0.5" fill="#03599D" />
      <rect x="5" y="15" width="22" height="2.2" rx="1.1" fill="#FF5E6A" />
    </svg>
  );
}

export function IconStorefront({ size = 20, ...props }: CinezoIconProps) {
  const uid = useId();
  return (
    <svg {...brandBase(size)} {...props}>
      <defs>
        <linearGradient id={`${uid}-b`} x1="5" y1="12" x2="27" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#258DCF" />
          <stop offset="100%" stopColor="#0A3966" />
        </linearGradient>
        <linearGradient id={`${uid}-r`} x1="4" y1="5" x2="28" y2="14" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF5E6A" />
          <stop offset="100%" stopColor="#E03140" />
        </linearGradient>
      </defs>
      <rect x="5.5" y="12.5" width="21" height="14.5" rx="2.5" fill={`url(#${uid}-b)`} />
      <path d="M4 12L6.2 5.5A1.8 1.8 0 0 1 7.9 4.3h16.2a1.8 1.8 0 0 1 1.7 1.2L28 12a3 3 0 0 1-5.8 1 3 3 0 0 1-6.2 0 3 3 0 0 1-6.2 0A3 3 0 0 1 4 12Z" fill={`url(#${uid}-r)`} />
      <path d="M11 4.3h3.5l-.8 8.7h-3.4l.7-8.7ZM18.2 4.3h3.5l.8 8.7h-3.4l-.9-8.7Z" fill="#FFFDF9" fillOpacity="0.92" />
      <rect x="12.5" y="18.2" width="7" height="8.8" rx="1.6" fill="#FFD166" />
      <circle cx="17.6" cy="22.8" r="0.9" fill="#0F172A" />
    </svg>
  );
}

export function IconBell({ size = 20, ...props }: CinezoIconProps) {
  const uid = useId();
  return (
    <svg {...brandBase(size)} {...props}>
      <defs>
        <linearGradient id={`${uid}-g`} x1="7" y1="4" x2="25" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFD166" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>
      <path
        d="M16 4.5a7.5 7.5 0 0 0-7.5 7.5v4.5c0 1.2-.5 2.4-1.4 3.2l-.9.8A1.2 1.2 0 0 0 7 22.5h18a1.2 1.2 0 0 0 .8-2l-.9-.8c-.9-.8-1.4-2-1.4-3.2V12A7.5 7.5 0 0 0 16 4.5Z"
        fill={`url(#${uid}-g)`}
      />
      <path d="M12.5 24a3.5 3.5 0 0 0 7 0h-7Z" fill="#B45309" />
      <circle cx="23.5" cy="8.5" r="3.2" fill="#FF5E6A" stroke="#FFFDF9" strokeWidth="1.2" />
    </svg>
  );
}

/* ============================================================================
 * AUTH & PEOPLE (CINEZO ILLUSTRATED)
 * ========================================================================== */

export function IconUser({ size = 20, ...props }: CinezoIconProps) {
  const uid = useId();
  return (
    <svg {...brandBase(size)} {...props}>
      <defs>
        <linearGradient id={`${uid}-b`} x1="5" y1="16" x2="27" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="60%" stopColor="#03599D" />
          <stop offset="100%" stopColor="#0A3966" />
        </linearGradient>
        <linearGradient id={`${uid}-g`} x1="11" y1="5" x2="21" y2="15" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFD166" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>
      <circle cx="16" cy="10.2" r="5.2" fill={`url(#${uid}-g)`} />
      <path d="M6.2 26.8a9.8 9.8 0 0 1 19.6 0v.7H6.2v-.7Z" fill={`url(#${uid}-b)`} />
    </svg>
  );
}

export function IconUsers({ size = 20, ...props }: CinezoIconProps) {
  const uid = useId();
  return (
    <svg {...brandBase(size)} {...props}>
      <defs>
        <linearGradient id={`${uid}-b`} x1="4" y1="16" x2="22" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="55%" stopColor="#03599D" />
          <stop offset="100%" stopColor="#0A3966" />
        </linearGradient>
        <linearGradient id={`${uid}-r`} x1="16" y1="16" x2="29" y2="27" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF5E6A" />
          <stop offset="100%" stopColor="#E03140" />
        </linearGradient>
        <linearGradient id={`${uid}-g`} x1="8" y1="5" x2="18" y2="15" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFD166" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>
      {/* Back person */}
      <circle cx="22.2" cy="11.5" r="3.8" fill="#94A3B8" />
      <path d="M16.5 26.5c.4-4.2 3.2-6.8 6.5-6.8 3.2 0 5.5 2.5 5.8 6.8H16.5Z" fill={`url(#${uid}-r)`} />
      {/* Front person */}
      <circle cx="12.5" cy="10.2" r="4.6" fill={`url(#${uid}-g)`} />
      <path d="M3.8 27.2a8.7 8.7 0 0 1 17.4 0H3.8Z" fill={`url(#${uid}-b)`} />
    </svg>
  );
}

export function IconMail({ size = 20, ...props }: CinezoIconProps) {
  const uid = useId();
  return (
    <svg {...brandBase(size)} {...props}>
      <defs>
        <linearGradient id={`${uid}-b`} x1="4" y1="7" x2="28" y2="25" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="60%" stopColor="#03599D" />
          <stop offset="100%" stopColor="#0A3966" />
        </linearGradient>
      </defs>
      <rect x="3.5" y="6.5" width="25" height="19" rx="3.5" fill={`url(#${uid}-b)`} />
      <path d="M5.5 9l10.5 8L26.5 9" stroke="#FFFDF9" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="24" cy="9.5" r="2.6" fill="#FF5E6A" />
    </svg>
  );
}

export function IconLock({ size = 20, ...props }: CinezoIconProps) {
  const uid = useId();
  return (
    <svg {...brandBase(size)} {...props}>
      <defs>
        <linearGradient id={`${uid}-b`} x1="6" y1="13" x2="26" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="55%" stopColor="#03599D" />
          <stop offset="100%" stopColor="#0A3966" />
        </linearGradient>
      </defs>
      <path d="M10.5 14v-3.5a5.5 5.5 0 0 1 11 0V14" stroke="#94A3B8" strokeWidth="3" strokeLinecap="round" />
      <rect x="6" y="13.5" width="20" height="14.5" rx="3.8" fill={`url(#${uid}-b)`} />
      <circle cx="16" cy="20.2" r="2.2" fill="#FFD166" />
      <rect x="15.1" y="21.5" width="1.8" height="3.2" rx="0.9" fill="#FFD166" />
    </svg>
  );
}

export function IconKey({ size = 20, ...props }: CinezoIconProps) {
  const uid = useId();
  return (
    <svg {...brandBase(size)} {...props}>
      <defs>
        <linearGradient id={`${uid}-g`} x1="4" y1="10" x2="28" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFD166" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>
      <circle cx="11" cy="16" r="6" fill={`url(#${uid}-g)`} />
      <circle cx="10.2" cy="16" r="2.2" fill="#0A3966" />
      <path d="M16.5 16h11M22.5 16v4M26.5 16v2.8" stroke={`url(#${uid}-g)`} strokeWidth="2.8" strokeLinecap="round" />
    </svg>
  );
}

export function IconPhone({ size = 20, ...props }: CinezoIconProps) {
  const uid = useId();
  return (
    <svg {...brandBase(size)} {...props}>
      <defs>
        <linearGradient id={`${uid}-b`} x1="5" y1="5" x2="27" y2="27" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="60%" stopColor="#03599D" />
          <stop offset="100%" stopColor="#0A3966" />
        </linearGradient>
      </defs>
      <path
        d="M7.5 5.5h4.6l2 5.5-2.8 2.1a14.5 14.5 0 0 0 7.6 7.6l2.1-2.8 5.5 2v4.6a2.3 2.3 0 0 1-2.5 2.3C13.2 26.2 5.8 18.8 5.2 8a2.3 2.3 0 0 1 2.3-2.5Z"
        fill={`url(#${uid}-b)`}
      />
    </svg>
  );
}

export function IconGift({ size = 20, ...props }: CinezoIconProps) {
  const uid = useId();
  return (
    <svg {...brandBase(size)} {...props}>
      <defs>
        <linearGradient id={`${uid}-r`} x1="5" y1="10" x2="27" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF5E6A" />
          <stop offset="100%" stopColor="#E03140" />
        </linearGradient>
      </defs>
      <rect x="5.5" y="14" width="21" height="13.5" rx="3" fill={`url(#${uid}-r)`} />
      <rect x="4" y="9.5" width="24" height="5" rx="2" fill="#FF7583" />
      <rect x="14" y="9.5" width="4" height="18" fill="#FFD166" />
      <path d="M16 9.5c-1.5-3.4-5.5-4.4-5.5-1.8S13.8 9.5 16 9.5ZM16 9.5c1.5-3.4 5.5-4.4 5.5-1.8S18.2 9.5 16 9.5Z" fill="#FFD166" />
    </svg>
  );
}

export function IconSparkles({ size = 20, ...props }: CinezoIconProps) {
  const uid = useId();
  return (
    <svg {...brandBase(size)} {...props}>
      <defs>
        <linearGradient id={`${uid}-g`} x1="6" y1="4" x2="24" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFD166" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>
      <path d="M14.5 3.5l2.5 7.5 7.5 2.5-7.5 2.5-2.5 7.5-2.5-7.5-7.5-2.5 7.5-2.5 2.5-7.5Z" fill={`url(#${uid}-g)`} />
      <path d="M24 19l1.1 3.1 3.1 1.1-3.1 1.1L24 27.4l-1.1-3.1-3.1-1.1 3.1-1.1L24 19Z" fill="#FF5E6A" />
    </svg>
  );
}

export function IconShield({ size = 20, ...props }: CinezoIconProps) {
  const uid = useId();
  return (
    <svg {...brandBase(size)} {...props}>
      <defs>
        <linearGradient id={`${uid}-e`} x1="6" y1="4" x2="26" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
      </defs>
      <path
        d="M16 3.5L6 7.5v8c0 6.5 4.2 11.4 10 13.5 5.8-2.1 10-7 10-13.5v-8L16 3.5Z"
        fill={`url(#${uid}-e)`}
      />
      <path d="M11.6 16.2l3 3 5.8-6" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconSmartphone({ size = 20, ...props }: CinezoIconProps) {
  const uid = useId();
  return (
    <svg {...brandBase(size)} {...props}>
      <defs>
        <linearGradient id={`${uid}-b`} x1="9" y1="4" x2="23" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#03599D" />
        </linearGradient>
      </defs>
      <rect x="8" y="3" width="16" height="26" rx="3.5" fill="#0F172A" />
      <rect x="10" y="5.5" width="12" height="19" rx="1.8" fill={`url(#${uid}-b)`} />
      <rect x="13.5" y="26" width="5" height="1.4" rx="0.7" fill="#94A3B8" />
      <rect x="12" y="10.5" width="8" height="5.5" rx="1.4" fill="#FF5E6A" />
    </svg>
  );
}

/* ============================================================================
 * ADMIN DASHBOARD & OPERATIONS (CINEZO ILLUSTRATED — MATCHES IMAGE 2)
 * ========================================================================== */

export function IconDashboard({ size = 22, ...props }: CinezoIconProps) {
  const uid = useId();
  return (
    <svg {...brandBase(size)} {...props}>
      <defs>
        <linearGradient id={`${uid}-b`} x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="55%" stopColor="#03599D" />
          <stop offset="100%" stopColor="#0A3966" />
        </linearGradient>
        <linearGradient id={`${uid}-r`} x1="17" y1="4" x2="28" y2="14" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF5E6A" />
          <stop offset="100%" stopColor="#E03140" />
        </linearGradient>
        <linearGradient id={`${uid}-g`} x1="4" y1="19" x2="15" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFD166" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>
      <rect x="4" y="4" width="11" height="13.5" rx="3" fill={`url(#${uid}-b)`} />
      <rect x="17" y="4" width="11" height="8.5" rx="3" fill={`url(#${uid}-r)`} />
      <rect x="17" y="14.5" width="11" height="13.5" rx="3" fill={`url(#${uid}-b)`} />
      <rect x="4" y="19.5" width="11" height="8.5" rx="3" fill={`url(#${uid}-g)`} />
      <rect x="6.5" y="7" width="6" height="2" rx="1" fill="#FFFDF9" fillOpacity="0.85" />
      <rect x="6.5" y="11" width="4" height="2" rx="1" fill="#FFFDF9" fillOpacity="0.55" />
      <rect x="19.5" y="18" width="2.2" height="7" rx="1" fill="#FFFDF9" fillOpacity="0.65" />
      <rect x="23.2" y="20.5" width="2.2" height="4.5" rx="1" fill="#FFD166" />
    </svg>
  );
}

export function IconPos({ size = 22, ...props }: CinezoIconProps) {
  const uid = useId();
  return (
    <svg {...brandBase(size)} {...props}>
      <defs>
        <linearGradient id={`${uid}-b`} x1="4" y1="5" x2="28" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="55%" stopColor="#03599D" />
          <stop offset="100%" stopColor="#0A3966" />
        </linearGradient>
        <linearGradient id={`${uid}-r`} x1="8" y1="9" x2="18" y2="17" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF5E6A" />
          <stop offset="100%" stopColor="#E03140" />
        </linearGradient>
      </defs>
      {/* Stand */}
      <rect x="13.5" y="21" width="5" height="5" fill="#64748B" />
      <rect x="9.5" y="25" width="13" height="3" rx="1.5" fill="#03599D" />
      {/* Monitor frame */}
      <rect x="3.5" y="5" width="25" height="17" rx="3.5" fill="#0F172A" />
      <rect x="5.5" y="7" width="21" height="13" rx="2" fill={`url(#${uid}-b)`} />
      {/* Mini ticket on POS screen */}
      <rect x="7.5" y="9.2" width="9" height="8.5" rx="1.6" fill={`url(#${uid}-r)`} />
      <rect x="9.2" y="11.2" width="5.5" height="1.8" rx="0.9" fill="#FFFDF9" />
      <rect x="9.2" y="14.2" width="3.8" height="1.6" rx="0.8" fill="#FFD166" />
      {/* POS keypad dots */}
      <rect x="18.5" y="9.5" width="6" height="2" rx="1" fill="#FFFDF9" fillOpacity="0.85" />
      <rect x="18.5" y="13" width="4.5" height="2" rx="1" fill="#FFD166" />
      <rect x="18.5" y="16.2" width="6" height="1.6" rx="0.8" fill="#34D399" />
    </svg>
  );
}

export function IconBuilding({ size = 22, ...props }: CinezoIconProps) {
  const uid = useId();
  return (
    <svg {...brandBase(size)} {...props}>
      <defs>
        <linearGradient id={`${uid}-b`} x1="5" y1="4" x2="23" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="55%" stopColor="#03599D" />
          <stop offset="100%" stopColor="#0A3966" />
        </linearGradient>
        <linearGradient id={`${uid}-r`} x1="6" y1="4" x2="21" y2="10" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF5E6A" />
          <stop offset="100%" stopColor="#E03140" />
        </linearGradient>
      </defs>
      {/* Side wing */}
      <rect x="19" y="12.5" width="9" height="15.5" rx="2.2" fill="#0A3966" />
      {/* Main cinema tower */}
      <rect x="4.5" y="5" width="16.5" height="23" rx="2.8" fill={`url(#${uid}-b)`} />
      {/* Cinema marquee banner */}
      <rect x="6.5" y="7" width="12.5" height="3.2" rx="1.2" fill={`url(#${uid}-r)`} />
      {/* Warm lit windows */}
      <rect x="7.5" y="12.2" width="4" height="3" rx="0.8" fill="#FFD166" />
      <rect x="14" y="12.2" width="4" height="3" rx="0.8" fill="#FFFDF9" />
      <rect x="7.5" y="17" width="4" height="3" rx="0.8" fill="#FFFDF9" />
      <rect x="14" y="17" width="4" height="3" rx="0.8" fill="#FFD166" />
      <rect x="22" y="16" width="3.5" height="2.8" rx="0.8" fill="#38BDF8" />
      <rect x="22" y="20.5" width="3.5" height="2.8" rx="0.8" fill="#38BDF8" />
      {/* Entrance */}
      <rect x="10.2" y="22.2" width="5" height="5.8" rx="1.2" fill="#FFFDF9" />
    </svg>
  );
}

export function IconDoor({ size = 22, ...props }: CinezoIconProps) {
  const uid = useId();
  return (
    <svg {...brandBase(size)} {...props}>
      <defs>
        <linearGradient id={`${uid}-b`} x1="4" y1="5" x2="28" y2="18" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="55%" stopColor="#03599D" />
          <stop offset="100%" stopColor="#1E3A8A" />
        </linearGradient>
        <linearGradient id={`${uid}-r`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FF5E6A" />
          <stop offset="100%" stopColor="#C92A38" />
        </linearGradient>
      </defs>
      {/* Cinema screen */}
      <rect x="4" y="4.5" width="24" height="14" rx="3" fill="#0F172A" />
      <rect x="6" y="6.5" width="20" height="10" rx="1.8" fill={`url(#${uid}-b)`} />
      <path d="M14.5 9.2L19 11.5l-4.5 2.3V9.2Z" fill="#FFFFFF" />
      <rect x="20.5" y="7.8" width="4" height="2" rx="0.8" fill="#FFD166" />
      {/* Plush red cinema seats */}
      <rect x="4.5" y="21" width="6.5" height="6" rx="2" fill={`url(#${uid}-r)`} />
      <rect x="12.75" y="21" width="6.5" height="6" rx="2" fill={`url(#${uid}-r)`} />
      <rect x="21" y="21" width="6.5" height="6" rx="2" fill={`url(#${uid}-r)`} />
    </svg>
  );
}

export function IconPopcorn({ size = 22, ...props }: CinezoIconProps) {
  const uid = useId();
  return (
    <svg {...brandBase(size)} {...props}>
      <defs>
        <linearGradient id={`${uid}-r`} x1="7" y1="12" x2="25" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF5E6A" />
          <stop offset="100%" stopColor="#E03140" />
        </linearGradient>
      </defs>
      {/* Fluffy popcorn puffs */}
      <circle cx="11" cy="9.5" r="3.6" fill="#FEF3C7" />
      <circle cx="16" cy="7.5" r="4.2" fill="#FDE68A" />
      <circle cx="21" cy="9.8" r="3.5" fill="#FEF3C7" />
      <circle cx="13.5" cy="11.2" r="2.8" fill="#FFD166" />
      {/* Bucket */}
      <path d="M7.5 12.2h17l-2 15.2a1.8 1.8 0 0 1-1.8 1.6h-9.4a1.8 1.8 0 0 1-1.8-1.6l-2-15.2Z" fill="#FFFDF9" />
      <path d="M11 12.2h3.5l-.6 16.8h-2.3l-.6-16.8ZM17.5 12.2H21l-.6 16.8h-2.3l-.6-16.8Z" fill={`url(#${uid}-r)`} />
      {/* Rim */}
      <rect x="6.5" y="11.2" width="19" height="2.8" rx="1.4" fill="#FFB43B" />
    </svg>
  );
}

export function IconTag({ size = 22, ...props }: CinezoIconProps) {
  const uid = useId();
  return (
    <svg {...brandBase(size)} {...props}>
      <defs>
        <linearGradient id={`${uid}-r`} x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF5E6A" />
          <stop offset="100%" stopColor="#E03140" />
        </linearGradient>
        <linearGradient id={`${uid}-g`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFD166" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>
      <path
        d="M5 14.5V7.5A2.5 2.5 0 0 1 7.5 5h7l12.3 12.3a2.4 2.4 0 0 1 0 3.4l-6.1 6.1a2.4 2.4 0 0 1-3.4 0L5 14.5Z"
        fill={`url(#${uid}-r)`}
      />
      <circle cx="10.5" cy="10.5" r="2.3" fill="#FFFDF9" />
      <circle cx="17.8" cy="17.8" r="2.6" fill={`url(#${uid}-g)`} />
    </svg>
  );
}

export function IconMegaphone({ size = 22, ...props }: CinezoIconProps) {
  const uid = useId();
  return (
    <svg {...brandBase(size)} {...props}>
      <defs>
        <linearGradient id={`${uid}-b`} x1="5" y1="7" x2="24" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="60%" stopColor="#03599D" />
          <stop offset="100%" stopColor="#0A3966" />
        </linearGradient>
        <linearGradient id={`${uid}-r`} x1="12" y1="6" x2="25" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF5E6A" />
          <stop offset="100%" stopColor="#E03140" />
        </linearGradient>
      </defs>
      {/* Handle */}
      <path d="M9.5 18.5l2.2 7.5a1.6 1.6 0 0 0 1.5 1.1h1.6a1.4 1.4 0 0 0 1.3-1.8l-1.8-6.8H9.5Z" fill="#0A3966" />
      {/* Body */}
      <path d="M23.5 6.2v16.6l-11-4.8H7A2.8 2.8 0 0 1 4.2 15.2v-1.4A2.8 2.8 0 0 1 7 11h5.5l11-4.8Z" fill={`url(#${uid}-r)`} />
      <rect x="4.2" y="11" width="7.2" height="7" rx="2.4" fill={`url(#${uid}-b)`} />
      {/* Sound rays */}
      <path d="M26.5 11.5l2-1.2M26.8 14.5h2.4M26.5 17.5l2 1.2" stroke="#FFD166" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export function IconRevenue({ size = 22, ...props }: CinezoIconProps) {
  const uid = useId();
  return (
    <svg {...brandBase(size)} {...props}>
      <defs>
        <linearGradient id={`${uid}-b`} x1="3" y1="8" x2="25" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0A66C2" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
        <linearGradient id={`${uid}-e`} x1="18" y1="14" x2="29" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
        <linearGradient id={`${uid}-g`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>
      {/* Coral accent card behind */}
      <g transform="rotate(-7 15 11)">
        <rect x="7" y="5.5" width="18" height="11" rx="2.4" fill="#FF5E6A" />
      </g>
      {/* Main royal blue card */}
      <rect x="3.5" y="9.5" width="22" height="15" rx="3" fill={`url(#${uid}-b)`} />
      {/* Gold EMV chip */}
      <rect x="6.5" y="13.5" width="5" height="3.8" rx="1" fill={`url(#${uid}-g)`} />
      <rect x="6.5" y="19.5" width="8.5" height="1.8" rx="0.9" fill="#FFFFFF" fillOpacity="0.7" />
      {/* Verified emerald badge */}
      <circle cx="24" cy="22.5" r="5.5" fill={`url(#${uid}-e)`} stroke="#FFFFFF" strokeWidth="1.4" />
      <path d="M21.8 22.6l1.5 1.5 3-3.1" stroke="#FFFFFF" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconReceipt({ size = 22, ...props }: CinezoIconProps) {
  const uid = useId();
  return (
    <svg {...brandBase(size)} {...props}>
      <defs>
        <linearGradient id={`${uid}-w`} x1="6" y1="4" x2="26" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#E2E8F0" />
        </linearGradient>
        <linearGradient id={`${uid}-e`} x1="18" y1="17" x2="29" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
      </defs>
      <path
        d="M6.5 4.5h17v22l-2.8-2-2.8 2-2.9-2-2.9 2-2.8-2-2.8 2v-22Z"
        fill={`url(#${uid}-w)`}
      />
      <rect x="6.5" y="4.5" width="17" height="4.2" rx="1" fill="#03599D" />
      <rect x="9.5" y="11.5" width="11" height="2" rx="1" fill="#0F172A" fillOpacity="0.7" />
      <rect x="9.5" y="15.5" width="8.5" height="2" rx="1" fill="#FF5E6A" />
      <rect x="9.5" y="19.5" width="6.5" height="1.8" rx="0.9" fill="#94A3B8" />
      <circle cx="23.5" cy="22.5" r="4.8" fill={`url(#${uid}-e)`} stroke="#FFFFFF" strokeWidth="1.2" />
      <path d="M21.6 22.6l1.3 1.3 2.6-2.6" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconTrendingUp({ size = 22, ...props }: CinezoIconProps) {
  const uid = useId();
  return (
    <svg {...brandBase(size)} {...props}>
      <defs>
        <linearGradient id={`${uid}-b`} x1="4" y1="5" x2="28" y2="27" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="60%" stopColor="#03599D" />
          <stop offset="100%" stopColor="#0A3966" />
        </linearGradient>
      </defs>
      <rect x="4" y="5" width="24" height="22" rx="4" fill={`url(#${uid}-b)`} />
      <path d="M8.5 21.5l5.5-5.8 3.8 3.4 6-6.8" stroke="#FFFDF9" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M19.5 12.3h4.3v4.3" stroke="#FFD166" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="14" cy="15.7" r="2" fill="#FF5E6A" />
    </svg>
  );
}

export function IconFlame({ size = 20, ...props }: CinezoIconProps) {
  const uid = useId();
  return (
    <svg {...brandBase(size)} {...props}>
      <defs>
        <linearGradient id={`${uid}-f`} x1="16" y1="4" x2="16" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFD166" />
          <stop offset="50%" stopColor="#FF5E6A" />
          <stop offset="100%" stopColor="#E03140" />
        </linearGradient>
      </defs>
      <path
        d="M16.5 3.8c.7 4.2-3.4 6.2-3.4 9.6 0 1.8 1.3 3.1 2.9 3.1 1.8 0 3.1-1.4 3.4-3.6 3.2 2.1 5.4 5.3 5.4 8.8a8.8 8.8 0 0 1-17.6 0c0-5.7 4.1-10.1 9.3-17.9Z"
        fill={`url(#${uid}-f)`}
      />
    </svg>
  );
}

export function IconAward({ size = 20, ...props }: CinezoIconProps) {
  const uid = useId();
  return (
    <svg {...brandBase(size)} {...props}>
      <defs>
        <linearGradient id={`${uid}-g`} x1="9" y1="4" x2="23" y2="18" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFD166" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>
      <path d="M11.5 17.5L9.5 28l6.5-3.2 6.5 3.2-2-10.5h-9Z" fill="#FF5E6A" />
      <circle cx="16" cy="12" r="7.5" fill={`url(#${uid}-g)`} />
      <circle cx="16" cy="12" r="3.4" fill="#FFFDF9" />
    </svg>
  );
}

export function IconWarning({ size = 22, ...props }: CinezoIconProps) {
  const uid = useId();
  return (
    <svg {...brandBase(size)} {...props}>
      <defs>
        <linearGradient id={`${uid}-g`} x1="6" y1="5" x2="26" y2="27" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFD166" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>
      <path
        d="M14.2 5.4L4.2 23.4A2.1 2.1 0 0 0 6 26.5h20a2.1 2.1 0 0 0 1.8-3.1L17.8 5.4a2.1 2.1 0 0 0-3.6 0Z"
        fill={`url(#${uid}-g)`}
      />
      <rect x="14.7" y="12" width="2.6" height="7" rx="1.3" fill="#0F172A" />
      <circle cx="16" cy="22.2" r="1.5" fill="#0F172A" />
    </svg>
  );
}

export function IconError({ size = 22, ...props }: CinezoIconProps) {
  const uid = useId();
  return (
    <svg {...brandBase(size)} {...props}>
      <defs>
        <linearGradient id={`${uid}-r`} x1="5" y1="5" x2="27" y2="27" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF5E6A" />
          <stop offset="100%" stopColor="#E03140" />
        </linearGradient>
      </defs>
      <circle cx="16" cy="16" r="12" fill={`url(#${uid}-r)`} />
      <rect x="14.7" y="9.5" width="2.6" height="8" rx="1.3" fill="#FFFFFF" />
      <circle cx="16" cy="21" r="1.5" fill="#FFFFFF" />
    </svg>
  );
}

export function IconInfo({ size = 22, ...props }: CinezoIconProps) {
  const uid = useId();
  return (
    <svg {...brandBase(size)} {...props}>
      <defs>
        <linearGradient id={`${uid}-b`} x1="5" y1="5" x2="27" y2="27" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#03599D" />
        </linearGradient>
      </defs>
      <circle cx="16" cy="16" r="12" fill={`url(#${uid}-b)`} />
      <circle cx="16" cy="10.8" r="1.5" fill="#FFFFFF" />
      <rect x="14.7" y="14.2" width="2.6" height="8" rx="1.3" fill="#FFFFFF" />
    </svg>
  );
}

export function IconInbox({ size = 24, ...props }: CinezoIconProps) {
  const uid = useId();
  return (
    <svg {...brandBase(size)} {...props}>
      <defs>
        <linearGradient id={`${uid}-b`} x1="4" y1="6" x2="28" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="60%" stopColor="#03599D" />
          <stop offset="100%" stopColor="#0A3966" />
        </linearGradient>
      </defs>
      <path d="M5 17.5L8 7a2.5 2.5 0 0 1 2.4-1.8h11.2A2.5 2.5 0 0 1 24 7l3 10.5v7a2.5 2.5 0 0 1-2.5 2.5h-17A2.5 2.5 0 0 1 5 24.5v-7Z" fill={`url(#${uid}-b)`} />
      <path d="M5 17.5h6.5l2 3h5l2-3H27v7a2.5 2.5 0 0 1-2.5 2.5h-17A2.5 2.5 0 0 1 5 24.5v-7Z" fill="#0F172A" fillOpacity="0.35" />
      <rect x="10.5" y="10" width="11" height="2.2" rx="1.1" fill="#FFFDF9" />
    </svg>
  );
}

export function IconPriceTag({ size = 20, ...props }: CinezoIconProps) {
  const uid = useId();
  return (
    <svg {...brandBase(size)} {...props}>
      <defs>
        <linearGradient id={`${uid}-b`} x1="4" y1="7" x2="28" y2="25" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="60%" stopColor="#03599D" />
          <stop offset="100%" stopColor="#0A3966" />
        </linearGradient>
        <linearGradient id={`${uid}-g`} x1="11" y1="11" x2="21" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFD166" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>
      <rect x="3.5" y="7" width="25" height="18" rx="3.8" fill={`url(#${uid}-b)`} />
      <circle cx="16" cy="16" r="5" fill={`url(#${uid}-g)`} />
      <circle cx="8" cy="16" r="1.4" fill="#FFFDF9" fillOpacity="0.8" />
      <circle cx="24" cy="16" r="1.4" fill="#FFFDF9" fillOpacity="0.8" />
      <rect x="15.1" y="13.2" width="1.8" height="5.6" rx="0.9" fill="#0F172A" />
    </svg>
  );
}

export function IconStarReview({ size = 20, ...props }: CinezoIconProps) {
  const uid = useId();
  return (
    <svg {...brandBase(size)} {...props}>
      <defs>
        <linearGradient id={`${uid}-b`} x1="4" y1="4" x2="28" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="60%" stopColor="#03599D" />
          <stop offset="100%" stopColor="#0A3966" />
        </linearGradient>
        <linearGradient id={`${uid}-g`} x1="11" y1="8" x2="21" y2="19" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFD166" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>
      <path d="M5 7.5A3.5 3.5 0 0 1 8.5 4h15A3.5 3.5 0 0 1 27 7.5v11a3.5 3.5 0 0 1-3.5 3.5H13l-5.5 5v-5H8.5A3.5 3.5 0 0 1 5 18.5v-11Z" fill={`url(#${uid}-b)`} />
      <path d="M16 8l1.6 3.3 3.6.5-2.6 2.5.6 3.6L16 16.2l-3.2 1.7.6-3.6-2.6-2.5 3.6-.5L16 8Z" fill={`url(#${uid}-g)`} />
    </svg>
  );
}

export function IconUserBadge({ size = 20, ...props }: CinezoIconProps) {
  const uid = useId();
  return (
    <svg {...brandBase(size)} {...props}>
      <defs>
        <linearGradient id={`${uid}-b`} x1="4" y1="6" x2="28" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="60%" stopColor="#03599D" />
          <stop offset="100%" stopColor="#0A3966" />
        </linearGradient>
      </defs>
      <rect x="4" y="6.5" width="24" height="19" rx="3.5" fill={`url(#${uid}-b)`} />
      <rect x="6.5" y="9" width="19" height="14" rx="2" fill="#FFFDF9" />
      <circle cx="12" cy="14" r="2.5" fill="#FF5E6A" />
      <path d="M8.5 21a3.5 3.5 0 0 1 7 0H8.5Z" fill="#03599D" />
      <rect x="17.5" y="12.5" width="6" height="2" rx="1" fill="#0F172A" fillOpacity="0.7" />
      <rect x="17.5" y="16.5" width="4.8" height="2" rx="1" fill="#FFD166" />
    </svg>
  );
}

export function IconShiftAssign({ size = 20, ...props }: CinezoIconProps) {
  const uid = useId();
  return (
    <svg {...brandBase(size)} {...props}>
      <defs>
        <linearGradient id={`${uid}-r`} x1="4" y1="5" x2="26" y2="12" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF5E6A" />
          <stop offset="100%" stopColor="#E03140" />
        </linearGradient>
        <linearGradient id={`${uid}-e`} x1="17" y1="16" x2="29" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
      </defs>
      <rect x="4" y="6.5" width="22" height="19.5" rx="3.8" fill="#FFFDF9" />
      <path d="M4 10.3a3.8 3.8 0 0 1 3.8-3.8h14.4a3.8 3.8 0 0 1 3.8 3.8v2.2H4v-2.2Z" fill={`url(#${uid}-r)`} />
      <rect x="9" y="3.8" width="2.8" height="5" rx="1.4" fill="#03599D" />
      <rect x="18.2" y="3.8" width="2.8" height="5" rx="1.4" fill="#03599D" />
      <rect x="7.5" y="15.5" width="9" height="2.2" rx="1.1" fill="#03599D" />
      <rect x="7.5" y="19.8" width="6.5" height="2" rx="1" fill="#94A3B8" />
      <circle cx="23" cy="22" r="5.5" fill={`url(#${uid}-e)`} stroke="#FFFFFF" strokeWidth="1.4" />
      <path d="M20.8 22.1l1.5 1.5 3-3" stroke="#FFFFFF" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconSwapShift({ size = 20, ...props }: CinezoIconProps) {
  const uid = useId();
  return (
    <svg {...brandBase(size)} {...props}>
      <defs>
        <linearGradient id={`${uid}-b`} x1="4" y1="5" x2="28" y2="27" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="60%" stopColor="#03599D" />
          <stop offset="100%" stopColor="#0A3966" />
        </linearGradient>
      </defs>
      <rect x="4" y="5" width="24" height="22" rx="4.5" fill={`url(#${uid}-b)`} />
      <path d="M9.5 12.2h13m0 0l-3.6-3.4m3.6 3.4-3.6 3.4" stroke="#FFD166" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M22.5 19.8h-13m0 0 3.6-3.4m-3.6 3.4 3.6 3.4" stroke="#FFFDF9" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconBarChart({ size = 20, ...props }: CinezoIconProps) {
  const uid = useId();
  return (
    <svg {...brandBase(size)} {...props}>
      <defs>
        <linearGradient id={`${uid}-b`} x1="5" y1="15" x2="11" y2="27" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#03599D" />
        </linearGradient>
        <linearGradient id={`${uid}-r`} x1="13" y1="9" x2="19" y2="27" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF5E6A" />
          <stop offset="100%" stopColor="#E03140" />
        </linearGradient>
        <linearGradient id={`${uid}-g`} x1="21" y1="5" x2="27" y2="27" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFD166" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>
      <rect x="5" y="15.5" width="5.8" height="11.5" rx="2" fill={`url(#${uid}-b)`} />
      <rect x="13.1" y="9.5" width="5.8" height="17.5" rx="2" fill={`url(#${uid}-r)`} />
      <rect x="21.2" y="5" width="5.8" height="22" rx="2" fill={`url(#${uid}-g)`} />
    </svg>
  );
}

export function IconLayers({ size = 22, ...props }: CinezoIconProps) {
  const uid = useId();
  return (
    <svg {...brandBase(size)} {...props}>
      <defs>
        <linearGradient id={`${uid}-b`} x1="4" y1="4" x2="28" y2="16" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#03599D" />
        </linearGradient>
        <linearGradient id={`${uid}-r`} x1="4" y1="12" x2="28" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF5E6A" />
          <stop offset="100%" stopColor="#E03140" />
        </linearGradient>
      </defs>
      <path d="M16 18.8L5.2 13.5l10.8 13.3 10.8-13.3L16 18.8Z" fill="#FFD166" />
      <path d="M4.5 16.5L16 22.2l11.5-5.7-11.5-5.2L4.5 16.5Z" fill={`url(#${uid}-r)`} />
      <path d="M4.5 11.2L16 17l11.5-5.8L16 5.5 4.5 11.2Z" fill={`url(#${uid}-b)`} />
    </svg>
  );
}

export function IconCheckCircle({ size = 20, ...props }: CinezoIconProps) {
  const uid = useId();
  return (
    <svg {...brandBase(size)} {...props}>
      <defs>
        <linearGradient id={`${uid}-e`} x1="5" y1="5" x2="27" y2="27" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
      </defs>
      <circle cx="16" cy="16" r="11.5" fill={`url(#${uid}-e)`} />
      <path d="M11 16.2l3.3 3.3 6.7-6.8" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

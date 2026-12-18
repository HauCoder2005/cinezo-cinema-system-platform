import React from "react";

export interface CinezoIconProps extends React.SVGProps<SVGSVGElement> {
  size?: number | string;
}

const solidBase = (size: number | string = 20): React.SVGProps<SVGSVGElement> => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "currentColor",
  "aria-hidden": true,
});

const strokeBase = (size: number | string = 18): React.SVGProps<SVGSVGElement> => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2.2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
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
    <svg {...solidBase(size)} fill="#F59E0B" {...props}>
      <circle cx="12" cy="12" r="4.8" />
      <path
        d="M12 2.2a1 1 0 0 1 1 1v1.7a1 1 0 1 1-2 0V3.2a1 1 0 0 1 1-1Zm0 15.9a1 1 0 0 1 1 1v1.7a1 1 0 1 1-2 0v-1.7a1 1 0 0 1 1-1ZM4.9 4.9a1 1 0 0 1 1.4 0l1.2 1.2a1 1 0 0 1-1.4 1.4L4.9 6.3a1 1 0 0 1 0-1.4Zm11.6 11.6a1 1 0 0 1 1.4 0l1.2 1.2a1 1 0 0 1-1.4 1.4l-1.2-1.2a1 1 0 0 1 0-1.4ZM2.2 12a1 1 0 0 1 1-1h1.7a1 1 0 1 1 0 2H3.2a1 1 0 0 1-1-1Zm15.9 0a1 1 0 0 1 1-1h1.7a1 1 0 1 1 0 2h-1.7a1 1 0 0 1-1-1ZM6.3 19.1a1 1 0 0 1-1.4-1.4l1.2-1.2a1 1 0 0 1 1.4 1.4l-1.2 1.2ZM17.9 7.5a1 1 0 0 1-1.4-1.4l1.2-1.2a1 1 0 0 1 1.4 1.4l-1.2 1.2Z"
      />
    </svg>
  );
}

export function IconMoon({ size = 20, ...props }: CinezoIconProps) {
  return (
    <svg {...solidBase(size)} fill="#0284C7" {...props}>
      <path d="M20.6 14.2a.85.85 0 0 0-1-.2 7.5 7.5 0 0 1-9.6-9.6.85.85 0 0 0-1.1-1.1 9.2 9.2 0 1 0 11.9 11.9.85.85 0 0 0-.2-1Z" />
      <path d="M17.2 3.8l.6 1.6 1.6.6-1.6.6-.6 1.6-.6-1.6-1.6-.6 1.6-.6.6-1.6Z" fill="#F59E0B" />
    </svg>
  );
}

/* ============================================================================
 * UI CHROME & NAVIGATION (BOLD 2.2px GEOMETRIC)
 * ========================================================================== */

export function IconMenu({ size = 20, ...props }: CinezoIconProps) {
  return (
    <svg {...strokeBase(size)} {...props}>
      <path d="M4 6.5h16" />
      <path d="M4 12h12" />
      <path d="M4 17.5h16" />
    </svg>
  );
}

export function IconClose({ size = 18, ...props }: CinezoIconProps) {
  return (
    <svg {...strokeBase(size)} {...props}>
      <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />
    </svg>
  );
}

export function IconSearch({ size = 18, ...props }: CinezoIconProps) {
  return (
    <svg {...strokeBase(size)} {...props}>
      <circle cx="10.75" cy="10.75" r="6.5" />
      <path d="M15.8 15.8L20 20" />
    </svg>
  );
}

export function IconChevronRight({ size = 16, ...props }: CinezoIconProps) {
  return (
    <svg {...strokeBase(size)} {...props}>
      <path d="M9.5 6.5L15 12l-5.5 5.5" />
    </svg>
  );
}

export function IconChevronLeft({ size = 16, ...props }: CinezoIconProps) {
  return (
    <svg {...strokeBase(size)} {...props}>
      <path d="M14.5 6.5L9 12l5.5 5.5" />
    </svg>
  );
}

export function IconChevronDown({ size = 16, ...props }: CinezoIconProps) {
  return (
    <svg {...strokeBase(size)} {...props}>
      <path d="M6.5 9.5L12 15l5.5-5.5" />
    </svg>
  );
}

export function IconChevronUp({ size = 16, ...props }: CinezoIconProps) {
  return (
    <svg {...strokeBase(size)} {...props}>
      <path d="M6.5 14.5L12 9l5.5 5.5" />
    </svg>
  );
}

export function IconArrowLeft({ size = 18, ...props }: CinezoIconProps) {
  return (
    <svg {...strokeBase(size)} {...props}>
      <path d="M19 12H5.5" />
      <path d="M11 6.5L5.5 12 11 17.5" />
    </svg>
  );
}

export function IconArrowUpRight({ size = 16, ...props }: CinezoIconProps) {
  return (
    <svg {...strokeBase(size)} {...props}>
      <path d="M7 17L17 7" />
      <path d="M9.5 7H17v7.5" />
    </svg>
  );
}

export function IconReset({ size = 18, ...props }: CinezoIconProps) {
  return (
    <svg {...strokeBase(size)} {...props}>
      <path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3L4.5 8.8" />
      <path d="M4.5 4.2v4.6h4.6" />
    </svg>
  );
}

export function IconLoader({ size = 18, className = "", ...props }: CinezoIconProps) {
  return (
    <svg {...strokeBase(size)} strokeWidth={2.4} className={`animate-spin ${className}`} {...props}>
      <circle cx="12" cy="12" r="8.5" strokeOpacity="0.25" />
      <path d="M20.5 12A8.5 8.5 0 0 0 12 3.5" />
    </svg>
  );
}

export function IconLogout({ size = 18, ...props }: CinezoIconProps) {
  return (
    <svg {...strokeBase(size)} {...props}>
      <path d="M10 20H5.8A2.3 2.3 0 0 1 3.5 17.7V6.3A2.3 2.3 0 0 1 5.8 4H10" />
      <path d="M15.5 16.5L20.5 12l-5-4.5" />
      <path d="M20 12H9.5" />
    </svg>
  );
}

export function IconEye({ size = 18, ...props }: CinezoIconProps) {
  return (
    <svg {...solidBase(size)} {...props}>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 5C6.4 5 2.4 9.7 1.6 11.4a1.4 1.4 0 0 0 0 1.2C2.4 14.3 6.4 19 12 19s9.6-4.7 10.4-6.4a1.4 1.4 0 0 0 0-1.2C21.6 9.7 17.6 5 12 5Zm0 10.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z"
      />
      <circle cx="12" cy="12" r="1.8" />
    </svg>
  );
}

export function IconEyeOff({ size = 18, ...props }: CinezoIconProps) {
  return (
    <svg {...strokeBase(size)} {...props}>
      <path d="M3 12s3.5-6 9-6c1.5 0 2.9.4 4.1 1.1M21 12s-3.5 6-9 6c-1.5 0-2.9-.4-4.1-1.1" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
      <path d="M3.5 3.5l17 17" />
    </svg>
  );
}

export function IconSidebarToggle({ size = 19, ...props }: CinezoIconProps) {
  return (
    <svg {...solidBase(size)} {...props}>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M5 4a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h14a3 3 0 0 0 3-3V7a3 3 0 0 0-3-3H5Zm4.5 2H19a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9.5V6Z"
      />
    </svg>
  );
}

export function IconFilter({ size = 18, ...props }: CinezoIconProps) {
  return (
    <svg {...solidBase(size)} {...props}>
      <path d="M4.2 4.5h15.6a1 1 0 0 1 .76 1.65L14.5 13.2v5.4a1 1 0 0 1-.55.9l-3 1.5a1 1 0 0 1-1.45-.9v-6.9L3.44 6.15A1 1 0 0 1 4.2 4.5Z" />
    </svg>
  );
}

/* ============================================================================
 * CINEMA & BOOKING (24x24 BOLD SOLID FILLED GLYPHS — OPAQUE & RAZOR-SHARP)
 * ========================================================================== */

export function IconTicket({ size = 20, ...props }: CinezoIconProps) {
  return (
    <svg {...solidBase(size)} {...props}>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M4.5 5.5A2.5 2.5 0 0 0 2 8v1.6a.6.6 0 0 0 .54.6 1.85 1.85 0 0 1 0 3.6.6.6 0 0 0-.54.6V16a2.5 2.5 0 0 0 2.5 2.5h15A2.5 2.5 0 0 0 22 16v-1.6a.6.6 0 0 0-.54-.6 1.85 1.85 0 0 1 0-3.6.6.6 0 0 0 .54-.6V8a2.5 2.5 0 0 0-2.5-2.5h-15ZM15.5 8a.9.9 0 0 0-.9.9v.9a.9.9 0 1 0 1.8 0v-.9a.9.9 0 0 0-.9-.9Zm0 3.1a.9.9 0 0 0-.9.9v.9a.9.9 0 1 0 1.8 0V12a.9.9 0 0 0-.9-.9Zm0 3.1a.9.9 0 0 0-.9.9v.9a.9.9 0 1 0 1.8 0v-.9a.9.9 0 0 0-.9-.9ZM7.2 9.4a.85.85 0 0 0 0 1.7h4.2a.85.85 0 1 0 0-1.7H7.2Zm0 3.5a.85.85 0 0 0 0 1.7h2.8a.85.85 0 1 0 0-1.7H7.2Z"
      />
    </svg>
  );
}

export function IconFilm({ size = 20, ...props }: CinezoIconProps) {
  return (
    <svg {...solidBase(size)} {...props}>
      <path d="M5.5 4A2.5 2.5 0 0 0 3 6.5V8h2.6l1.7-4H5.5Zm3.8 0L7.6 8h3.6l1.7-4H9.3Zm5.6 0-1.7 4h3.6l1.7-4h-3.6Zm5.5.4L18.8 8H21V6.5c0-.9-.48-1.68-1.2-2.1Z" />
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M3 9.7h18v7.8A2.5 2.5 0 0 1 18.5 20h-13A2.5 2.5 0 0 1 3 17.5V9.7Zm7.1 2.4a.75.75 0 0 0-1.1.66v4.18a.75.75 0 0 0 1.1.66l3.9-2.09a.75.75 0 0 0 0-1.32l-3.9-2.09Z"
      />
    </svg>
  );
}

export function IconClock({ size = 18, ...props }: CinezoIconProps) {
  return (
    <svg {...solidBase(size)} {...props}>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19Zm.9 4.5a.9.9 0 1 0-1.8 0v5.1c0 .32.17.62.45.78l3.2 1.9a.9.9 0 1 0 .92-1.55l-2.77-1.64V7Z"
      />
    </svg>
  );
}

export function IconAlarm({ size = 18, ...props }: CinezoIconProps) {
  return (
    <svg {...solidBase(size)} {...props}>
      <path d="M5.6 3.5a1 1 0 0 1 0 1.4L3.8 6.7a1 1 0 0 1-1.4-1.4l1.8-1.8a1 1 0 0 1 1.4 0Zm12.8 0a1 1 0 0 1 1.4 0l1.8 1.8a1 1 0 0 1-1.4 1.4l-1.8-1.8a1 1 0 0 1 0-1.4Z" />
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 5a8.25 8.25 0 1 0 0 16.5A8.25 8.25 0 0 0 12 5Zm.9 4a.9.9 0 1 0-1.8 0v4.3c0 .32.17.62.45.78l2.6 1.55a.9.9 0 1 0 .92-1.55l-2.17-1.3V9Z"
      />
    </svg>
  );
}

export function IconCalendar({ size = 20, ...props }: CinezoIconProps) {
  return (
    <svg {...solidBase(size)} {...props}>
      <path d="M7.5 2.5a1 1 0 0 1 1 1V5h7V3.5a1 1 0 1 1 2 0V5h1A2.5 2.5 0 0 1 21 7.5V9H3V7.5A2.5 2.5 0 0 1 5.5 5h1V3.5a1 1 0 0 1 1-1Z" />
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M3 10.6h18v7.9A2.5 2.5 0 0 1 18.5 21h-13A2.5 2.5 0 0 1 3 18.5v-7.9Zm4.5 2.4a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2Zm4.5 0a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2Zm4.5 0a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2ZM7.5 16.5a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2Zm4.5 0a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2Z"
      />
    </svg>
  );
}

export function IconMapPin({ size = 20, ...props }: CinezoIconProps) {
  return (
    <svg {...solidBase(size)} {...props}>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 2.4a7.4 7.4 0 0 0-7.4 7.4c0 5.3 6.2 10.7 6.86 11.27a.85.85 0 0 0 1.08 0C13.2 20.5 19.4 15.1 19.4 9.8A7.4 7.4 0 0 0 12 2.4Zm0 10.1a2.7 2.7 0 1 0 0-5.4 2.7 2.7 0 0 0 0 5.4Z"
      />
    </svg>
  );
}

export function IconPlay({ size = 20, ...props }: CinezoIconProps) {
  return (
    <svg {...solidBase(size)} {...props}>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19ZM10.4 8.3a.85.85 0 0 0-1.28.74v5.92a.85.85 0 0 0 1.28.74l5.2-2.96a.85.85 0 0 0 0-1.48l-5.2-2.96Z"
      />
    </svg>
  );
}

export function IconShowtimeLive({ size = 18, ...props }: CinezoIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      {...props}
    >
      {/* Outer cinema live signal arcs */}
      <path
        d="M5.6 6.4a8.8 8.8 0 0 0 0 11.2M18.4 6.4a8.8 8.8 0 0 1 0 11.2"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeOpacity="0.45"
      />
      {/* Inner broadcast waves */}
      <path
        d="M8.3 8.8a5.1 5.1 0 0 0 0 6.4M15.7 8.8a5.1 5.1 0 0 1 0 6.4"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeOpacity="0.82"
      />
      {/* Luminous solid screening core */}
      <circle cx="12" cy="12" r="2.7" fill="currentColor" />
    </svg>
  );
}

export function IconStar({
  size = 18,
  filled = true,
  ...props
}: CinezoIconProps & { filled?: boolean }) {
  if (!filled) {
    return (
      <svg {...strokeBase(size)} strokeWidth={1.9} {...props}>
        <path d="M12 3.3l2.65 5.4 5.95.86-4.3 4.2 1.02 5.92L12 16.88l-5.32 2.8 1.02-5.92-4.3-4.2 5.95-.86L12 3.3Z" />
      </svg>
    );
  }
  return (
    <svg {...solidBase(size)} {...props}>
      <path d="M11.25 3.1a.85.85 0 0 1 1.5 0l2.45 5.02 5.52.8a.85.85 0 0 1 .47 1.45l-4 3.9.95 5.5a.85.85 0 0 1-1.24.9L12 18.08l-4.9 2.59a.85.85 0 0 1-1.24-.9l.95-5.5-4-3.9a.85.85 0 0 1 .47-1.45l5.52-.8 2.45-5.02Z" />
    </svg>
  );
}

export function IconNews({ size = 20, ...props }: CinezoIconProps) {
  return (
    <svg {...solidBase(size)} {...props}>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M5.5 3.5A2.5 2.5 0 0 0 3 6v12a2.5 2.5 0 0 0 2.5 2.5h13A2.5 2.5 0 0 0 21 18V6a2.5 2.5 0 0 0-2.5-2.5h-13ZM6.8 7.5a1 1 0 0 1 1-1h3.8a1 1 0 0 1 1 1v3.8a1 1 0 0 1-1 1H7.8a1 1 0 0 1-1-1V7.5Zm7.6-.2a.85.85 0 0 0 0 1.7h2.8a.85.85 0 1 0 0-1.7h-2.8Zm0 3.1a.85.85 0 0 0 0 1.7h2.8a.85.85 0 1 0 0-1.7h-2.8Zm-7.6 3.7a.85.85 0 0 0 0 1.7h10.4a.85.85 0 1 0 0-1.7H6.8Zm0 3a.85.85 0 0 0 0 1.7h7.2a.85.85 0 1 0 0-1.7H6.8Z"
      />
    </svg>
  );
}

export function IconQrCode({ size = 20, ...props }: CinezoIconProps) {
  return (
    <svg {...solidBase(size)} {...props}>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M4.8 3.5A1.3 1.3 0 0 0 3.5 4.8v4.9a1.3 1.3 0 0 0 1.3 1.3h4.9a1.3 1.3 0 0 0 1.3-1.3V4.8a1.3 1.3 0 0 0-1.3-1.3H4.8Zm.9 2.2h3.1v3.1H5.7V5.7Zm8.6-2.2A1.3 1.3 0 0 0 13 4.8v4.9a1.3 1.3 0 0 0 1.3 1.3h4.9a1.3 1.3 0 0 0 1.3-1.3V4.8a1.3 1.3 0 0 0-1.3-1.3h-4.9Zm.9 2.2h3.1v3.1h-3.1V5.7ZM4.8 13A1.3 1.3 0 0 0 3.5 14.3v4.9a1.3 1.3 0 0 0 1.3 1.3h4.9a1.3 1.3 0 0 0 1.3-1.3v-4.9A1.3 1.3 0 0 0 9.7 13H4.8Zm.9 2.2h3.1v3.1H5.7v-3.1ZM13 14.2a1.2 1.2 0 0 1 1.2-1.2h1.6a1.2 1.2 0 0 1 1.2 1.2v1.6a1.2 1.2 0 0 1-1.2 1.2h-1.6a1.2 1.2 0 0 1-1.2-1.2v-1.6Zm5.3-1.2a1 1 0 0 1 1 1v1.5a1 1 0 1 1-2 0V14a1 1 0 0 1 1-1Zm-5.3 5.5a1 1 0 0 1 1-1h2a1 1 0 1 1 0 2h-2a1 1 0 0 1-1-1Zm4.5-.2a1.2 1.2 0 0 1 1.2-1.2h.6a1.2 1.2 0 0 1 1.2 1.2v1a1.2 1.2 0 0 1-1.2 1.2h-.6a1.2 1.2 0 0 1-1.2-1.2v-1Z"
      />
    </svg>
  );
}

export function IconStorefront({ size = 20, ...props }: CinezoIconProps) {
  return (
    <svg {...solidBase(size)} {...props}>
      <path d="M5.6 3.5h12.8a1.6 1.6 0 0 1 1.5 1.04l1.5 4.1A2.7 2.7 0 0 1 16.5 10a2.7 2.7 0 0 1-4.5 0 2.7 2.7 0 0 1-4.5 0 2.7 2.7 0 0 1-4.9-1.36l1.5-4.1A1.6 1.6 0 0 1 5.6 3.5Z" />
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M4.2 12.2v6.6a1.7 1.7 0 0 0 1.7 1.7h12.2a1.7 1.7 0 0 0 1.7-1.7v-6.6a4.1 4.1 0 0 1-3.3.3 4.2 4.2 0 0 1-4.5 0 4.2 4.2 0 0 1-4.5 0 4.1 4.1 0 0 1-3.3-.3ZM10.4 15a1 1 0 0 0-1 1v4.5h5.2V16a1 1 0 0 0-1-1h-3.2Z"
      />
    </svg>
  );
}

export function IconBell({ size = 20, ...props }: CinezoIconProps) {
  return (
    <svg {...solidBase(size)} {...props}>
      <path d="M12 3a6.2 6.2 0 0 0-6.2 6.2v3.5c0 .9-.35 1.76-.98 2.4l-.85.85A1 1 0 0 0 4.68 17.7h14.64a1 1 0 0 0 .7-1.75l-.84-.85a3.4 3.4 0 0 1-.98-2.4V9.2A6.2 6.2 0 0 0 12 3Zm-2.6 16.3a2.7 2.7 0 0 0 5.2 0H9.4Z" />
    </svg>
  );
}

export function IconSeat({ size = 20, ...props }: CinezoIconProps) {
  return (
    <svg {...solidBase(size)} {...props}>
      <path d="M6 10.6V6.8A3 3 0 0 1 9 3.8h6a3 3 0 0 1 3 3v3.8a3 3 0 0 0-2.5 2.95v.45h-7v-.45A3 3 0 0 0 6 10.6Z" />
      <path d="M4.5 11.4A1.8 1.8 0 0 0 2.7 13.2v3.3a2.2 2.2 0 0 0 2.2 2.2h1.2v1.6a1 1 0 1 0 2 0v-1.6h7.8v1.6a1 1 0 1 0 2 0v-1.6h1.2a2.2 2.2 0 0 0 2.2-2.2v-3.3a1.8 1.8 0 1 0-3.6 0v2.1H6.3v-2.1a1.8 1.8 0 0 0-1.8-1.8Z" />
    </svg>
  );
}

export function IconCategory({ size = 20, ...props }: CinezoIconProps) {
  return (
    <svg {...solidBase(size)} {...props}>
      <rect x="3.5" y="3.5" width="7.2" height="7.2" rx="2" />
      <rect x="13.3" y="3.5" width="7.2" height="7.2" rx="2" />
      <rect x="3.5" y="13.3" width="7.2" height="7.2" rx="2" />
      <circle cx="16.9" cy="16.9" r="3.6" />
    </svg>
  );
}

/* ============================================================================
 * AUTH & PEOPLE (24x24 BOLD SOLID FILLED)
 * ========================================================================== */

export function IconUser({ size = 20, ...props }: CinezoIconProps) {
  return (
    <svg {...solidBase(size)} {...props}>
      <circle cx="12" cy="7.8" r="4.1" />
      <path d="M4.2 19.6c.4-3.7 3.6-6.1 7.8-6.1s7.4 2.4 7.8 6.1a1.1 1.1 0 0 1-1.1 1.2H5.3a1.1 1.1 0 0 1-1.1-1.2Z" />
    </svg>
  );
}

export function IconUsers({ size = 20, ...props }: CinezoIconProps) {
  return (
    <svg {...solidBase(size)} {...props}>
      <circle cx="9.2" cy="8.2" r="3.6" />
      <path d="M2.8 19.4c.35-3.4 3.05-5.6 6.4-5.6s6.05 2.2 6.4 5.6a1 1 0 0 1-1 1.1H3.8a1 1 0 0 1-1-1.1Z" />
      <circle cx="16.4" cy="9" r="2.7" />
      <path d="M16.4 13.4c2.4 0 4.35 1.65 4.75 4.4a.95.95 0 0 1-.95 1.1h-3.1c-.18-2.05-.92-3.78-2.08-5.13.43-.24.9-.37 1.38-.37Z" />
    </svg>
  );
}

export function IconMail({ size = 20, ...props }: CinezoIconProps) {
  return (
    <svg {...solidBase(size)} {...props}>
      <path d="M4.5 5A2.5 2.5 0 0 0 2 7.5v.35l10 6.1 10-6.1V7.5A2.5 2.5 0 0 0 19.5 5h-15Z" />
      <path d="M22 9.8l-9.45 5.76a1.1 1.1 0 0 1-1.1 0L2 9.8v6.7A2.5 2.5 0 0 0 4.5 19h15a2.5 2.5 0 0 0 2.5-2.5V9.8Z" />
    </svg>
  );
}

export function IconLock({ size = 20, ...props }: CinezoIconProps) {
  return (
    <svg {...solidBase(size)} {...props}>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 2.8a4.7 4.7 0 0 0-4.7 4.7v2.3H6.8A2.8 2.8 0 0 0 4 12.6v5.6A2.8 2.8 0 0 0 6.8 21h10.4a2.8 2.8 0 0 0 2.8-2.8v-5.6a2.8 2.8 0 0 0-2.8-2.8h-.5V7.5A4.7 4.7 0 0 0 12 2.8Zm-2.7 7V7.5a2.7 2.7 0 1 1 5.4 0v2.3H9.3Zm3.6 5.9a1.4 1.4 0 1 0-1.8 0v1.5a.9.9 0 1 0 1.8 0v-1.5Z"
      />
    </svg>
  );
}

export function IconKey({ size = 20, ...props }: CinezoIconProps) {
  return (
    <svg {...solidBase(size)} {...props}>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M8.5 7a5 5 0 1 0 4.77 6.5h2.23v1.8a1.1 1.1 0 1 0 2.2 0v-1.8h1.1v1.2a1.1 1.1 0 1 0 2.2 0v-2.7a1.1 1.1 0 0 0-1.1-1.1h-6.63A5 5 0 0 0 8.5 7Zm0 6.8a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6Z"
      />
    </svg>
  );
}

export function IconPhone({ size = 20, ...props }: CinezoIconProps) {
  return (
    <svg {...solidBase(size)} {...props}>
      <path d="M5.5 3.6h3.2a1.4 1.4 0 0 1 1.32.94l1.28 3.6a1.4 1.4 0 0 1-.48 1.56l-1.85 1.4a12.1 12.1 0 0 0 4.93 4.93l1.4-1.85a1.4 1.4 0 0 1 1.56-.48l3.6 1.28a1.4 1.4 0 0 1 .94 1.32v3.2a1.9 1.9 0 0 1-2.06 1.9C10.1 20.6 3.4 13.9 3.6 5.66A1.9 1.9 0 0 1 5.5 3.6Z" />
    </svg>
  );
}

export function IconGift({ size = 20, ...props }: CinezoIconProps) {
  return (
    <svg {...solidBase(size)} {...props}>
      <path d="M12 7.2c-1.1-2.8-4.5-3.6-4.8-1.3-.2 1.4 1.4 1.8 3.1 1.8H12v-.5Zm0 0c1.1-2.8 4.5-3.6 4.8-1.3.2 1.4-1.4 1.8-3.1 1.8H12v-.5Z" />
      <path d="M4.2 7.8A1.4 1.4 0 0 0 2.8 9.2v1.6a1 1 0 0 0 1 1h7.3v-4H4.2Zm8.7 0v4h7.3a1 1 0 0 0 1-1V9.2a1.4 1.4 0 0 0-1.4-1.4h-6.9ZM4.2 13.4v5.2A2.2 2.2 0 0 0 6.4 20.8h4.7v-7.4H4.2Zm8.7 0v7.4h4.7a2.2 2.2 0 0 0 2.2-2.2v-5.2h-6.9Z" />
    </svg>
  );
}

export function IconSparkles({ size = 20, ...props }: CinezoIconProps) {
  return (
    <svg {...solidBase(size)} {...props}>
      <path d="M10.8 2.8a.65.65 0 0 1 1.22 0l1.62 4.78 4.78 1.62a.65.65 0 0 1 0 1.22l-4.78 1.62-1.62 4.78a.65.65 0 0 1-1.22 0l-1.62-4.78-4.78-1.62a.65.65 0 0 1 0-1.22l4.78-1.62L10.8 2.8Zm7.4 11.4a.45.45 0 0 1 .84 0l.72 2.12 2.12.72a.45.45 0 0 1 0 .84l-2.12.72-.72 2.12a.45.45 0 0 1-.84 0l-.72-2.12-2.12-.72a.45.45 0 0 1 0-.84l2.12-.72.72-2.12Z" />
    </svg>
  );
}

export function IconShield({ size = 20, ...props }: CinezoIconProps) {
  return (
    <svg {...solidBase(size)} {...props}>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 2.5a1 1 0 0 0-.38.07L4.7 5.3a1 1 0 0 0-.62.92v5.4c0 4.9 3.2 8.7 7.6 10.05a1 1 0 0 0 .64 0c4.4-1.35 7.6-5.15 7.6-10.05v-5.4a1 1 0 0 0-.62-.92l-6.92-2.73A1 1 0 0 0 12 2.5Zm3.82 7.22a.95.95 0 0 0-1.34-1.34l-3.48 3.48-1.48-1.48a.95.95 0 0 0-1.34 1.34l2.15 2.15a.95.95 0 0 0 1.34 0l4.15-4.15Z"
      />
    </svg>
  );
}

export function IconSmartphone({ size = 20, ...props }: CinezoIconProps) {
  return (
    <svg {...solidBase(size)} {...props}>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M8.5 2.5A2.5 2.5 0 0 0 6 5v14a2.5 2.5 0 0 0 2.5 2.5h7A2.5 2.5 0 0 0 18 19V5a2.5 2.5 0 0 0-2.5-2.5h-7ZM10.3 17a.85.85 0 0 0 0 1.7h3.4a.85.85 0 1 0 0-1.7h-3.4Z"
      />
    </svg>
  );
}

/* ============================================================================
 * ADMIN DASHBOARD & OPERATIONS (24x24 BOLD SOLID FILLED)
 * ========================================================================== */

export function IconDashboard({ size = 20, ...props }: CinezoIconProps) {
  return (
    <svg {...solidBase(size)} {...props}>
      <rect x="3" y="3" width="8" height="10" rx="2.2" />
      <rect x="13" y="3" width="8" height="6" rx="2.2" />
      <rect x="13" y="11" width="8" height="10" rx="2.2" />
      <rect x="3" y="15" width="8" height="6" rx="2.2" />
    </svg>
  );
}

export function IconPos({ size = 20, ...props }: CinezoIconProps) {
  return (
    <svg {...solidBase(size)} {...props}>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M5 3.5A2.5 2.5 0 0 0 2.5 6v8.5A2.5 2.5 0 0 0 5 17h6.1v1.7H8.5a1 1 0 1 0 0 2h7a1 1 0 1 0 0-2h-2.6V17H19a2.5 2.5 0 0 0 2.5-2.5V6A2.5 2.5 0 0 0 19 3.5H5Zm2.2 4.1a.85.85 0 0 0 0 1.7h4.6a.85.85 0 1 0 0-1.7H7.2Zm0 3.4a.85.85 0 0 0 0 1.7h3.2a.85.85 0 1 0 0-1.7H7.2Zm7.6-3.4a1 1 0 0 0-1 1v3.2a1 1 0 0 0 1 1h2a1 1 0 0 0 1-1V8.6a1 1 0 0 0-1-1h-2Z"
      />
    </svg>
  );
}

export function IconBuilding({ size = 20, ...props }: CinezoIconProps) {
  return (
    <svg {...solidBase(size)} {...props}>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M5.5 3.2A2.2 2.2 0 0 0 3.3 5.4V20a1 1 0 0 0 1 1h15.4a1 1 0 0 0 1-1v-8.8a2 2 0 0 0-2-2h-2.2V5.4a2.2 2.2 0 0 0-2.2-2.2H5.5ZM7 7a1 1 0 0 1 1-1h1.3a1 1 0 0 1 1 1v1.3a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V7Zm4.6 0a1 1 0 0 1 1-1h1.3a1 1 0 0 1 1 1v1.3a1 1 0 0 1-1 1h-1.3a1 1 0 0 1-1-1V7ZM7 11.4a1 1 0 0 1 1-1h1.3a1 1 0 0 1 1 1v1.3a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1v-1.3Zm4.6 0a1 1 0 0 1 1-1h1.3a1 1 0 0 1 1 1v1.3a1 1 0 0 1-1 1h-1.3a1 1 0 0 1-1-1v-1.3ZM8.5 16a1 1 0 0 1 1-1h1.8a1 1 0 0 1 1 1v3.2H8.5V16Zm8-3.8h1.5v1.6h-1.5v-1.6Zm0 3.2h1.5V17h-1.5v-1.6Z"
      />
    </svg>
  );
}

export function IconDoor({ size = 20, ...props }: CinezoIconProps) {
  return (
    <svg {...solidBase(size)} {...props}>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M5.2 3.5A2.2 2.2 0 0 0 3 5.7v6.6a2.2 2.2 0 0 0 2.2 2.2h13.6a2.2 2.2 0 0 0 2.2-2.2V5.7a2.2 2.2 0 0 0-2.2-2.2H5.2Zm5.6 3.1a.65.65 0 0 0-.96.57v3.66a.65.65 0 0 0 .96.57l3.4-1.83a.65.65 0 0 0 0-1.14l-3.4-1.83Z"
      />
      <rect x="3.5" y="16.8" width="4.4" height="3.6" rx="1.1" />
      <rect x="9.8" y="16.8" width="4.4" height="3.6" rx="1.1" />
      <rect x="16.1" y="16.8" width="4.4" height="3.6" rx="1.1" />
    </svg>
  );
}

export function IconPopcorn({ size = 20, ...props }: CinezoIconProps) {
  return (
    <svg {...solidBase(size)} {...props}>
      <path d="M6.8 9.2a2.6 2.6 0 0 1 2.2-3.8 3.1 3.1 0 0 1 6 0 2.6 2.6 0 0 1 2.2 3.8H6.8Z" />
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M5.8 10.6h12.4l-1.55 9.1a1.7 1.7 0 0 1-1.68 1.4H9.03a1.7 1.7 0 0 1-1.68-1.4L5.8 10.6Zm4.2 1.8a.8.8 0 0 0-.8.86l.45 5.4a.8.8 0 1 0 1.6-.13l-.45-5.4a.8.8 0 0 0-.8-.73Zm4 0a.8.8 0 0 0-.8.73l-.45 5.4a.8.8 0 1 0 1.6.13l.45-5.4a.8.8 0 0 0-.8-.86Z"
      />
    </svg>
  );
}

export function IconTag({ size = 20, ...props }: CinezoIconProps) {
  return (
    <svg {...solidBase(size)} {...props}>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M5.6 3.5A2.1 2.1 0 0 0 3.5 5.6v5.5c0 .56.22 1.1.62 1.5l7.9 7.9a2.1 2.1 0 0 0 2.97 0l5.5-5.5a2.1 2.1 0 0 0 0-2.97l-7.9-7.9a2.1 2.1 0 0 0-1.5-.63H5.6Zm2.65 6.45a1.7 1.7 0 1 0 0-3.4 1.7 1.7 0 0 0 0 3.4Z"
      />
    </svg>
  );
}

export function IconMegaphone({ size = 20, ...props }: CinezoIconProps) {
  return (
    <svg {...solidBase(size)} {...props}>
      <path d="M18.3 4.3a1 1 0 0 0-1.4-.15L10.3 8.5H6.2A2.7 2.7 0 0 0 3.5 11.2v1.2a2.7 2.7 0 0 0 2.7 2.7h1.2l1.2 4.3a1.4 1.4 0 0 0 1.35 1.03h1.2a1.2 1.2 0 0 0 1.16-1.52l-.96-3.81h.95l4.6 3.1a1 1 0 0 0 1.56-.83V5.2a1 1 0 0 0-.16-.9Zm2.3 4.8a.9.9 0 0 1 1.23.33.9.9 0 0 1-.33 1.23l-.9.52a.9.9 0 1 1-.9-1.56l.9-.52Zm.9 4.5a.9.9 0 0 1-.9.9h-.9a.9.9 0 1 1 0-1.8h.9a.9.9 0 0 1 .9.9Z" />
    </svg>
  );
}

export function IconRevenue({ size = 20, ...props }: CinezoIconProps) {
  return (
    <svg {...solidBase(size)} {...props}>
      <path d="M4.8 4.8A2.8 2.8 0 0 0 2 7.6v1.2h20V7.6a2.8 2.8 0 0 0-2.8-2.8H4.8Z" />
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M2 10.6v5.8a2.8 2.8 0 0 0 2.8 2.8h14.4a2.8 2.8 0 0 0 2.8-2.8v-5.8H2Zm4.4 3.7a.9.9 0 0 0 0 1.8h4.5a.9.9 0 1 0 0-1.8H6.4Zm10.8 0a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2Z"
      />
    </svg>
  );
}

export function IconReceipt({ size = 20, ...props }: CinezoIconProps) {
  return (
    <svg {...solidBase(size)} {...props}>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M5.8 3A1.3 1.3 0 0 0 4.5 4.3v15.9a.7.7 0 0 0 1.1.57l2.1-1.45 2.15 1.48a.8.8 0 0 0 .9 0L12 19.95l1.25.85a.8.8 0 0 0 .9 0l2.15-1.48 2.1 1.45a.7.7 0 0 0 1.1-.57V4.3A1.3 1.3 0 0 0 18.2 3H5.8Zm2.4 4.6a.85.85 0 0 0 0 1.7h7.6a.85.85 0 1 0 0-1.7H8.2Zm0 3.5a.85.85 0 0 0 0 1.7h7.6a.85.85 0 1 0 0-1.7H8.2Zm0 3.5a.85.85 0 0 0 0 1.7h4.6a.85.85 0 1 0 0-1.7H8.2Z"
      />
    </svg>
  );
}

export function IconTrendingUp({ size = 20, ...props }: CinezoIconProps) {
  return (
    <svg {...strokeBase(size)} strokeWidth={2.4} {...props}>
      <path d="M3.5 17.5l5.4-5.4 3.6 3.2 7.5-7.8" />
      <path d="M14.8 7.5H20v5.2" />
    </svg>
  );
}

export function IconFlame({ size = 20, ...props }: CinezoIconProps) {
  return (
    <svg {...solidBase(size)} {...props}>
      <path d="M12.5 2.4c.45 3.3-2.6 5-2.6 7.7 0 1.45 1.05 2.4 2.3 2.4 1.5 0 2.4-1.05 2.65-2.75 2.55 1.65 4.25 4.1 4.25 6.85a7.1 7.1 0 1 1-14.2 0c0-4.5 3.3-7.95 7.6-14.2Z" />
    </svg>
  );
}

export function IconAward({ size = 20, ...props }: CinezoIconProps) {
  return (
    <svg {...solidBase(size)} {...props}>
      <circle cx="12" cy="9" r="5.8" />
      <path d="M8.5 15.1 7.2 21.1a.7.7 0 0 0 1 .76L12 19.9l3.8 1.96a.7.7 0 0 0 1-.76l-1.3-6a7.3 7.3 0 0 1-7 0Z" />
    </svg>
  );
}

export function IconWarning({ size = 22, ...props }: CinezoIconProps) {
  return (
    <svg {...solidBase(size)} {...props}>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M10.26 3.9a2 2 0 0 1 3.48 0l7.4 13.2a2 2 0 0 1-1.74 2.98H4.6a2 2 0 0 1-1.74-2.98l7.4-13.2ZM12 8.7a1 1 0 0 0-1 1v4.1a1 1 0 1 0 2 0V9.7a1 1 0 0 0-1-1Zm0 7.1a1.15 1.15 0 1 0 0 2.3 1.15 1.15 0 0 0 0-2.3Z"
      />
    </svg>
  );
}

export function IconError({ size = 22, ...props }: CinezoIconProps) {
  return (
    <svg {...solidBase(size)} {...props}>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19Zm0 4.8a1 1 0 0 0-1 1v4.4a1 1 0 1 0 2 0V8.3a1 1 0 0 0-1-1Zm0 7.7a1.15 1.15 0 1 0 0 2.3 1.15 1.15 0 0 0 0-2.3Z"
      />
    </svg>
  );
}

export function IconXCircle({ size = 20, ...props }: CinezoIconProps) {
  return (
    <svg {...solidBase(size)} {...props}>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19Zm3.4 6.1a.95.95 0 0 1 0 1.34L13.34 12l2.06 2.06a.95.95 0 0 1-1.34 1.34L12 13.34 9.94 15.4a.95.95 0 0 1-1.34-1.34L10.66 12 8.6 9.94a.95.95 0 1 1 1.34-1.34L12 10.66 14.06 8.6a.95.95 0 0 1 1.34 0Z"
      />
    </svg>
  );
}

export function IconInfo({ size = 22, ...props }: CinezoIconProps) {
  return (
    <svg {...solidBase(size)} {...props}>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19Zm0 4.6a1.15 1.15 0 1 0 0 2.3 1.15 1.15 0 0 0 0-2.3Zm-1 4.2a1 1 0 0 1 2 0v5a1 1 0 1 1-2 0v-5Z"
      />
    </svg>
  );
}

export function IconInbox({ size = 24, ...props }: CinezoIconProps) {
  return (
    <svg {...solidBase(size)} {...props}>
      <path d="M7.6 3.8A2.4 2.4 0 0 0 5.3 5.5L3 13h5.1a1.2 1.2 0 0 1 1 .55l1.05 1.65h3.7l1.05-1.65a1.2 1.2 0 0 1 1-.55H21l-2.3-7.5a2.4 2.4 0 0 0-2.3-1.7H7.6ZM3 14.8v3.1A2.4 2.4 0 0 0 5.4 20.3h13.2a2.4 2.4 0 0 0 2.4-2.4v-3.1h-4.6l-.9 1.4a1.7 1.7 0 0 1-1.45.8h-4.1a1.7 1.7 0 0 1-1.45-.8l-.9-1.4H3Z" />
    </svg>
  );
}

export function IconPriceTag({ size = 20, ...props }: CinezoIconProps) {
  return (
    <svg {...solidBase(size)} {...props}>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M4.8 4.8A2.8 2.8 0 0 0 2 7.6v8.8a2.8 2.8 0 0 0 2.8 2.8h14.4a2.8 2.8 0 0 0 2.8-2.8V7.6a2.8 2.8 0 0 0-2.8-2.8H4.8ZM12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Zm-5.6-3.2a1 1 0 1 1-2 0 1 1 0 0 1 2 0Zm13.2 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0Z"
      />
    </svg>
  );
}

export function IconStarReview({ size = 20, ...props }: CinezoIconProps) {
  return (
    <svg {...solidBase(size)} {...props}>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M6.2 3.5A2.7 2.7 0 0 0 3.5 6.2v8.2a2.7 2.7 0 0 0 2.7 2.7h.5v3.1a.7.7 0 0 0 1.15.54l4.15-3.64h5.8a2.7 2.7 0 0 0 2.7-2.7V6.2a2.7 2.7 0 0 0-2.7-2.7H6.2ZM12 6.8l1.2 2.42 2.66.38-1.93 1.88.45 2.66L12 12.88l-2.38 1.26.45-2.66L8.14 9.6l2.66-.38L12 6.8Z"
      />
    </svg>
  );
}

export function IconUserBadge({ size = 20, ...props }: CinezoIconProps) {
  return (
    <svg {...solidBase(size)} {...props}>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M5 4.5A2.5 2.5 0 0 0 2.5 7v10A2.5 2.5 0 0 0 5 19.5h14a2.5 2.5 0 0 0 2.5-2.5V7A2.5 2.5 0 0 0 19 4.5H5Zm3.8 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm-2.8 7.4c.22-1.55 1.4-2.5 2.8-2.5s2.58.95 2.8 2.5H6Zm8-6.4a.85.85 0 0 0 0 1.7h4a.85.85 0 1 0 0-1.7h-4Zm0 3.6a.85.85 0 0 0 0 1.7h2.8a.85.85 0 1 0 0-1.7H14Z"
      />
    </svg>
  );
}

export function IconShiftAssign({ size = 20, ...props }: CinezoIconProps) {
  return (
    <svg {...solidBase(size)} {...props}>
      <path d="M7.5 2.5a1 1 0 0 1 1 1V5h6V3.5a1 1 0 1 1 2 0V5h.8A2.5 2.5 0 0 1 19.8 7.5V9H3.2V7.5A2.5 2.5 0 0 1 5.7 5h.8V3.5a1 1 0 0 1 1-1Zm-4.3 8.1h16.6v1.1a5.6 5.6 0 0 0-8.1 7.8H5.7a2.5 2.5 0 0 1-2.5-2.5v-6.4Z" />
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M17.2 12.6a4.4 4.4 0 1 0 0 8.8 4.4 4.4 0 0 0 0-8.8Zm2 3.3a.75.75 0 0 0-1.06-1.06l-1.5 1.5-.6-.6a.75.75 0 1 0-1.06 1.06l1.13 1.13a.75.75 0 0 0 1.06 0l2.03-2.03Z"
      />
    </svg>
  );
}

export function IconSwapShift({ size = 20, ...props }: CinezoIconProps) {
  return (
    <svg {...solidBase(size)} {...props}>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M5.5 3.5A2.5 2.5 0 0 0 3 6v12a2.5 2.5 0 0 0 2.5 2.5h13A2.5 2.5 0 0 0 21 18V6a2.5 2.5 0 0 0-2.5-2.5h-13ZM14.6 7a.85.85 0 0 1 1.2 0l2 2a.85.85 0 0 1 0 1.2l-2 2a.85.85 0 1 1-1.2-1.2l.55-.55H7.5a.85.85 0 1 1 0-1.7h7.65l-.55-.55a.85.85 0 0 1 0-1.2Zm-5.2 4.8a.85.85 0 0 1 0 1.2l-.55.55h7.65a.85.85 0 1 1 0 1.7H8.85l.55.55a.85.85 0 0 1-1.2 1.2l-2-2a.85.85 0 0 1 0-1.2l2-2a.85.85 0 0 1 1.2 0Z"
      />
    </svg>
  );
}

export function IconBarChart({ size = 20, ...props }: CinezoIconProps) {
  return (
    <svg {...solidBase(size)} {...props}>
      <rect x="3.5" y="12.2" width="4.6" height="8.3" rx="1.4" />
      <rect x="9.7" y="7.8" width="4.6" height="12.7" rx="1.4" />
      <rect x="15.9" y="3.5" width="4.6" height="17" rx="1.4" />
    </svg>
  );
}

export function IconLayers({ size = 20, ...props }: CinezoIconProps) {
  return (
    <svg {...solidBase(size)} {...props}>
      <path d="M11.55 3.3a1 1 0 0 1 .9 0l8.4 4.35a.85.85 0 0 1 0 1.5l-8.4 4.35a1 1 0 0 1-.9 0L3.15 9.15a.85.85 0 0 1 0-1.5l8.4-4.35Z" />
      <path d="M3.1 12.2a.85.85 0 0 1 1.13-.37L12 15.8l7.77-3.97a.85.85 0 1 1 .78 1.52l-8.16 4.18a.85.85 0 0 1-.78 0l-8.16-4.18a.85.85 0 0 1-.35-1.15Z" />
      <path d="M3.1 16.2a.85.85 0 0 1 1.13-.37L12 19.8l7.77-3.97a.85.85 0 1 1 .78 1.52l-8.16 4.18a.85.85 0 0 1-.78 0l-8.16-4.18a.85.85 0 0 1-.35-1.15Z" />
    </svg>
  );
}

export function IconCheckCircle({ size = 20, ...props }: CinezoIconProps) {
  return (
    <svg {...solidBase(size)} {...props}>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19Zm4.42 7.22a.95.95 0 0 0-1.34-1.34l-4.28 4.28-1.88-1.88a.95.95 0 1 0-1.34 1.34l2.55 2.55a.95.95 0 0 0 1.34 0l4.95-4.95Z"
      />
    </svg>
  );
}

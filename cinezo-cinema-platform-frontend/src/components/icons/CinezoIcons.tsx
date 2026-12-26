import React from "react";
import type { IconBaseProps, IconType } from "react-icons";
import {
  BsAlarm,
  BsArrowCounterclockwise,
  BsArrowLeft,
  BsArrowLeftRight,
  BsArrowRepeat,
  BsArrowUpRight,
  BsAward,
  BsBarChart,
  BsBell,
  BsBoxArrowRight,
  BsBuilding,
  BsCalendar3,
  BsCalendarCheck,
  BsCashStack,
  BsChatSquareHeart,
  BsCheckCircle,
  BsChevronDown,
  BsChevronUp,
  BsChevronLeft,
  BsChevronRight,
  BsClock,
  BsCupStraw,
  BsDisplay,
  BsDoorOpen,
  BsEnvelope,
  BsExclamationCircle,
  BsExclamationTriangle,
  BsEye,
  BsEyeSlash,
  BsFilm,
  BsFire,
  BsFunnel,
  BsGeoAlt,
  BsGift,
  BsGraphUpArrow,
  BsGrid1X2,
  BsInbox,
  BsInfoCircle,
  BsKey,
  BsLayers,
  BsLayoutSidebar,
  BsList,
  BsLock,
  BsMegaphone,
  BsMoonStars,
  BsNewspaper,
  BsPeople,
  BsPerson,
  BsPersonBadge,
  BsPhone,
  BsPlayCircle,
  BsQrCodeScan,
  BsReceipt,
  BsSearch,
  BsShieldCheck,
  BsShop,
  BsStar,
  BsStarFill,
  BsStars,
  BsSun,
  BsTag,
  BsTags,
  BsTelephone,
  BsTicketPerforated,
  BsWallet2,
  BsXCircle,
  BsXLg,
} from "react-icons/bs";

export interface CinezoIconProps extends React.SVGProps<SVGSVGElement> {
  size?: number | string;
}

function createBsIcon(Icon: IconType, defaultSize: number) {
  function WrappedBsIcon({ size = defaultSize, ...props }: CinezoIconProps) {
    return (
      <Icon
        size={size}
        aria-hidden="true"
        {...(props as IconBaseProps)}
      />
    );
  }
  WrappedBsIcon.displayName = Icon.name || "BsIcon";
  return WrappedBsIcon;
}

/* ============================================================================
 * BRAND MARK (OFFICIAL CINEZO APP MARK)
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

/* ============================================================================
 * BOOTSTRAP ICONS (CLEAN MONOCHROME — CURRENTCOLOR)
 * ========================================================================== */

// Theme & Navigation Chrome
export const IconSun = createBsIcon(BsSun, 18);
export const IconMoon = createBsIcon(BsMoonStars, 18);
export const IconMenu = createBsIcon(BsList, 20);
export const IconClose = createBsIcon(BsXLg, 16);
export const IconSearch = createBsIcon(BsSearch, 16);
export const IconChevronRight = createBsIcon(BsChevronRight, 14);
export const IconChevronLeft = createBsIcon(BsChevronLeft, 14);
export const IconChevronDown = createBsIcon(BsChevronDown, 14);
export const IconArrowLeft = createBsIcon(BsArrowLeft, 17);
export const IconArrowUpRight = createBsIcon(BsArrowUpRight, 15);
export const IconReset = createBsIcon(BsArrowCounterclockwise, 16);
export const IconLogout = createBsIcon(BsBoxArrowRight, 17);
export const IconEye = createBsIcon(BsEye, 17);
export const IconEyeOff = createBsIcon(BsEyeSlash, 17);
export const IconSidebarToggle = createBsIcon(BsLayoutSidebar, 17);
export const IconFilter = createBsIcon(BsFunnel, 16);

export function IconLoader({ size = 18, className = "", ...props }: CinezoIconProps) {
  return (
    <BsArrowRepeat
      size={size}
      aria-hidden="true"
      className={`animate-spin ${className}`.trim()}
      {...(props as IconBaseProps)}
    />
  );
}

// Cinema & Customer Features
export const IconTicket = createBsIcon(BsTicketPerforated, 18);
export const IconFilm = createBsIcon(BsFilm, 18);
export const IconClock = createBsIcon(BsClock, 16);
export const IconCalendar = createBsIcon(BsCalendar3, 17);
export const IconMapPin = createBsIcon(BsGeoAlt, 17);
export const IconPlay = createBsIcon(BsPlayCircle, 18);
export const IconNews = createBsIcon(BsNewspaper, 18);
export const IconQrCode = createBsIcon(BsQrCodeScan, 18);
export const IconStorefront = createBsIcon(BsShop, 17);
export const IconBell = createBsIcon(BsBell, 18);

export function IconStar({
  size = 18,
  filled = true,
  className = "",
  ...props
}: CinezoIconProps & { filled?: boolean }) {
  const Comp = filled ? BsStarFill : BsStar;
  return (
    <Comp
      size={size}
      aria-hidden="true"
      className={filled ? `text-amber-400 ${className}`.trim() : className}
      {...(props as IconBaseProps)}
    />
  );
}

// Auth & People
export const IconUser = createBsIcon(BsPerson, 18);
export const IconUsers = createBsIcon(BsPeople, 18);
export const IconMail = createBsIcon(BsEnvelope, 17);
export const IconLock = createBsIcon(BsLock, 17);
export const IconKey = createBsIcon(BsKey, 17);
export const IconPhone = createBsIcon(BsTelephone, 17);
export const IconGift = createBsIcon(BsGift, 18);
export const IconSparkles = createBsIcon(BsStars, 18);
export const IconShield = createBsIcon(BsShieldCheck, 18);
export const IconSmartphone = createBsIcon(BsPhone, 17);

// Admin Dashboard & Operations
export const IconDashboard = createBsIcon(BsGrid1X2, 18);
export const IconPos = createBsIcon(BsDisplay, 17);
export const IconBuilding = createBsIcon(BsBuilding, 18);
export const IconDoor = createBsIcon(BsDoorOpen, 17);
export const IconPopcorn = createBsIcon(BsCupStraw, 17);
export const IconTag = createBsIcon(BsTag, 17);
export const IconMegaphone = createBsIcon(BsMegaphone, 17);
export const IconRevenue = createBsIcon(BsWallet2, 18);
export const IconReceipt = createBsIcon(BsReceipt, 17);
export const IconTrendingUp = createBsIcon(BsGraphUpArrow, 18);
export const IconFlame = createBsIcon(BsFire, 17);
export const IconAward = createBsIcon(BsAward, 18);
export const IconWarning = createBsIcon(BsExclamationTriangle, 18);
export const IconError = createBsIcon(BsExclamationCircle, 18);
export const IconInfo = createBsIcon(BsInfoCircle, 18);
export const IconInbox = createBsIcon(BsInbox, 20);
export const IconPriceTag = createBsIcon(BsCashStack, 17);
export const IconStarReview = createBsIcon(BsChatSquareHeart, 17);
export const IconUserBadge = createBsIcon(BsPersonBadge, 17);
export const IconShiftAssign = createBsIcon(BsCalendarCheck, 17);
export const IconSwapShift = createBsIcon(BsArrowLeftRight, 17);
export const IconBarChart = createBsIcon(BsBarChart, 17);
export const IconLayers = createBsIcon(BsLayers, 18);
export const IconCheckCircle = createBsIcon(BsCheckCircle, 17);

export const IconAlarm = createBsIcon(BsAlarm, 17);
export const IconCategory = createBsIcon(BsTags, 17);
export const IconChevronUp = createBsIcon(BsChevronUp, 14);
export const IconXCircle = createBsIcon(BsXCircle, 17);

export function IconSeat({ size = 20, ...props }: CinezoIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      <path d="M6 10.6V6.8A3 3 0 0 1 9 3.8h6a3 3 0 0 1 3 3v3.8a3 3 0 0 0-2.5 2.95v.45h-7v-.45A3 3 0 0 0 6 10.6Z" />
      <path d="M4.5 11.4A1.8 1.8 0 0 0 2.7 13.2v3.3a2.2 2.2 0 0 0 2.2 2.2h1.2v1.6a1 1 0 1 0 2 0v-1.6h7.8v1.6a1 1 0 1 0 2 0v-1.6h1.2a2.2 2.2 0 0 0 2.2-2.2v-3.3a1.8 1.8 0 1 0-3.6 0v2.1H6.3v-2.1a1.8 1.8 0 0 0-1.8-1.8Z" />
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

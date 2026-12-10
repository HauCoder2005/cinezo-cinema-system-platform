import React from "react";
import {
  CinezoIconProps,
  IconBarChart,
  IconBuilding,
  IconCalendar,
  IconCheckCircle,
  IconClock,
  IconDashboard,
  IconDoor,
  IconFilm,
  IconLayers,
  IconMegaphone,
  IconNews,
  IconPopcorn,
  IconPos,
  IconPriceTag,
  IconReceipt,
  IconShiftAssign,
  IconStarReview,
  IconSwapShift,
  IconTag,
  IconTicket,
  IconUserBadge,
  IconUsers,
} from "@/components/icons/CinezoIcons";
import { UserRole } from "@/types/role";

export type MenuAccentTone = "blue" | "coral" | "amber" | "emerald" | "indigo" | "sky";

export interface DashboardMenuItem {
  id: string;
  label: string;
  href?: string;
  icon: React.ComponentType<CinezoIconProps>;
  roles: UserRole[];
  tone?: MenuAccentTone;
  /** Optional short keywords to help quick-find inside sidebar */
  keywords?: string[];
  /** Only show to STAFF when an active shift grants ticket selling permission */
  requiresTicketSellingAccess?: boolean;
  children?: DashboardMenuItem[];
}

export interface MenuRoleFilterOptions {
  canAccessTicketSelling?: boolean;
}

export interface ActiveMenuTrail {
  parent: DashboardMenuItem | null;
  item: DashboardMenuItem | null;
}

/**
 * Cấu trúc điều hướng Dashboard dạng Cha - Con gọn gàng:
 * - Cấp 1 chỉ gồm các nhóm nghiệp vụ cốt lõi (tối đa 7 mục)
 * - Cấp 2 chứa các tác vụ chi tiết bên trong từng nhóm cha
 * - Phân quyền khớp 100% với ROUTE_CONFIGS & GlobalRouteGuard
 */
export const DASHBOARD_MENU: DashboardMenuItem[] = [
  {
    id: "overview",
    label: "Tổng quan",
    href: "/admin",
    icon: IconDashboard,
    tone: "blue",
    roles: [UserRole.ADMIN, UserRole.MANAGER],
    keywords: ["dashboard", "bao cao", "doanh thu", "thong ke"],
  },
  {
    id: "sales-group",
    label: "Bán vé & Dịch vụ",
    icon: IconTicket,
    tone: "coral",
    roles: [UserRole.ADMIN, UserRole.MANAGER, UserRole.STAFF],
    children: [
      {
        id: "sell-tickets",
        label: "Bán vé tại quầy",
        href: "/admin/sell-tickets",
        icon: IconPos,
        roles: [UserRole.ADMIN, UserRole.MANAGER, UserRole.STAFF],
        requiresTicketSellingAccess: true,
        keywords: ["pos", "ban ve", "quay", "check-in"],
      },
      {
        id: "tickets",
        label: "Vé đã bán",
        href: "/admin/tickets",
        icon: IconReceipt,
        roles: [UserRole.ADMIN, UserRole.MANAGER],
        keywords: ["hoa don", "ve", "booking", "don hang"],
      },
      {
        id: "combos",
        label: "Đồ ăn & Bắp nước",
        href: "/admin/combos",
        icon: IconPopcorn,
        roles: [UserRole.ADMIN, UserRole.MANAGER],
        keywords: ["combo", "bap", "nuoc", "concession"],
      },
      {
        id: "vouchers",
        label: "Mã giảm giá",
        href: "/admin/vouchers",
        icon: IconTag,
        roles: [UserRole.ADMIN, UserRole.MANAGER],
        keywords: ["voucher", "khuyen mai", "coupon"],
      },
      {
        id: "pricing",
        label: "Cấu hình giá vé",
        href: "/admin/pricing",
        icon: IconPriceTag,
        roles: [UserRole.ADMIN, UserRole.MANAGER],
        keywords: ["gia ve", "pricing", "phu thu"],
      },
    ],
  },
  {
    id: "movies-group",
    label: "Phim & Lịch chiếu",
    icon: IconFilm,
    tone: "indigo",
    roles: [UserRole.ADMIN, UserRole.MANAGER],
    children: [
      {
        id: "movies",
        label: "Quản lý phim",
        href: "/admin/movies",
        icon: IconFilm,
        roles: [UserRole.ADMIN, UserRole.MANAGER],
        keywords: ["phim", "movie", "poster"],
      },
      {
        id: "showtime-scheduler",
        label: "Xếp lịch chiếu",
        href: "/admin/showtime-scheduler",
        icon: IconClock,
        roles: [UserRole.ADMIN, UserRole.MANAGER],
        keywords: ["suat chieu", "lich chieu", "showtime"],
      },
      {
        id: "movie-reviews",
        label: "Đánh giá phim",
        href: "/admin/movie-reviews",
        icon: IconStarReview,
        roles: [UserRole.ADMIN, UserRole.MANAGER],
        keywords: ["review", "binh luan", "danh gia"],
      },
    ],
  },
  {
    id: "cinema-system-group",
    label: "Hệ thống rạp",
    icon: IconBuilding,
    tone: "sky",
    roles: [UserRole.ADMIN],
    children: [
      {
        id: "cinemas",
        label: "Cụm rạp chiếu",
        href: "/admin/cinemas",
        icon: IconBuilding,
        roles: [UserRole.ADMIN],
        keywords: ["rap", "chi nhanh", "cinema"],
      },
      {
        id: "rooms",
        label: "Phòng chiếu & Ghế",
        href: "/admin/rooms",
        icon: IconDoor,
        roles: [UserRole.ADMIN],
        keywords: ["phong chieu", "ghe", "so do", "room"],
      },
    ],
  },
  {
    id: "people-group",
    label: "Nhân sự & Khách hàng",
    icon: IconUsers,
    tone: "emerald",
    roles: [UserRole.ADMIN, UserRole.MANAGER],
    children: [
      {
        id: "staffs",
        label: "Nhân viên & Phân quyền",
        href: "/admin/staffs",
        icon: IconUserBadge,
        roles: [UserRole.ADMIN, UserRole.MANAGER],
        keywords: ["nhan vien", "staff", "phan quyen"],
      },
      {
        id: "users",
        label: "Khách hàng",
        href: "/admin/users",
        icon: IconUsers,
        roles: [UserRole.ADMIN],
        keywords: ["khach hang", "thanh vien", "user"],
      },
    ],
  },
  {
    id: "schedules-group",
    label: "Lịch làm việc",
    icon: IconCalendar,
    tone: "amber",
    roles: [UserRole.ADMIN, UserRole.MANAGER, UserRole.STAFF],
    children: [
      // Admin & Manager
      {
        id: "staff-schedules",
        label: "Lịch làm tuần",
        href: "/admin/staff-schedules",
        icon: IconCalendar,
        roles: [UserRole.ADMIN, UserRole.MANAGER],
        keywords: ["lich lam", "ca lam", "tuan"],
      },
      {
        id: "staff-schedules-assign",
        label: "Phân ca nhân viên",
        href: "/admin/staff-schedules/assign",
        icon: IconShiftAssign,
        roles: [UserRole.ADMIN, UserRole.MANAGER],
        keywords: ["phan ca", "xep ca", "assign"],
      },
      {
        id: "staff-schedules-registrations",
        label: "Lịch nhân viên đăng ký",
        href: "/admin/staff-schedules/registrations",
        icon: IconCheckCircle,
        roles: [UserRole.MANAGER],
        keywords: ["dang ky ca", "duyet ca"],
      },
      {
        id: "staff-schedules-swaps",
        label: "Duyệt làm thay",
        href: "/admin/staff-schedules/swaps",
        icon: IconSwapShift,
        roles: [UserRole.MANAGER],
        keywords: ["doi ca", "lam thay", "swap"],
      },
      {
        id: "staff-schedules-stats",
        label: "Thống kê giờ làm",
        href: "/admin/staff-schedules/stats",
        icon: IconBarChart,
        roles: [UserRole.MANAGER],
        keywords: ["thong ke", "gio lam", "cong"],
      },
      // Staff personal schedule
      {
        id: "staff-schedules-my",
        label: "Lịch làm của tôi",
        href: "/admin/staff-schedules/my",
        icon: IconCalendar,
        roles: [UserRole.STAFF],
        keywords: ["lich ca nhan", "ca cua toi"],
      },
      {
        id: "staff-schedules-my-request",
        label: "Đăng ký ca làm",
        href: "/admin/staff-schedules/my/request",
        icon: IconShiftAssign,
        roles: [UserRole.STAFF],
        keywords: ["dang ky", "chon ca"],
      },
      {
        id: "staff-schedules-my-swaps",
        label: "Nhờ làm thay",
        href: "/admin/staff-schedules/my/swaps",
        icon: IconSwapShift,
        roles: [UserRole.STAFF],
        keywords: ["doi ca", "nho lam thay"],
      },
    ],
  },
  {
    id: "content-group",
    label: "Nội dung & Khuyến mãi",
    icon: IconLayers,
    tone: "blue",
    roles: [UserRole.ADMIN, UserRole.MANAGER],
    children: [
      {
        id: "posts",
        label: "Tin tức & Bài viết",
        href: "/admin/posts",
        icon: IconNews,
        roles: [UserRole.ADMIN, UserRole.MANAGER],
        keywords: ["tin tuc", "bai viet", "blog", "post"],
      },
      {
        id: "banners",
        label: "Banner trang chủ",
        href: "/admin/banners",
        icon: IconMegaphone,
        roles: [UserRole.ADMIN, UserRole.MANAGER],
        keywords: ["banner", "quang cao", "slide"],
      },
    ],
  },
];

function normalizeRole(role?: string): UserRole | null {
  if (!role) return null;
  const normalized = String(role).trim().toUpperCase().replace(/^ROLE_/, "");
  if (
    normalized === UserRole.ADMIN ||
    normalized === UserRole.MANAGER ||
    normalized === UserRole.STAFF ||
    normalized === UserRole.CLIENT
  ) {
    return normalized;
  }
  return null;
}

function isItemAllowed(
  item: DashboardMenuItem,
  role: UserRole | null,
  options?: MenuRoleFilterOptions,
): boolean {
  if (!role) return true;
  if (!item.roles.includes(role)) return false;

  if (
    role === UserRole.STAFF &&
    item.requiresTicketSellingAccess &&
    options?.canAccessTicketSelling === false
  ) {
    return false;
  }

  return true;
}

/**
 * Lọc cây menu cha-con theo vai trò hiện tại.
 * Nếu một nhóm cha chỉ còn đúng 1 mục con sau khi lọc, tự động nâng lên thành mục bấm trực tiếp
 * để người dùng không phải mở dropdown chỉ để chọn 1 dòng.
 */
export function getMenuForRole(
  role?: string,
  options?: MenuRoleFilterOptions,
): DashboardMenuItem[] {
  const normalizedRole = normalizeRole(role);

  const filtered: DashboardMenuItem[] = [];

  for (const item of DASHBOARD_MENU) {
    if (!isItemAllowed(item, normalizedRole, options)) continue;

    if (item.children && item.children.length > 0) {
      const visibleChildren = item.children.filter((child) =>
        isItemAllowed(child, normalizedRole, options),
      );

      if (visibleChildren.length === 0) continue;

      if (visibleChildren.length === 1) {
        const onlyChild = visibleChildren[0];
        filtered.push({
          ...onlyChild,
          tone: onlyChild.tone ?? item.tone,
        });
      } else {
        filtered.push({
          ...item,
          children: visibleChildren,
        });
      }
    } else {
      filtered.push(item);
    }
  }

  return filtered;
}

/**
 * Thu thập toàn bộ href lá trong cây menu để so khớp longest-prefix chính xác.
 */
export function collectMenuHrefs(menu: DashboardMenuItem[]): string[] {
  const hrefs: string[] = [];
  for (const item of menu) {
    if (item.href) hrefs.push(item.href);
    if (item.children) {
      for (const child of item.children) {
        if (child.href) hrefs.push(child.href);
      }
    }
  }
  return hrefs;
}

/**
 * Tìm mục đang active chính xác nhất (longest prefix match) cùng mục cha của nó.
 */
export function findActiveMenuTrail(
  menu: DashboardMenuItem[],
  pathname: string,
): ActiveMenuTrail {
  let bestMatch: {
    parent: DashboardMenuItem | null;
    item: DashboardMenuItem;
    score: number;
  } | null = null;

  const evaluate = (parent: DashboardMenuItem | null, candidate: DashboardMenuItem) => {
    if (!candidate.href) return;
    const href = candidate.href;

    const isExact = pathname === href;
    const isPrefix =
      href !== "/admin" &&
      pathname.startsWith(`${href}/`);

    if (!isExact && !isPrefix) return;

    // Exact match gets priority over prefix; longer href wins among prefixes
    const score = isExact ? href.length + 1000 : href.length;
    if (!bestMatch || score > bestMatch.score) {
      bestMatch = { parent, item: candidate, score };
    }
  };

  for (const group of menu) {
    if (group.children && group.children.length > 0) {
      for (const child of group.children) {
        evaluate(group, child);
      }
    } else {
      evaluate(null, group);
    }
  }

  if (!bestMatch) {
    return { parent: null, item: null };
  }

  return {
    parent: (bestMatch as { parent: DashboardMenuItem | null; item: DashboardMenuItem }).parent,
    item: (bestMatch as { parent: DashboardMenuItem | null; item: DashboardMenuItem }).item,
  };
}

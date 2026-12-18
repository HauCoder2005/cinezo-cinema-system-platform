"use client";

import React, { useCallback, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import ThemeToggle from "@/components/common/ThemeToggle";
import { PageContainer } from "@/components/ui/SectionWindow";
import { IconClose, IconMenu, IconTicket } from "@/components/icons/CinezoIcons";
import TopUtilityBar from "@/components/layout/header/TopUtilityBar";
import UserAccountMenu from "@/components/layout/header/UserAccountMenu";
import MobileNavDrawer, { NavItem } from "@/components/layout/header/MobileNavDrawer";
import { useAuth } from "@/contexts/AuthContext";
import { UserRole } from "@/types/role";
import { notify } from "@/lib/notifications";

const NAV_ITEMS: NavItem[] = [
  { label: "TRANG CHỦ", href: "/" },
  { label: "PHIM", href: "/movies" },
  { label: "RẠP CHIẾU", href: "/cinemas" },
  { label: "TIN MỚI & ƯU ĐÃI", href: "/news" },
];

export default function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isAuthenticated, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isStaffOrAdmin =
    user?.role === UserRole.ADMIN ||
    user?.role === UserRole.MANAGER ||
    user?.role === UserRole.STAFF;

  const isNavActive = useCallback(
    (href: string) =>
      href === "/" ? pathname === "/" || pathname === "/home" : pathname.startsWith(href),
    [pathname],
  );

  const handleAdminNav = useCallback(() => {
    setMobileOpen(false);
    if (user?.role === UserRole.STAFF) {
      router.push("/admin/staff-schedules/my/request");
      return;
    }
    router.push("/admin");
  }, [router, user?.role]);

  const handleLogout = useCallback(async () => {
    setMobileOpen(false);
    await logout();
    notify.success("Đăng xuất thành công!");
    router.push("/login");
  }, [logout, router]);

  return (
    <header className="sticky top-0 z-40 shadow-[0_2px_10px_rgba(1,81,152,0.09)]">
      <TopUtilityBar
        isAuthenticated={isAuthenticated}
        isStaffOrAdmin={isStaffOrAdmin}
        onAdminNav={handleAdminNav}
      />

      <div className="border-b border-[var(--cz-border)] bg-[var(--cz-window)]">
        <PageContainer>
          <div className="flex h-[74px] items-center justify-between gap-4 lg:h-[82px]">
            {/* Left: Cinezo Logo (CSS theme switch avoids dark-mode hydration flash) */}
            <Link
              href="/"
              className="flex items-center no-underline"
              aria-label="Cinezo Trang chủ"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/cinezo-logo-light-bg.svg"
                alt="Cinezo"
                width={138}
                height={40}
                className="cz-show-light h-10 w-auto shrink-0 select-none"
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/cinezo-logo-dark-bg.svg"
                alt="Cinezo"
                width={138}
                height={40}
                className="cz-show-dark h-10 w-auto shrink-0 select-none"
              />
            </Link>

            {/* Center: Friendly Bold Navigation */}
            <nav
              aria-label="Điều hướng chính"
              className="hidden h-full items-center gap-1 lg:flex xl:gap-3"
            >
              {NAV_ITEMS.map((item) => {
                const active = isNavActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`relative flex h-full items-center px-3.5 text-sm font-bold tracking-wide transition-colors xl:px-4 xl:text-[15px] ${
                      active
                        ? "text-[var(--cz-brand-blue)]"
                        : "text-[var(--cz-text)] hover:text-[var(--cz-brand-blue)]"
                    }`}
                  >
                    {item.label}
                    {active && (
                      <span className="absolute inset-x-3 -bottom-[1px] h-[3.5px] rounded-t-[2px] bg-[var(--cz-brand-blue)]" />
                    )}
                  </Link>
                );
              })}
            </nav>

            {/* Right: Theme Toggle, Avatar / Beta-style CTA, Mobile Trigger */}
            <div className="flex items-center gap-3">
              <ThemeToggle size="medium" />

              {isAuthenticated && user ? (
                <UserAccountMenu
                  user={user}
                  isStaffOrAdmin={isStaffOrAdmin}
                  onAdminNav={handleAdminNav}
                  onLogout={handleLogout}
                />
              ) : (
                <Link
                  href="/movies"
                  className="hidden items-center gap-2 rounded-[6px] bg-[linear-gradient(90deg,#0A64A7_0%,#258DCF_55%,#3DB1F3_100%)] px-5 py-2.5 text-sm font-bold uppercase tracking-wide text-white shadow-sm transition-all hover:brightness-105 sm:inline-flex lg:px-6"
                >
                  <IconTicket size={18} className="-rotate-12 text-[#FFE066]" />
                  Mua vé
                </Link>
              )}

              <button
                type="button"
                onClick={() => setMobileOpen((prev) => !prev)}
                aria-label="Mở menu điều hướng"
                className="inline-flex h-10 w-10 items-center justify-center rounded-[6px] border border-[var(--cz-border-strong)] bg-[var(--cz-elevated)] text-[var(--cz-text)] lg:hidden"
              >
                {mobileOpen ? <IconClose size={20} /> : <IconMenu size={20} />}
              </button>
            </div>
          </div>

          <MobileNavDrawer
            open={mobileOpen}
            navItems={NAV_ITEMS}
            isNavActive={isNavActive}
            isAuthenticated={isAuthenticated}
            onClose={() => setMobileOpen(false)}
          />
        </PageContainer>
      </div>
    </header>
  );
}

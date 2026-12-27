"use client";

import React, { useCallback, useEffect, useState } from "react";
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
  { label: "Trang chủ", href: "/" },
  { label: "Phim", href: "/movies" },
  { label: "Rạp chiếu", href: "/cinemas" },
  { label: "Tin mới & Ưu đãi", href: "/news" },
];

export default function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isAuthenticated, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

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
    <header
      className={`sticky top-0 z-40 transition-shadow duration-200 ${
        scrolled
          ? "shadow-[0_8px_28px_rgba(1,81,152,0.12)] dark:shadow-[0_10px_32px_rgba(0,0,0,0.5)]"
          : "shadow-[0_2px_10px_rgba(1,81,152,0.06)] dark:shadow-none"
      }`}
    >
      <TopUtilityBar
        isAuthenticated={isAuthenticated}
        isStaffOrAdmin={isStaffOrAdmin}
        onAdminNav={handleAdminNav}
      />

      <div
        className={`border-b transition-colors duration-200 ${
          scrolled
            ? "border-[var(--cz-border)]/90 bg-[var(--cz-window)]/88 backdrop-blur-xl dark:bg-[var(--cz-window)]/82"
            : "border-[var(--cz-border)] bg-[var(--cz-window)]/95 backdrop-blur-md"
        }`}
      >
        <PageContainer>
          <div className="flex h-[68px] items-center justify-between gap-4 lg:grid lg:h-[74px] lg:grid-cols-[1fr_auto_1fr] lg:items-center">
            {/* Left: Cinezo Logo */}
            <Link
              href="/"
              className="inline-flex items-center justify-self-start no-underline transition-opacity hover:opacity-90"
              aria-label="Cinezo Trang chủ"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/cinezo-logo-light-bg.svg"
                alt="Cinezo"
                width={136}
                height={40}
                className="cz-show-light h-8.5 w-auto shrink-0 select-none sm:h-9.5"
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/cinezo-logo-dark-bg.svg"
                alt="Cinezo"
                width={136}
                height={40}
                className="cz-show-dark h-8.5 w-auto shrink-0 select-none sm:h-9.5"
              />
            </Link>

            {/* Center: Sleek Centered Pill Navigation */}
            <nav
              aria-label="Điều hướng chính"
              className="hidden items-center justify-self-center gap-1 rounded-full border border-[var(--cz-border)]/80 bg-[var(--cz-elevated)]/75 p-1 lg:inline-flex"
            >
              {NAV_ITEMS.map((item) => {
                const active = isNavActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`inline-flex h-9 items-center whitespace-nowrap rounded-full px-4 text-[13.5px] font-bold transition-all duration-150 xl:px-4.5 xl:text-sm ${
                      active
                        ? "bg-[var(--cz-window)] text-[var(--cz-brand-blue)] shadow-xs ring-1 ring-[var(--cz-border)]/80 dark:bg-[var(--cz-subtle)] dark:text-white dark:ring-white/10"
                        : "text-[var(--cz-text-muted)] hover:text-[var(--cz-text)]"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            {/* Right: Account Menu (logged in) or Theme Toggle + CTA (guest), Mobile Trigger */}
            <div className="flex items-center justify-self-end gap-2.5">
              {isAuthenticated && user ? (
                <UserAccountMenu
                  user={user}
                  isStaffOrAdmin={isStaffOrAdmin}
                  onAdminNav={handleAdminNav}
                  onLogout={handleLogout}
                />
              ) : (
                <>
                  <ThemeToggle size="small" />
                  <Link
                    href="/movies"
                    className="hidden h-9 items-center gap-1.5 whitespace-nowrap rounded-full bg-[linear-gradient(90deg,#0A64A7_0%,#258DCF_55%,#3DB1F3_100%)] px-5 text-[13.5px] font-bold uppercase tracking-wide text-white shadow-[0_2px_12px_rgba(10,100,167,0.28)] transition-all hover:brightness-105 hover:shadow-[0_4px_16px_rgba(37,141,207,0.38)] active:scale-[0.98] sm:inline-flex"
                  >
                    <IconTicket size={15} className="-rotate-12 text-[#FFD6DF]" />
                    Mua vé
                  </Link>
                </>
              )}

              <button
                type="button"
                onClick={() => setMobileOpen((prev) => !prev)}
                aria-label="Mở menu điều hướng"
                aria-expanded={mobileOpen}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--cz-border)] bg-[var(--cz-elevated)] text-[var(--cz-text)] transition-colors hover:border-[var(--cz-border-strong)] lg:hidden"
              >
                {mobileOpen ? <IconClose size={16} /> : <IconMenu size={18} />}
              </button>
            </div>
          </div>

          <MobileNavDrawer
            open={mobileOpen}
            navItems={NAV_ITEMS}
            isNavActive={isNavActive}
            isAuthenticated={isAuthenticated}
            isStaffOrAdmin={isStaffOrAdmin}
            onAdminNav={handleAdminNav}
            onClose={() => setMobileOpen(false)}
          />
        </PageContainer>
      </div>
    </header>
  );
}

"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LayoutDashboard, Menu, Ticket, X } from "lucide-react";
import ThemeToggle from "@/components/common/ThemeToggle";
import { PageContainer } from "@/components/ui/SectionWindow";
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
      className={`sticky top-0 z-40 border-b transition-all duration-200 ${
        scrolled
          ? "border-[var(--cz-border)]/90 bg-[var(--cz-window)]/85 shadow-[0_8px_30px_rgba(15,23,42,0.07)] backdrop-blur-xl dark:bg-[var(--cz-window)]/80 dark:shadow-[0_10px_32px_rgba(0,0,0,0.45)]"
          : "border-[var(--cz-border)]/70 bg-[var(--cz-window)]/95 backdrop-blur-md"
      }`}
    >
      <PageContainer>
        <div className="flex h-16 items-center justify-between gap-4 lg:grid lg:h-[72px] lg:grid-cols-[1fr_auto_1fr] lg:items-center">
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
              width={132}
              height={38}
              className="cz-show-light h-8 w-auto shrink-0 select-none sm:h-9"
            />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/cinezo-logo-dark-bg.svg"
              alt="Cinezo"
              width={132}
              height={38}
              className="cz-show-dark h-8 w-auto shrink-0 select-none sm:h-9"
            />
          </Link>

          {/* Center: Sleek Segmented Pill Navigation */}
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
                  className={`inline-flex h-9 items-center whitespace-nowrap rounded-full px-4 text-[13.5px] font-semibold transition-all duration-150 xl:px-4.5 xl:text-sm ${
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

          {/* Right: Actions & Account */}
          <div className="flex items-center justify-self-end gap-2 sm:gap-2.5">
            <ThemeToggle size="small" />

            {isAuthenticated && user ? (
              <>
                <Link
                  href="/my-tickets"
                  className={`hidden h-9 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-semibold transition-all sm:inline-flex ${
                    pathname.startsWith("/my-tickets")
                      ? "border-[var(--cz-brand-blue)]/40 bg-[var(--cz-brand-blue-soft)] text-[var(--cz-brand-blue)]"
                      : "border-[var(--cz-border)] bg-[var(--cz-elevated)]/70 text-[var(--cz-text)] hover:border-[var(--cz-border-strong)] hover:bg-[var(--cz-elevated)]"
                  }`}
                >
                  <Ticket className="h-3.5 w-3.5 text-[var(--cz-accent)]" strokeWidth={2} />
                  <span className="whitespace-nowrap">Vé của tôi</span>
                </Link>

                {isStaffOrAdmin && (
                  <button
                    type="button"
                    onClick={handleAdminNav}
                    className="hidden h-9 items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3.5 text-[13px] font-semibold text-amber-600 transition-colors hover:bg-amber-500/20 dark:text-amber-400 xl:inline-flex"
                  >
                    <LayoutDashboard className="h-3.5 w-3.5" strokeWidth={2} />
                    <span className="whitespace-nowrap">Quản trị</span>
                  </button>
                )}

                <UserAccountMenu
                  user={user}
                  isStaffOrAdmin={isStaffOrAdmin}
                  onAdminNav={handleAdminNav}
                  onLogout={handleLogout}
                />
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="hidden h-9 items-center whitespace-nowrap rounded-full px-3.5 text-[13.5px] font-semibold text-[var(--cz-text-muted)] transition-colors hover:bg-[var(--cz-elevated)] hover:text-[var(--cz-text)] sm:inline-flex"
                >
                  Đăng nhập
                </Link>
                <Link
                  href="/movies"
                  className="hidden h-9 items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--cz-accent)] px-4.5 text-[13.5px] font-bold text-white shadow-[0_2px_12px_rgba(255,77,94,0.28)] transition-all hover:bg-[var(--cz-accent-hover)] hover:shadow-[0_4px_16px_rgba(255,77,94,0.38)] active:scale-[0.98] sm:inline-flex"
                >
                  <Ticket className="h-4 w-4 -rotate-12" strokeWidth={2} />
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
              {mobileOpen ? (
                <X className="h-4.5 w-4.5" strokeWidth={2} />
              ) : (
                <Menu className="h-4.5 w-4.5" strokeWidth={2} />
              )}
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
    </header>
  );
}

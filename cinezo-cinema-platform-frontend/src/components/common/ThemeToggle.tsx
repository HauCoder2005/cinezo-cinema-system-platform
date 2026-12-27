"use client";

import React from "react";
import { useThemeMode } from "@/providers/AppThemeProvider";
import { IconMoon, IconSun } from "@/components/icons/CinezoIcons";

interface ThemeToggleProps {
  size?: "small" | "medium" | "large";
  className?: string;
}

export function ThemeModeSwitch({ className = "px-1.5 py-1" }: { className?: string }) {
  const { mode, setMode } = useThemeMode();
  const isDark = mode === "dark";

  return (
    <div className={className}>
      <p className="mb-1.5 px-1.5 text-[11px] font-semibold tracking-wide text-[var(--cz-text-subtle)] uppercase">
        Giao diện
      </p>
      <div
        role="group"
        aria-label="Chế độ sáng tối"
        className="grid grid-cols-2 gap-1 rounded-[9px] border border-[var(--cz-border)] bg-[var(--cz-elevated)] p-0.5 dark:bg-[var(--cz-canvas)]/75"
      >
        <button
          type="button"
          role="menuitemradio"
          aria-checked={!isDark}
          onClick={() => setMode("light")}
          className={`flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-[7px] text-xs font-semibold transition-all duration-150 ${
            !isDark
              ? "bg-[var(--cz-window)] text-[var(--cz-text)] shadow-xs ring-1 ring-[var(--cz-border)]"
              : "text-[var(--cz-text-muted)] hover:text-[var(--cz-text)]"
          }`}
        >
          <IconSun
            size={14}
            className={!isDark ? "text-amber-500" : "text-current"}
          />
          Sáng
        </button>
        <button
          type="button"
          role="menuitemradio"
          aria-checked={isDark}
          onClick={() => setMode("dark")}
          className={`flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-[7px] text-xs font-semibold transition-all duration-150 ${
            isDark
              ? "bg-[var(--cz-subtle)] text-white shadow-xs ring-1 ring-white/10"
              : "text-[var(--cz-text-muted)] hover:text-[var(--cz-text)]"
          }`}
        >
          <IconMoon
            size={13}
            className={isDark ? "text-sky-400" : "text-current"}
          />
          Tối
        </button>
      </div>
    </div>
  );
}

export default function ThemeToggle({ size = "medium", className = "" }: ThemeToggleProps) {
  const { toggleTheme } = useThemeMode();

  const dims =
    size === "small" ? "h-9 w-9" : size === "large" ? "h-11 w-11" : "h-10 w-10";
  const iconSize = size === "small" ? 15 : size === "large" ? 19 : 17;

  return (
    <button
      type="button"
      onClick={toggleTheme}
      title="Chuyển đổi giao diện Sáng / Tối"
      aria-label="Chuyển đổi giao diện Sáng / Tối"
      className={`inline-flex ${dims} items-center justify-center rounded-full border border-[var(--cz-border)] bg-[var(--cz-elevated)]/80 text-[var(--cz-text-muted)] transition-all hover:border-[var(--cz-border-strong)] hover:bg-[var(--cz-elevated)] hover:text-[var(--cz-text)] ${className}`}
    >
      <span className="cz-show-dark items-center justify-center">
        <IconSun size={iconSize} className="text-amber-400" />
      </span>
      <span className="cz-show-light items-center justify-center">
        <IconMoon size={iconSize} className="text-slate-600" />
      </span>
    </button>
  );
}

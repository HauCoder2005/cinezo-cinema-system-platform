"use client";

import React from "react";
import { useThemeMode } from "@/providers/AppThemeProvider";
import { IconMoon, IconSun } from "@/components/icons/CinezoIcons";

interface ThemeToggleProps {
  size?: "small" | "medium" | "large";
  className?: string;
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

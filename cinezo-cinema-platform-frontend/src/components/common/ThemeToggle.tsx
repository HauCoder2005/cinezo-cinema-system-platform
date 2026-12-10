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
  const iconSize = size === "small" ? 19 : size === "large" ? 22 : 21;

  return (
    <button
      type="button"
      onClick={toggleTheme}
      title="Chuyển đổi giao diện Sáng / Tối"
      aria-label="Chuyển đổi giao diện Sáng / Tối"
      className={`inline-flex ${dims} items-center justify-center rounded-[6px] border border-[var(--cz-border-strong)] bg-[var(--cz-elevated)] text-[var(--cz-text-muted)] transition-colors hover:border-[var(--cz-brand-blue)] hover:text-[var(--cz-text)] ${className}`}
    >
      <span className="cz-show-dark items-center justify-center">
        <IconSun size={iconSize} />
      </span>
      <span className="cz-show-light items-center justify-center">
        <IconMoon size={iconSize} />
      </span>
    </button>
  );
}

"use client";

import React from "react";
import { Moon, Sun } from "lucide-react";
import { useThemeMode } from "@/providers/AppThemeProvider";

interface ThemeToggleProps {
  size?: "small" | "medium" | "large";
  className?: string;
}

export default function ThemeToggle({ size = "medium", className = "" }: ThemeToggleProps) {
  const { toggleTheme } = useThemeMode();

  const dims =
    size === "small" ? "h-9 w-9" : size === "large" ? "h-11 w-11" : "h-10 w-10";
  const iconCls =
    size === "small" ? "h-4 w-4" : size === "large" ? "h-5 w-5" : "h-[18px] w-[18px]";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      title="Chuyển đổi giao diện Sáng / Tối"
      aria-label="Chuyển đổi giao diện Sáng / Tối"
      className={`inline-flex ${dims} items-center justify-center rounded-full border border-[var(--cz-border)] bg-[var(--cz-elevated)]/80 text-[var(--cz-text-muted)] transition-all hover:border-[var(--cz-border-strong)] hover:bg-[var(--cz-elevated)] hover:text-[var(--cz-text)] ${className}`}
    >
      <span className="cz-show-dark items-center justify-center">
        <Sun className={`${iconCls} text-amber-400`} strokeWidth={1.9} />
      </span>
      <span className="cz-show-light items-center justify-center">
        <Moon className={`${iconCls} text-slate-600`} strokeWidth={1.9} />
      </span>
    </button>
  );
}

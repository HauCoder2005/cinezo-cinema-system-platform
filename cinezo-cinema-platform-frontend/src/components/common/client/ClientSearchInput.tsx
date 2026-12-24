"use client";

import React, { memo } from "react";
import { IconClose, IconSearch } from "@/components/icons/CinezoIcons";

export interface ClientSearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  clearAriaLabel?: string;
  className?: string;
  size?: "sm" | "md";
  surface?: "window" | "elevated";
}

function ClientSearchInputInner({
  value,
  onChange,
  placeholder = "Tìm kiếm...",
  ariaLabel = "Tìm kiếm",
  clearAriaLabel = "Xóa từ khóa tìm kiếm",
  className = "w-full sm:w-72",
  size = "md",
  surface = "elevated",
}: ClientSearchInputProps) {
  const heightClass = size === "sm" ? "h-10 pl-9 pr-8" : "h-11 pl-10 pr-9";
  const surfaceClass =
    surface === "window" ? "bg-[var(--cz-window)]" : "bg-[var(--cz-elevated)]";
  const iconSize = size === "sm" ? 16 : 17;

  return (
    <div className={`relative ${className}`.trim()}>
      <IconSearch
        size={iconSize}
        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--cz-text-subtle)]"
      />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className={`w-full rounded-[6px] border border-[var(--cz-border-strong)] ${surfaceClass} ${heightClass} text-sm font-medium text-[var(--cz-text)] placeholder:text-[var(--cz-text-subtle)] transition-colors focus:border-[var(--cz-brand-blue)] focus:outline-none`}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label={clearAriaLabel}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-[4px] p-1 text-[var(--cz-text-muted)] transition-colors hover:bg-[var(--cz-subtle)] hover:text-[var(--cz-text)]"
        >
          <IconClose size={size === "sm" ? 14 : 15} />
        </button>
      )}
    </div>
  );
}

const ClientSearchInput = memo(ClientSearchInputInner);
export default ClientSearchInput;

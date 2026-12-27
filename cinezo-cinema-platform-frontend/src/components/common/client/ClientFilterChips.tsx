"use client";

import React, { memo } from "react";

export interface ClientFilterChipOption {
  value: string;
  label: string;
}

export interface ClientFilterChipsProps {
  options: ClientFilterChipOption[];
  value: string;
  onChange: (nextValue: string) => void;
  allLabel?: string;
  surface?: "window" | "elevated";
  size?: "sm" | "md";
  className?: string;
}

function ClientFilterChipsInner({
  options,
  value,
  onChange,
  allLabel,
  surface = "window",
  size = "md",
  className = "",
}: ClientFilterChipsProps) {
  const paddingClass = size === "sm" ? "px-3 py-1.5 sm:px-3.5" : "px-3 py-1.5 sm:px-3.5 sm:py-2";
  const idleSurface =
    surface === "elevated" ? "bg-[var(--cz-elevated)]" : "bg-[var(--cz-window)]";

  return (
    <div
      className={`cz-no-scrollbar flex flex-nowrap items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0 ${className}`.trim()}
    >
      {allLabel && (
        <button
          type="button"
          onClick={() => onChange("")}
          className={`shrink-0 whitespace-nowrap rounded-full border ${paddingClass} text-xs font-bold transition-colors sm:rounded-[6px] sm:text-sm ${
            value === ""
              ? "border-[var(--cz-brand-blue-fill)] bg-[var(--cz-brand-blue-fill)] text-white"
              : `border-[var(--cz-border-strong)] ${idleSurface} text-[var(--cz-text-muted)] hover:border-[var(--cz-brand-blue)] hover:text-[var(--cz-text)]`
          }`}
        >
          <span className="sm:hidden">Tất cả</span>
          <span className="hidden sm:inline">{allLabel}</span>
        </button>
      )}

      {options.map((option) => {
        const active = value === option.value;
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(active ? "" : option.value)}
            className={`shrink-0 whitespace-nowrap rounded-full border ${paddingClass} text-xs font-bold transition-colors sm:rounded-[6px] sm:text-sm ${
              active
                ? "border-[var(--cz-brand-blue-fill)] bg-[var(--cz-brand-blue-fill)] text-white"
                : `border-[var(--cz-border-strong)] ${idleSurface} text-[var(--cz-text-muted)] hover:border-[var(--cz-brand-blue)] hover:text-[var(--cz-text)]`
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

const ClientFilterChips = memo(ClientFilterChipsInner);
export default ClientFilterChips;

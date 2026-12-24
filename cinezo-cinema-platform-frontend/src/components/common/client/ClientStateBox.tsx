"use client";

import React, { memo } from "react";
import { IconReset } from "@/components/icons/CinezoIcons";

export interface ClientStateBoxProps {
  variant: "error" | "empty";
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  actionTone?: "accent" | "blue" | "outline-blue";
  showRetryIcon?: boolean;
  className?: string;
}

function ClientStateBoxInner({
  variant,
  title,
  description,
  actionLabel,
  onAction,
  actionTone,
  showRetryIcon = variant === "error",
  className = "",
}: ClientStateBoxProps) {
  const resolvedTone = actionTone ?? (variant === "error" ? "accent" : "outline-blue");
  const containerBorder =
    variant === "error"
      ? "border border-[var(--cz-danger)]/35"
      : "border border-dashed border-[var(--cz-border-strong)]";

  const buttonClass =
    resolvedTone === "accent"
      ? "bg-[var(--cz-accent)] text-white hover:bg-[var(--cz-accent-hover)]"
      : resolvedTone === "blue"
        ? "bg-[var(--cz-brand-blue-fill)] text-white hover:bg-[var(--cz-brand-blue-fill-hover)]"
        : "border border-[var(--cz-brand-blue)] text-[var(--cz-brand-blue)] hover:border-[var(--cz-brand-blue-fill)] hover:bg-[var(--cz-brand-blue-fill)] hover:text-white";

  return (
    <div
      className={`rounded-[8px] bg-[var(--cz-window)] px-6 py-14 text-center ${containerBorder} ${className}`.trim()}
    >
      <p className="font-heading text-lg font-bold text-[var(--cz-text)] sm:text-xl">
        {title}
      </p>
      {description && (
        <p className="mt-1.5 text-sm text-[var(--cz-text-muted)]">{description}</p>
      )}
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className={`mt-5 inline-flex items-center gap-2 rounded-[6px] px-5 py-2.5 text-sm font-bold transition-colors ${buttonClass}`}
        >
          {showRetryIcon && <IconReset size={16} />}
          {actionLabel}
        </button>
      )}
    </div>
  );
}

const ClientStateBox = memo(ClientStateBoxInner);
export default ClientStateBox;

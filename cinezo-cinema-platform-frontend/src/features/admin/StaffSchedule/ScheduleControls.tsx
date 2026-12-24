"use client";

import React from "react";
import { AdminSectionBlock } from "@/components/common/AdminSection";
import ManagerScheduleTabs from "./ManagerScheduleTabs";
import {
  staffScheduleControlBtn,
  staffSchedulePrimaryBtn,
} from "./staffScheduleTheme";

export interface ManagerScheduleHeaderProps {
  badge: string;
  metaLabel?: string;
  metaMono?: boolean;
  title: string;
  description: string;
  activeHref: string;
  role: string;
  errorMessage?: string;
}

export function ManagerScheduleHeader({
  badge,
  metaLabel,
  metaMono = false,
  title,
  description,
  activeHref,
  role,
  errorMessage,
}: ManagerScheduleHeaderProps) {
  return (
    <AdminSectionBlock>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-[4px] bg-[var(--cz-accent-soft)] px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[var(--cz-accent)]">
              {badge}
            </span>
            {metaLabel && (
              <span
                className={`${metaMono ? "font-mono " : ""}text-xs font-semibold text-[var(--cz-text-muted)]`}
              >
                {metaLabel}
              </span>
            )}
          </div>
          <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-[var(--cz-text)]">
            {title}
          </h1>
          <p className="mt-0.5 text-sm text-[var(--cz-text-muted)]">
            {description}
          </p>
        </div>

        <ManagerScheduleTabs activeHref={activeHref} role={role} />
      </div>

      {errorMessage ? (
        <div className="mt-3 rounded-[6px] border border-[var(--cz-danger)]/40 bg-[var(--cz-danger-soft)] px-3.5 py-2.5 text-xs font-semibold text-[var(--cz-danger)]">
          {errorMessage}
        </div>
      ) : null}
    </AdminSectionBlock>
  );
}

export interface WeekRangeSwitcherProps {
  weekLabel?: string;
  onPrev: () => void;
  onCurrent: () => void;
  onNext: () => void;
  prevLabel?: string;
  currentLabel?: string;
  nextLabel?: string;
  variant?: "inline" | "stacked";
}

export function WeekRangeSwitcher({
  weekLabel,
  onPrev,
  onCurrent,
  onNext,
  prevLabel = "Trước",
  currentLabel = "Tuần này",
  nextLabel = "Sau",
  variant = "inline",
}: WeekRangeSwitcherProps) {
  if (variant === "stacked") {
    return (
      <div className="space-y-2">
        <div className="text-[11px] font-black uppercase tracking-[0.14em] text-[var(--cz-text-muted)]">
          Tuần
        </div>
        {weekLabel && (
          <div className="text-sm font-bold text-[var(--cz-text)]">{weekLabel}</div>
        )}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={onPrev}
            className="rounded-[6px] border border-[var(--cz-border)] bg-[var(--cz-elevated)] px-3 py-2 text-sm font-bold text-[var(--cz-text)] transition hover:border-[var(--cz-accent)] hover:bg-[var(--cz-subtle)]"
          >
            {prevLabel}
          </button>
          <button
            type="button"
            onClick={onCurrent}
            className="rounded-[6px] border border-[var(--cz-accent)] bg-[var(--cz-accent)] px-3 py-2 text-sm font-bold text-white transition hover:bg-[var(--cz-accent-hover)]"
          >
            {currentLabel}
          </button>
          <button
            type="button"
            onClick={onNext}
            className="rounded-[6px] border border-[var(--cz-border)] bg-[var(--cz-elevated)] px-3 py-2 text-sm font-bold text-[var(--cz-text)] transition hover:border-[var(--cz-accent)] hover:bg-[var(--cz-subtle)]"
          >
            {nextLabel}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1.5">
      <button type="button" onClick={onPrev} className={staffScheduleControlBtn}>
        {prevLabel}
      </button>
      <button type="button" onClick={onCurrent} className={staffSchedulePrimaryBtn}>
        {currentLabel}
      </button>
      <button type="button" onClick={onNext} className={staffScheduleControlBtn}>
        {nextLabel}
      </button>
    </div>
  );
}

"use client";
/* eslint-disable @next/next/no-img-element */

import React, { useEffect, useMemo, useState } from "react";
import { CalendarDays, Check, Plus } from "lucide-react";

import type { IStaffScheduleItem } from "@/types/data/staff/schedule/type";
import type { ICinema } from "@/types/data/cinema/type";

import type { StaffScheduleOption } from "./staffScheduleUtils";
import {
  createCellKey,
  formatShiftRange,
  getCinemaNameById,
  getInitials,
  getPositionLabel,
  getStatusMeta,
  isShiftActiveAt,
  isTodayIso,
  normalizeNumber,
  resolveMediaUrl,
  type WeekDay,
} from "./staffScheduleUtils";
import { staffScheduleSurface } from "./staffScheduleTheme";

interface StaffScheduleTableProps {
  weekDays: WeekDay[];
  rows: StaffScheduleOption[];
  schedules: IStaffScheduleItem[];
  schedulesByCell: Map<string, IStaffScheduleItem[]>;
  cinemas?: ICinema[];
  emptyTitle?: string;
  emptyDescription?: string;
  interactionHint?: string;
  interactive?: boolean;
  highlightStaffId?: number | null;
  hideCancelledCards?: boolean;
  embedded?: boolean;
  onOpenCell: (
    _staff: StaffScheduleOption,
    _workDate: string,
    _schedule?: IStaffScheduleItem | null,
  ) => void | undefined;
}

export default function StaffScheduleThisWeek({
  weekDays,
  rows,
  schedules,
  schedulesByCell,
  cinemas = [],
  emptyTitle = "Chưa có nhân viên phù hợp với bộ lọc",
  emptyDescription = "",
  interactive = true,
  highlightStaffId = null,
  hideCancelledCards = false,
  embedded = false,
  onOpenCell,
}: StaffScheduleTableProps) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 60 * 1000);
    return () => window.clearInterval(timer);
  }, []);

  const dayStats = useMemo(() => {
    const map = new Map<
      string,
      { assigned: number; confirmed: number; cancelled: number }
    >();
    weekDays.forEach((day) => {
      map.set(day.iso, { assigned: 0, confirmed: 0, cancelled: 0 });
    });
    schedules.forEach((item) => {
      const current = map.get(item.workDate);
      if (!current) return;
      if (item.status === "ASSIGNED") current.assigned += 1;
      if (item.status === "CONFIRMED") current.confirmed += 1;
      if (item.status === "CANCELLED") current.cancelled += 1;
    });
    return map;
  }, [schedules, weekDays]);

  if (!rows.length) {
    return (
      <div
        className={`${embedded ? "" : staffScheduleSurface} px-6 py-12 text-center`}
      >
        <CalendarDays size={28} className="mx-auto text-[var(--cz-text-subtle)]" />
        <h3 className="mt-3 text-base font-extrabold text-[var(--cz-text)]">
          {emptyTitle}
        </h3>
        {emptyDescription ? (
          <p className="mx-auto mt-1.5 max-w-xl text-xs text-[var(--cz-text-muted)]">
            {emptyDescription}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div
      className={`${embedded ? "" : staffScheduleSurface} min-w-0 overflow-hidden`}
    >
      <div className="w-full overflow-x-auto">
        <table className="w-full min-w-[1160px] border-collapse text-left">
          <thead>
            <tr className="border-b border-[var(--cz-border)] bg-[var(--cz-elevated)]/60">
              <th className="sticky left-0 z-20 w-[230px] border-r border-[var(--cz-border)] bg-[var(--cz-window)] px-4 py-3 text-[11px] font-extrabold uppercase tracking-wider text-[var(--cz-text-muted)]">
                Nhân viên ({rows.length})
              </th>
              {weekDays.map((day) => {
                const stat = dayStats.get(day.iso) ?? {
                  assigned: 0,
                  confirmed: 0,
                  cancelled: 0,
                };
                const isToday = isTodayIso(day.iso, now);

                return (
                  <th
                    key={day.iso}
                    className={`min-w-[138px] border-r border-[var(--cz-border)] px-2.5 py-2.5 last:border-r-0 ${
                      isToday ? "bg-[var(--cz-accent-soft)]/50" : ""
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <div>
                        <span
                          className={`text-[11px] font-extrabold uppercase ${
                            isToday
                              ? "text-[var(--cz-accent)]"
                              : "text-[var(--cz-text-muted)]"
                          }`}
                        >
                          {day.weekdayShort}
                        </span>
                        <span className="ml-1.5 font-mono text-xs font-extrabold text-[var(--cz-text)]">
                          {day.dayLabel}/{day.monthLabel}
                        </span>
                      </div>
                      {isToday ? (
                        <span className="rounded-[4px] bg-[var(--cz-accent)] px-1.5 py-0.5 text-[9px] font-extrabold uppercase text-white">
                          Nay
                        </span>
                      ) : null}
                    </div>
                    <div className="mt-1.5 flex items-center gap-1.5 font-mono text-[10px] font-bold">
                      <span className="rounded-[4px] bg-[var(--cz-success-soft)] px-1.5 py-0.5 text-[var(--cz-success)]">
                        Chốt {stat.confirmed}
                      </span>
                      <span className="rounded-[4px] bg-[var(--cz-warning-soft)] px-1.5 py-0.5 text-[var(--cz-warning)]">
                        Chờ {stat.assigned}
                      </span>
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody className="divide-y divide-[var(--cz-border)]">
            {rows.map((staff) => {
              const avatarUrl = resolveMediaUrl(staff.avatarUrl);
              const cinemaName =
                staff.cinemaName ||
                getCinemaNameById(cinemas, normalizeNumber(staff.cinemaId));
              const isHighlighted =
                Number(highlightStaffId || 0) > 0 &&
                Number(highlightStaffId) === Number(staff.id);

              return (
                <tr key={staff.id} className="hover:bg-[var(--cz-elevated)]/20">
                  <td
                    className={`sticky left-0 z-10 border-r border-[var(--cz-border)] px-4 py-3 align-top ${
                      isHighlighted
                        ? "bg-[var(--cz-window)] shadow-[inset_3px_0_0_var(--cz-accent)]"
                        : "bg-[var(--cz-window)]"
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      {avatarUrl ? (
                        <img
                          alt={staff.fullName}
                          src={avatarUrl}
                          className="h-9 w-9 shrink-0 rounded-[6px] border border-[var(--cz-border)] object-cover"
                        />
                      ) : (
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] border border-[var(--cz-border)] bg-[var(--cz-elevated)] text-xs font-extrabold text-[var(--cz-text)]">
                          {getInitials(staff.fullName)}
                        </div>
                      )}

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-xs font-extrabold text-[var(--cz-text)]">
                            {staff.fullName}
                          </span>
                          {isHighlighted ? (
                            <span className="shrink-0 rounded-[4px] bg-[var(--cz-accent)] px-1.5 py-0.5 text-[9px] font-extrabold uppercase text-white">
                              Tôi
                            </span>
                          ) : null}
                        </div>
                        <div className="mt-0.5 truncate text-[11px] text-[var(--cz-text-muted)]">
                          {getPositionLabel(staff.position)}
                          {cinemaName ? ` · ${cinemaName}` : ""}
                        </div>
                      </div>
                    </div>
                  </td>

                  {weekDays.map((day) => {
                    const cellKey = createCellKey(staff.id, day.iso);
                    const items = schedulesByCell.get(cellKey) ?? [];
                    const visibleItems = hideCancelledCards
                      ? items.filter((item) => item.status !== "CANCELLED")
                      : items;
                    const isToday = isTodayIso(day.iso, now);

                    return (
                      <td
                        key={`${staff.id}-${day.iso}`}
                        className={`border-r border-[var(--cz-border)] p-1.5 align-top last:border-r-0 ${
                          isToday ? "bg-[var(--cz-accent-soft)]/25" : ""
                        }`}
                      >
                        <div className="space-y-1">
                          {visibleItems.length ? (
                            visibleItems.map((item) => {
                              const statusMeta = getStatusMeta(item.status);
                              const isLive = isShiftActiveAt(
                                item.workDate,
                                item.shift,
                                now,
                              );
                              const isConfirmed = item.status === "CONFIRMED";
                              const isPending = item.status === "ASSIGNED";

                              const cardClass = isLive
                                ? "border-[var(--cz-accent)] bg-[var(--cz-accent-soft)]"
                                : isConfirmed
                                  ? "border-[var(--cz-success)]/45 bg-[var(--cz-success-soft)]"
                                  : isPending
                                    ? "border-[var(--cz-warning)]/45 bg-[var(--cz-warning-soft)]"
                                    : "border-[var(--cz-danger)]/40 bg-[var(--cz-danger-soft)]";

                              const body = (
                                <div className="flex items-start justify-between gap-1.5">
                                  <div className="flex min-w-0 items-start gap-1.5">
                                    {(isConfirmed || isPending) && (
                                      <span
                                        className={`mt-0.5 inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[3px] ${
                                          isConfirmed
                                            ? "bg-[var(--cz-success)] text-white"
                                            : "bg-[var(--cz-warning)] text-black"
                                        }`}
                                      >
                                        <Check size={9} strokeWidth={3} />
                                      </span>
                                    )}
                                    <div className="min-w-0">
                                      <div className="truncate text-[11px] font-bold text-[var(--cz-text)]">
                                        {item.shift.name}
                                      </div>
                                      <div className="font-mono text-[10px] text-[var(--cz-text-muted)]">
                                        {formatShiftRange(item.shift)}
                                      </div>
                                    </div>
                                  </div>
                                  <span
                                    className={`shrink-0 rounded-[4px] px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                                      isLive
                                        ? "bg-[var(--cz-accent)] text-white"
                                        : statusMeta.lightBadgeClass
                                    }`}
                                  >
                                    {isLive ? "Live" : statusMeta.label}
                                  </span>
                                </div>
                              );

                              return interactive ? (
                                <button
                                  key={item.id}
                                  type="button"
                                  onClick={() =>
                                    onOpenCell?.(staff, day.iso, item)
                                  }
                                  className={`w-full rounded-[5px] border px-2 py-1.5 text-left transition hover:border-[var(--cz-accent)] ${cardClass}`}
                                >
                                  {body}
                                </button>
                              ) : (
                                <div
                                  key={item.id}
                                  className={`w-full rounded-[5px] border px-2 py-1.5 ${cardClass}`}
                                >
                                  {body}
                                </div>
                              );
                            })
                          ) : interactive ? (
                            <button
                              type="button"
                              onClick={() => onOpenCell?.(staff, day.iso, null)}
                              className="flex h-10 w-full items-center justify-center gap-1 rounded-[5px] border border-dashed border-[var(--cz-border)] text-[11px] font-semibold text-[var(--cz-text-subtle)] transition hover:border-[var(--cz-accent)] hover:text-[var(--cz-accent)]"
                            >
                              <Plus size={12} />
                              Tạo ca
                            </button>
                          ) : (
                            <div className="flex h-10 items-center justify-center text-xs text-[var(--cz-text-subtle)]/50">
                              —
                            </div>
                          )}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

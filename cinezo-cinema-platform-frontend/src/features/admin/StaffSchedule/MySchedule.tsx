"use client";

import Link from "next/link";
import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Backdrop, Modal } from "@mui/material";
import {
  AlertTriangle,
  Check,
  Clock,
  Loader2,
  Trash2,
  X,
} from "lucide-react";
import { IconSwapShift } from "@/components/icons/CinezoIcons";

import { useAuth } from "@/contexts/AuthContext";
import { useNotification } from "@/hooks/useNotification";
import AppConfirmDialog from "@/components/common/AppConfirmDialog";
import { AdminSection, AdminSectionBlock } from "@/components/common/AdminSection";
import {
  Schedule,
  ScheduleStatus,
  type IStaffRegistrationWindow,
  type IStaffUrgentRequestItem,
  type IStaffScheduleItem,
  type IStaffSwapRequestItem,
  UrgentRequestType,
  SwapRequestStatus,
} from "@/types/data/staff/schedule";
import type { IStaffShiftTemplate } from "@/types/data/staff/type";

import StaffScheduleThisWeek from "./StaffScheduleThisWeek";
import StaffSelfTabs from "./StaffSelfTabs";
import {
  formatDateLong,
  formatShiftRange,
  formatWeekRange,
  fromIsoDate,
  canCreateUrgentShiftRequest,
  canWriteShiftSchedule,
  getErrorMessage,
  getPositionLabel,
  getStatusMeta,
  getUrgentStatusMeta,
  getUrgentTypeLabel,
  getWeekDays,
  groupSchedulesByCell,
  isShiftActiveAt,
  isTodayIso,
  normalizeNumber,
  sortByName,
  startOfWeek,
  toIsoDate,
  uniqueStaffFromSchedules,
  type WeekDay,
} from "./staffScheduleUtils";

type StaffSelfScheduleMode = "request" | "view";

const fieldClass =
  "h-10 w-full rounded-[6px] border border-[var(--cz-border-strong)] bg-[var(--cz-elevated)] px-3 text-sm font-medium text-[var(--cz-text)] outline-none transition focus:border-[var(--cz-accent)] disabled:cursor-not-allowed disabled:opacity-50";
const btnSecondary =
  "inline-flex items-center justify-center gap-1.5 rounded-[6px] border border-[var(--cz-border-strong)] bg-[var(--cz-elevated)] px-3 py-1.5 text-xs font-bold text-[var(--cz-text)] transition hover:border-[var(--cz-accent)] hover:bg-[var(--cz-subtle)] disabled:cursor-not-allowed disabled:opacity-45";
const btnPrimary =
  "inline-flex items-center justify-center gap-1.5 rounded-[6px] border border-[var(--cz-accent)] bg-[var(--cz-accent)] px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-[var(--cz-accent-hover)] disabled:cursor-not-allowed disabled:opacity-45";

const STAFF_REQUEST_MIN_WEEK_OFFSET = 1;
const STAFF_REQUEST_MAX_WEEK_OFFSET = 1;
const EMPTY_URGENT_REQUESTS: IStaffUrgentRequestItem[] = [];

function ShiftCard({
  item,
  showStaff = false,
  highlight = false,
  now,
  actions,
}: {
  item: IStaffScheduleItem;
  showStaff?: boolean;
  highlight?: boolean;
  now: Date;
  actions?: React.ReactNode;
}) {
  const meta = getStatusMeta(item.status);
  const isLive = isShiftActiveAt(item.workDate, item.shift, now);

  return (
    <div
      className={`rounded-[6px] border p-3 text-left transition ${
        isLive
          ? "border-[var(--cz-accent)]/60 bg-[var(--cz-accent-soft)]"
          : meta.lightCardClass
      } ${highlight ? "ring-1 ring-[var(--cz-accent)]/40" : ""}`}
    >
      {showStaff ? (
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="truncate text-xs font-bold text-[var(--cz-text)]">
              {item.staff.fullName}
            </div>
            <div className="text-[11px] text-[var(--cz-text-muted)]">
              {getPositionLabel(item.staff.position || item.staff.roleName)}
            </div>
          </div>
          {highlight ? (
            <span className="rounded-[4px] bg-[var(--cz-accent)] px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">
              Tôi
            </span>
          ) : null}
        </div>
      ) : null}

      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-xs font-bold text-[var(--cz-text)]">
            {item.shift.name}
          </div>
          <div className="mt-0.5 font-mono text-[11px] text-[var(--cz-text-muted)]">
            {formatShiftRange(item.shift)}
          </div>
        </div>
        <span
          className={`inline-flex items-center rounded-[4px] px-2 py-0.5 text-[10px] font-bold uppercase ${meta.lightBadgeClass}`}
        >
          {meta.label}
        </span>
      </div>

      {isLive ? (
        <div className="mt-1.5 inline-flex items-center rounded-[4px] bg-[var(--cz-accent)] px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">
          Đang trong ca
        </div>
      ) : null}

      {actions ? <div className="mt-2.5 flex flex-wrap gap-1.5">{actions}</div> : null}
    </div>
  );
}

function UrgentRequestCard({
  item,
  highlight = false,
}: {
  item: IStaffUrgentRequestItem;
  highlight?: boolean;
}) {
  const meta = getUrgentStatusMeta(item.status);

  return (
    <article
      id={`urgent-request-card-${item.id}`}
      className={`rounded-[6px] border p-3.5 ${meta.lightCardClass} ${
        highlight ? "ring-2 ring-[var(--cz-accent)]/50" : ""
      }`}
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--cz-text-muted)]">
              {getUrgentTypeLabel(item.type)}
            </span>
            <span className="text-xs font-bold text-[var(--cz-text)]">
              · {item.shift.name}
            </span>
            <span className="text-xs text-[var(--cz-text-muted)]">
              ({formatDateLong(item.workDate)} · {formatShiftRange(item.shift)})
            </span>
          </div>
          {item.expectedArrivalTime ? (
            <div className="mt-1 text-xs font-semibold text-[var(--cz-text)]">
              Dự kiến có mặt: {String(item.expectedArrivalTime).slice(0, 5)}
            </div>
          ) : null}
          <div className="mt-1.5 text-xs leading-relaxed text-[var(--cz-text)]">
            {item.reason}
          </div>
        </div>

        <span
          className={`inline-flex shrink-0 items-center rounded-[4px] px-2 py-0.5 text-[10px] font-bold uppercase ${meta.lightBadgeClass}`}
        >
          {meta.label}
        </span>
      </div>
    </article>
  );
}

/**
 * Clean Excel-like checkmark registration table for Staff (Shifts × 7 Days).
 * Clicking an empty checkbox directly registers that (shift, date);
 * clicking an existing pending tick allows quick cancel or inspection.
 */
function ShiftTickRegistrationTable({
  weekDays,
  shifts,
  scheduleItems,
  selectedDate,
  selectedShiftId,
  canRegisterToday,
  pendingCellKey,
  now,
  onSelectCell,
  onToggleRegister,
  onRequestDelete,
}: {
  weekDays: WeekDay[];
  shifts: IStaffShiftTemplate[];
  scheduleItems: IStaffScheduleItem[];
  selectedDate: string;
  selectedShiftId: number;
  canRegisterToday: boolean;
  pendingCellKey: string | null;
  now: Date;
  onSelectCell: (dateIso: string, shiftId: number) => void;
  onToggleRegister: (dateIso: string, shiftId: number) => void;
  onRequestDelete: (item: IStaffScheduleItem) => void;
}) {
  const scheduleByShiftAndDate = useMemo(() => {
    const map = new Map<string, IStaffScheduleItem>();
    scheduleItems.forEach((item) => {
      const key = `${item.workDate}__${item.shift.id}`;
      const existing = map.get(key);
      // Prefer active (CONFIRMED/ASSIGNED) over CANCELLED if both exist
      if (
        !existing ||
        (existing.status === ScheduleStatus.CANCELLED &&
          item.status !== ScheduleStatus.CANCELLED)
      ) {
        map.set(key, item);
      }
    });
    return map;
  }, [scheduleItems]);

  return (
    <div className="overflow-hidden rounded-[8px] border border-[var(--cz-border)] bg-[var(--cz-window)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--cz-border)] bg-[var(--cz-elevated)]/70 px-4 py-2.5">
        <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--cz-text)]">
          Bảng tích đăng ký ca theo tuần
        </span>
        <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-[var(--cz-text-muted)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-flex h-4 w-4 items-center justify-center rounded-[4px] bg-[var(--cz-success)] text-white">
              <Check size={11} strokeWidth={3} />
            </span>
            Đã chốt
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-flex h-4 w-4 items-center justify-center rounded-[4px] bg-[var(--cz-warning)] text-black">
              <Check size={11} strokeWidth={3} />
            </span>
            Đã tích (chờ duyệt)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-4 w-4 rounded-[4px] border border-[var(--cz-border-strong)] bg-[var(--cz-window)]" />
            Chưa chọn
          </span>
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <table className="w-full min-w-[740px] border-collapse text-left">
          <thead>
            <tr className="border-b border-[var(--cz-border)] bg-[var(--cz-elevated)]/40">
              <th className="sticky left-0 z-10 w-[190px] border-r border-[var(--cz-border)] bg-[var(--cz-window)] px-3.5 py-2.5 text-[11px] font-extrabold uppercase tracking-wider text-[var(--cz-text-muted)]">
                Ca làm việc
              </th>
              {weekDays.map((day) => {
                const isSelectedDay = day.iso === selectedDate;
                const isToday = isTodayIso(day.iso, now);
                return (
                  <th
                    key={day.iso}
                    onClick={() => onSelectCell(day.iso, selectedShiftId)}
                    className={`cursor-pointer border-r border-[var(--cz-border)] px-2 py-2.5 text-center transition last:border-r-0 ${
                      isSelectedDay
                        ? "bg-[var(--cz-accent-soft)]"
                        : "hover:bg-[var(--cz-subtle)]/50"
                    }`}
                  >
                    <div
                      className={`text-[11px] font-extrabold uppercase ${
                        isSelectedDay || isToday
                          ? "text-[var(--cz-accent)]"
                          : "text-[var(--cz-text-muted)]"
                      }`}
                    >
                      {day.weekdayShort}
                    </div>
                    <div className="mt-0.5 font-mono text-xs font-bold text-[var(--cz-text)]">
                      {day.dayLabel}/{day.monthLabel}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody className="divide-y divide-[var(--cz-border)]">
            {shifts.length ? (
              shifts.map((shift) => (
                <tr key={shift.id} className="hover:bg-[var(--cz-elevated)]/30">
                  <td className="sticky left-0 z-10 border-r border-[var(--cz-border)] bg-[var(--cz-window)] px-3.5 py-3">
                    <div className="text-xs font-extrabold text-[var(--cz-text)]">
                      {shift.name}
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] text-[var(--cz-text-muted)]">
                      {formatShiftRange(shift)}
                    </div>
                  </td>

                  {weekDays.map((day) => {
                    const cellKey = `${day.iso}__${shift.id}`;
                    const item = scheduleByShiftAndDate.get(cellKey);
                    const isConfirmed = item?.status === ScheduleStatus.CONFIRMED;
                    const isPending = item?.status === ScheduleStatus.ASSIGNED;
                    const isCancelled = item?.status === ScheduleStatus.CANCELLED;
                    const isBusy = pendingCellKey === cellKey;
                    const isSelectedCell =
                      day.iso === selectedDate &&
                      Number(shift.id) === Number(selectedShiftId);
                    const canDeletePending =
                      isPending &&
                      item &&
                      canWriteShiftSchedule(item.workDate, item.shift, now);

                    const handleClick = () => {
                      onSelectCell(day.iso, Number(shift.id));
                      if (isBusy) return;
                      if (isConfirmed) return;
                      if (isPending && item) {
                        if (canDeletePending) {
                          onRequestDelete(item);
                        }
                        return;
                      }
                      if (canRegisterToday) {
                        onToggleRegister(day.iso, Number(shift.id));
                      }
                    };

                    return (
                      <td
                        key={cellKey}
                        className={`border-r border-[var(--cz-border)] p-1.5 text-center last:border-r-0 ${
                          isSelectedCell ? "bg-[var(--cz-accent-soft)]/50" : ""
                        }`}
                      >
                        <button
                          type="button"
                          disabled={
                            isBusy ||
                            (!isConfirmed && !isPending && !canRegisterToday)
                          }
                          onClick={handleClick}
                          title={
                            isConfirmed
                              ? `${shift.name} · Đã chốt`
                              : isPending
                                ? canDeletePending
                                  ? "Đã tích chờ duyệt — nhấn để hủy đăng ký"
                                  : "Đã tích chờ duyệt"
                                : canRegisterToday
                                  ? `Nhấn để tích đăng ký ${shift.name} ngày ${day.dayLabel}/${day.monthLabel}`
                                  : "Chưa mở đăng ký"
                          }
                          className={`group flex h-12 w-full flex-col items-center justify-center gap-0.5 rounded-[6px] border text-center transition ${
                            isConfirmed
                              ? "cursor-default border-[var(--cz-success)]/45 bg-[var(--cz-success-soft)]"
                              : isPending
                                ? "cursor-pointer border-[var(--cz-warning)]/50 bg-[var(--cz-warning-soft)] hover:border-[var(--cz-danger)]/60"
                                : isCancelled
                                  ? "cursor-pointer border-dashed border-[var(--cz-border-strong)] bg-[var(--cz-elevated)]/40 hover:border-[var(--cz-accent)]"
                                  : canRegisterToday
                                    ? "cursor-pointer border-[var(--cz-border)] bg-[var(--cz-elevated)]/40 hover:border-[var(--cz-accent)] hover:bg-[var(--cz-accent-soft)]"
                                    : "cursor-not-allowed border-[var(--cz-border)]/60 bg-[var(--cz-elevated)]/20 opacity-50"
                          }`}
                        >
                          {isBusy ? (
                            <Loader2
                              size={16}
                              className="animate-spin text-[var(--cz-accent)]"
                            />
                          ) : isConfirmed ? (
                            <>
                              <span className="inline-flex h-5 w-5 items-center justify-center rounded-[4px] bg-[var(--cz-success)] text-white">
                                <Check size={13} strokeWidth={3} />
                              </span>
                              <span className="text-[10px] font-bold text-[var(--cz-success)]">
                                Đã chốt
                              </span>
                            </>
                          ) : isPending ? (
                            <>
                              <span className="inline-flex h-5 w-5 items-center justify-center rounded-[4px] bg-[var(--cz-warning)] text-black">
                                <Check size={13} strokeWidth={3} />
                              </span>
                              <span className="text-[10px] font-bold text-[var(--cz-warning)]">
                                Đã tích
                              </span>
                            </>
                          ) : (
                            <>
                              <span
                                className={`inline-flex h-5 w-5 items-center justify-center rounded-[4px] border transition ${
                                  canRegisterToday
                                    ? "border-[var(--cz-border-strong)] bg-[var(--cz-window)] group-hover:border-[var(--cz-accent)]"
                                    : "border-[var(--cz-border)] bg-[var(--cz-window)]/50"
                                }`}
                              />
                              <span className="text-[10px] font-medium text-[var(--cz-text-subtle)]">
                                {isCancelled ? "Đã hủy" : "Chọn"}
                              </span>
                            </>
                          )}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))
            ) : (
              <tr>
                <td
                  colSpan={8}
                  className="px-4 py-8 text-center text-sm text-[var(--cz-text-muted)]"
                >
                  Chưa có ca mẫu nào để đăng ký.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function MySchedule({
  mode = "view",
}: {
  mode?: StaffSelfScheduleMode;
}) {
  const { user, loading } = useAuth();
  const n = useNotification();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const role = String(user?.role || "").toUpperCase();
  const isStaff = role === "STAFF";
  const isRequestMode = mode === "request";
  const currentStaffId = normalizeNumber((user as any)?.id);
  const focusUrgentRequestId = Number(searchParams.get("focusUrgentRequest") || 0);
  const [now, setNow] = useState(() => new Date());
  const [pendingCellKey, setPendingCellKey] = useState<string | null>(null);
  const [urgentModalSchedule, setUrgentModalSchedule] =
    useState<IStaffScheduleItem | null>(null);
  const [urgentRequestType, setUrgentRequestType] = useState<UrgentRequestType>(
    UrgentRequestType.EMERGENCY_LEAVE,
  );
  const [urgentReason, setUrgentReason] = useState("");
  const [expectedArrivalTime, setExpectedArrivalTime] = useState("");

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 60 * 1000);
    return () => window.clearInterval(timer);
  }, []);

  const today = new Date();
  const todayIso = toIsoDate(today);

  const defaultRequestWeekDays = useMemo(
    () => getWeekDays(STAFF_REQUEST_MIN_WEEK_OFFSET),
    [],
  );
  const [requestWeekOffset, setRequestWeekOffset] = useState(
    STAFF_REQUEST_MIN_WEEK_OFFSET,
  );
  const requestWeekDays = useMemo(
    () => getWeekDays(requestWeekOffset),
    [requestWeekOffset],
  );
  const registrationStart = requestWeekDays[0]?.iso ?? "";
  const registrationEnd = requestWeekDays[6]?.iso ?? "";

  const [viewWeekOffset, setViewWeekOffset] = useState(0);
  const viewWeekDays = useMemo(() => getWeekDays(viewWeekOffset), [viewWeekOffset]);
  const activeWeekDays = isRequestMode ? requestWeekDays : viewWeekDays;
  const activeWeekLabel = formatWeekRange(activeWeekDays);

  const [selectedDate, setSelectedDate] = useState<string>(() => {
    if (isRequestMode) {
      return defaultRequestWeekDays[0]?.iso ?? todayIso;
    }
    const initialWeek = getWeekDays(0);
    return initialWeek.find((item) => item.iso >= todayIso)?.iso ?? todayIso;
  });
  const [selectedShiftId, setSelectedShiftId] = useState<number>(0);

  const startDate = activeWeekDays[0]?.iso ?? "";
  const endDate = activeWeekDays[6]?.iso ?? "";

  const effectiveSelectedDate = useMemo(() => {
    if (activeWeekDays.some((day) => day.iso === selectedDate)) {
      return selectedDate;
    }
    if (!isRequestMode && viewWeekOffset === 0) {
      return todayIso;
    }
    return activeWeekDays[0]?.iso ?? todayIso;
  }, [activeWeekDays, isRequestMode, selectedDate, todayIso, viewWeekOffset]);

  const qShifts = useQuery({
    ...Schedule.getShiftTemplates(),
    enabled: isStaff && isRequestMode,
  });

  const qRegistrationWindow = useQuery({
    ...Schedule.getRegistrationWindow(),
    enabled: isStaff && isRequestMode,
  });

  const qMySchedule = useQuery({
    ...Schedule.getMySchedule({ startDate, endDate }),
    enabled: isStaff,
    refetchInterval: 45000,
    staleTime: 15000,
  });

  const qCinemaSchedule = useQuery({
    ...Schedule.getCinemaSchedule({ startDate, endDate }),
    enabled: isStaff && !isRequestMode,
    refetchInterval: 45000,
    staleTime: 15000,
  });

  const qIncomingSwapRequests = useQuery({
    ...Schedule.getSwapRequests({ box: "incoming" }),
    enabled: isStaff && isRequestMode,
  });

  const qOutgoingSwapRequests = useQuery({
    ...Schedule.getSwapRequests({ box: "outgoing" }),
    enabled: isStaff && isRequestMode,
  });

  const qUrgentRequests = useQuery({
    ...Schedule.getUrgentRequests({ box: "outgoing" }),
    enabled: isStaff,
    refetchInterval: 45000,
    staleTime: 15000,
  });

  const shifts = useMemo(
    () => (Array.isArray(qShifts.data?.data) ? qShifts.data.data : []),
    [qShifts.data],
  );
  const registrationWindow: IStaffRegistrationWindow | null = useMemo(
    () => qRegistrationWindow.data?.data ?? null,
    [qRegistrationWindow.data],
  );
  const myScheduleItems: IStaffScheduleItem[] = useMemo(
    () => (Array.isArray(qMySchedule.data?.data) ? qMySchedule.data.data : []),
    [qMySchedule.data],
  );
  const cinemaScheduleItems: IStaffScheduleItem[] = useMemo(
    () =>
      Array.isArray(qCinemaSchedule.data?.data) ? qCinemaSchedule.data.data : [],
    [qCinemaSchedule.data],
  );
  const incomingSwapRequests: IStaffSwapRequestItem[] = useMemo(
    () =>
      Array.isArray(qIncomingSwapRequests.data?.data)
        ? qIncomingSwapRequests.data.data
        : [],
    [qIncomingSwapRequests.data],
  );
  const outgoingSwapRequests: IStaffSwapRequestItem[] = useMemo(
    () =>
      Array.isArray(qOutgoingSwapRequests.data?.data)
        ? qOutgoingSwapRequests.data.data
        : [],
    [qOutgoingSwapRequests.data],
  );
  const urgentRequestsData = qUrgentRequests.data?.data;
  const urgentRequests: IStaffUrgentRequestItem[] = Array.isArray(
    urgentRequestsData,
  )
    ? urgentRequestsData
    : EMPTY_URGENT_REQUESTS;

  useEffect(() => {
    if (!focusUrgentRequestId || !urgentRequests.length) return;
    const timer = window.setTimeout(() => {
      document
        .getElementById(`urgent-request-card-${focusUrgentRequestId}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 160);
    return () => window.clearTimeout(timer);
  }, [focusUrgentRequestId, urgentRequests.length]);

  const groupedByDate = useMemo(() => {
    const map = new Map<string, IStaffScheduleItem[]>();
    myScheduleItems.forEach((item) => {
      const current = map.get(item.workDate) ?? [];
      current.push(item);
      current.sort((left, right) =>
        String(left.shift.startTime).localeCompare(String(right.shift.startTime)),
      );
      map.set(item.workDate, current);
    });
    return map;
  }, [myScheduleItems]);

  const cinemaRows = useMemo(() => {
    const staffs = uniqueStaffFromSchedules(cinemaScheduleItems).map((item) => ({
      id: item.id,
      avatarUrl: item.avatarUrl ?? item.avatar ?? null,
      cinemaId: item.cinemaId ?? null,
      fullName: item.fullName,
      position: item.position ?? item.roleName ?? null,
      roleName: item.roleName ?? null,
      cinemaName: null,
    }));
    return sortByName(staffs);
  }, [cinemaScheduleItems]);

  const cinemaSchedulesByCell = useMemo(
    () => groupSchedulesByCell(cinemaScheduleItems),
    [cinemaScheduleItems],
  );

  const selectedCinemaDayEntries = useMemo(() => {
    return cinemaScheduleItems
      .filter((item) => item.workDate === effectiveSelectedDate)
      .sort((left, right) => {
        const byStart = String(left.shift.startTime).localeCompare(
          String(right.shift.startTime),
        );
        if (byStart !== 0) return byStart;
        return String(left.staff.fullName).localeCompare(
          String(right.staff.fullName),
          "vi",
        );
      });
  }, [cinemaScheduleItems, effectiveSelectedDate]);

  const effectiveSelectedShiftId = Number(selectedShiftId || shifts[0]?.id || 0);
  const selectedDayEntries = groupedByDate.get(effectiveSelectedDate) ?? [];

  const incomingPendingCount = useMemo(
    () =>
      incomingSwapRequests.filter(
        (item) => item.status === SwapRequestStatus.PENDING_STAFF_RESPONSE,
      ).length,
    [incomingSwapRequests],
  );
  const outgoingPendingCount = useMemo(
    () =>
      outgoingSwapRequests.filter(
        (item) =>
          item.status === SwapRequestStatus.PENDING_STAFF_RESPONSE ||
          item.status === SwapRequestStatus.PENDING_ADMIN_APPROVAL,
      ).length,
    [outgoingSwapRequests],
  );

  const requestMutation = useMutation({
    mutationFn: (payload?: { shiftId: number; workDate: string }) =>
      Schedule.upsert({
        shiftId: payload?.shiftId ?? effectiveSelectedShiftId,
        workDate: payload?.workDate ?? effectiveSelectedDate,
        status: ScheduleStatus.ASSIGNED,
      }).then((response) => response.data),
    onMutate: (payload) => {
      const targetShift = payload?.shiftId ?? effectiveSelectedShiftId;
      const targetDate = payload?.workDate ?? effectiveSelectedDate;
      setPendingCellKey(`${targetDate}__${targetShift}`);
    },
    onSuccess: (response) => {
      n.success(response.message || "Đã tích đăng ký ca làm, chờ manager duyệt.");
      queryClient.invalidateQueries({ queryKey: [Schedule.queryKeys.mySchedule] });
      queryClient.invalidateQueries({
        queryKey: [Schedule.queryKeys.cinemaSchedule],
      });
    },
    onError: (error) => {
      n.error(getErrorMessage(error));
    },
    onSettled: () => {
      setPendingCellKey(null);
    },
  });

  const deleteScheduleMutation = useMutation({
    mutationFn: (scheduleId: number) =>
      Schedule.deleteSchedule(scheduleId).then((response) => response.data),
    onSuccess: (response) => {
      n.success(response.message || "Đã hủy tích đăng ký ca.");
      queryClient.invalidateQueries({ queryKey: [Schedule.queryKeys.mySchedule] });
      queryClient.invalidateQueries({
        queryKey: [Schedule.queryKeys.cinemaSchedule],
      });
      queryClient.invalidateQueries({
        queryKey: [Schedule.queryKeys.urgentRequests],
      });
    },
    onError: (error) => {
      n.error(getErrorMessage(error));
    },
  });

  const createUrgentRequestMutation = useMutation({
    mutationFn: () =>
      Schedule.createUrgentRequest({
        scheduleId: Number(urgentModalSchedule?.id || 0),
        type: urgentRequestType,
        reason: urgentReason.trim(),
        expectedArrivalTime:
          urgentRequestType === UrgentRequestType.LATE_ARRIVAL
            ? expectedArrivalTime || null
            : null,
      }).then((response) => response.data),
    onSuccess: (response) => {
      n.success(response.message || "Đã gửi yêu cầu khẩn.");
      setUrgentModalSchedule(null);
      setUrgentReason("");
      setExpectedArrivalTime("");
      setUrgentRequestType(UrgentRequestType.EMERGENCY_LEAVE);
      queryClient.invalidateQueries({ queryKey: [Schedule.queryKeys.mySchedule] });
      queryClient.invalidateQueries({
        queryKey: [Schedule.queryKeys.cinemaSchedule],
      });
      queryClient.invalidateQueries({
        queryKey: [Schedule.queryKeys.urgentRequests],
      });
    },
    onError: (error) => {
      n.error(getErrorMessage(error));
    },
  });

  const displayStaff = myScheduleItems[0]?.staff;
  const staffPosition = getPositionLabel(displayStaff?.position || role);
  const isRegistrationWindowLoading =
    isRequestMode && qRegistrationWindow.isLoading;
  const canRegisterToday = registrationWindow?.staffCanRegisterNow ?? false;
  const isRegistrationForceOpen = Boolean(registrationWindow?.forceOpen);

  const canSubmit =
    isRequestMode &&
    canRegisterToday &&
    effectiveSelectedDate >= registrationStart &&
    effectiveSelectedDate <= registrationEnd &&
    effectiveSelectedShiftId > 0;

  const orderedUrgentRequests = useMemo(() => {
    const toTimestamp = (item: IStaffUrgentRequestItem) => {
      const value = item.updatedAt || item.createdAt || item.workDate;
      return value ? new Date(value).getTime() : 0;
    };
    return [...urgentRequests].sort((left, right) => {
      const leftFocused = Number(left.id === focusUrgentRequestId);
      const rightFocused = Number(right.id === focusUrgentRequestId);
      if (leftFocused !== rightFocused) return rightFocused - leftFocused;
      return toTimestamp(right) - toTimestamp(left);
    });
  }, [focusUrgentRequestId, urgentRequests]);

  const requestDeleteSchedule = (item: IStaffScheduleItem) => {
    n.confirm(
      `Hủy đăng ký ca ${item.shift.name} vào ${formatDateLong(item.workDate)}?`,
      {
        title: "Hủy đăng ký ca",
        confirmText: "Hủy đăng ký",
        cancelText: "Quay lại",
        onConfirm: () => deleteScheduleMutation.mutate(item.id),
      },
    );
  };

  const openUrgentModal = (
    item: IStaffScheduleItem,
    type: UrgentRequestType,
  ) => {
    setUrgentModalSchedule(item);
    setUrgentRequestType(type);
    setUrgentReason("");
    setExpectedArrivalTime("");
  };

  const canQuickDeleteSchedule = (item: IStaffScheduleItem) =>
    Number(item.staff.id) === Number(currentStaffId || 0) &&
    item.status !== ScheduleStatus.CONFIRMED &&
    canWriteShiftSchedule(item.workDate, item.shift, now);

  const canCreateUrgentRequestForSchedule = (item: IStaffScheduleItem) =>
    Number(item.staff.id) === Number(currentStaffId || 0) &&
    item.status === ScheduleStatus.CONFIRMED &&
    canCreateUrgentShiftRequest(item.workDate, item.shift, now);

  const canSubmitUrgentRequest =
    urgentModalSchedule != null &&
    urgentReason.trim().length > 0 &&
    (urgentRequestType !== UrgentRequestType.LATE_ARRIVAL ||
      expectedArrivalTime.length > 0) &&
    !createUrgentRequestMutation.isPending;

  const renderScheduleActions = (item: IStaffScheduleItem) => {
    const actions: React.ReactNode[] = [];

    if (canQuickDeleteSchedule(item)) {
      actions.push(
        <button
          key={`delete-${item.id}`}
          type="button"
          disabled={deleteScheduleMutation.isPending}
          onClick={() => requestDeleteSchedule(item)}
          className="inline-flex items-center gap-1 rounded-[5px] border border-[var(--cz-danger)]/40 bg-[var(--cz-danger-soft)] px-2.5 py-1 text-[11px] font-bold text-[var(--cz-danger)] transition hover:opacity-85 disabled:opacity-45"
        >
          <Trash2 size={12} />
          Xóa nhanh
        </button>,
      );
    }

    if (canCreateUrgentRequestForSchedule(item)) {
      actions.push(
        <button
          key={`urgent-leave-${item.id}`}
          type="button"
          onClick={() => openUrgentModal(item, UrgentRequestType.EMERGENCY_LEAVE)}
          className="inline-flex items-center gap-1 rounded-[5px] border border-[var(--cz-accent)] bg-[var(--cz-accent)] px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-[var(--cz-accent-hover)]"
        >
          <AlertTriangle size={12} />
          Hủy khẩn
        </button>,
      );
      actions.push(
        <button
          key={`late-${item.id}`}
          type="button"
          onClick={() => openUrgentModal(item, UrgentRequestType.LATE_ARRIVAL)}
          className="inline-flex items-center gap-1 rounded-[5px] border border-[var(--cz-border-strong)] bg-[var(--cz-window)] px-2.5 py-1 text-[11px] font-bold text-[var(--cz-text)] transition hover:border-[var(--cz-accent)]"
        >
          <Clock size={12} />
          Xin đi muộn
        </button>,
      );
    }

    return actions.length ? actions : undefined;
  };

  const handleRequestWeekChange = (nextOffset: number) => {
    const safeOffset = Math.min(
      STAFF_REQUEST_MAX_WEEK_OFFSET,
      Math.max(STAFF_REQUEST_MIN_WEEK_OFFSET, nextOffset),
    );
    const nextWeekDays = getWeekDays(safeOffset);
    setRequestWeekOffset(safeOffset);
    setSelectedDate(nextWeekDays[0]?.iso ?? todayIso);
  };

  const handleViewDateChange = (value: string) => {
    if (!value) return;
    const baseMonday = startOfWeek(new Date());
    const targetMonday = startOfWeek(fromIsoDate(value));
    const diffInWeeks = Math.round(
      (targetMonday.getTime() - baseMonday.getTime()) / (7 * 24 * 60 * 60 * 1000),
    );
    setViewWeekOffset(diffInWeeks);
    setSelectedDate(value);
  };

  const handleViewWeekChange = (nextOffset: number) => {
    const nextWeekDays = getWeekDays(nextOffset);
    setViewWeekOffset(nextOffset);
    setSelectedDate(nextOffset === 0 ? todayIso : nextWeekDays[0]?.iso ?? todayIso);
  };

  const activeError = isRequestMode
    ? qRegistrationWindow.isError
      ? getErrorMessage(qRegistrationWindow.error)
      : qShifts.isError
        ? getErrorMessage(qShifts.error)
        : qMySchedule.isError
          ? getErrorMessage(qMySchedule.error)
          : qIncomingSwapRequests.isError
            ? getErrorMessage(qIncomingSwapRequests.error)
            : qOutgoingSwapRequests.isError
              ? getErrorMessage(qOutgoingSwapRequests.error)
              : qUrgentRequests.isError
                ? getErrorMessage(qUrgentRequests.error)
                : ""
    : qCinemaSchedule.isError
      ? getErrorMessage(qCinemaSchedule.error)
      : qUrgentRequests.isError
        ? getErrorMessage(qUrgentRequests.error)
        : "";

  if (loading) {
    return (
      <AdminSection>
        <AdminSectionBlock noBorder>
          <div className="py-6 text-sm font-medium text-[var(--cz-text-muted)]">
            Đang tải lịch làm...
          </div>
        </AdminSectionBlock>
      </AdminSection>
    );
  }

  if (!isStaff) {
    return (
      <AdminSection>
        <AdminSectionBlock noBorder>
          <div className="rounded-[6px] border border-[var(--cz-warning)]/40 bg-[var(--cz-warning-soft)] px-4 py-3 text-sm font-semibold text-[var(--cz-warning)]">
            Trang này chỉ dành cho tài khoản STAFF.
          </div>
        </AdminSectionBlock>
      </AdminSection>
    );
  }

  return (
    <AdminSection>
      <AppConfirmDialog {...n.confirmDialogProps} />

      {/* Header + Tabs */}
      <AdminSectionBlock>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-[4px] bg-[var(--cz-accent-soft)] px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[var(--cz-accent)]">
                {staffPosition}
              </span>
              <span className="font-mono text-xs font-semibold text-[var(--cz-text-muted)]">
                {activeWeekLabel}
              </span>
            </div>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[var(--cz-text)]">
              {isRequestMode ? "Đăng ký lịch tuần sau" : "Lịch làm rạp"}
            </h1>
          </div>

          <StaffSelfTabs active={mode} />
        </div>

        {/* Sub-toolbar: week switcher + KPI pills */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--cz-border)] pt-3.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {isRequestMode ? (
              <button
                type="button"
                onClick={() =>
                  handleRequestWeekChange(STAFF_REQUEST_MIN_WEEK_OFFSET)
                }
                className={btnPrimary}
              >
                Tuần sau ({activeWeekLabel})
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleViewWeekChange(viewWeekOffset - 1)}
                  className={btnSecondary}
                >
                  Tuần trước
                </button>
                <button
                  type="button"
                  onClick={() => handleViewWeekChange(0)}
                  className={btnPrimary}
                >
                  Tuần này
                </button>
                <button
                  type="button"
                  onClick={() => handleViewWeekChange(viewWeekOffset + 1)}
                  className={btnSecondary}
                >
                  Tuần sau
                </button>
              </>
            )}
          </div>
        </div>

        {activeError ? (
          <div className="mt-3 rounded-[6px] border border-[var(--cz-danger)]/40 bg-[var(--cz-danger-soft)] px-3.5 py-2.5 text-xs font-semibold text-[var(--cz-danger)]">
            {activeError}
          </div>
        ) : null}

        {isRequestMode && !isRegistrationWindowLoading && isRegistrationForceOpen ? (
          <div className="mt-3 rounded-[6px] border border-[var(--cz-success)]/40 bg-[var(--cz-success-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--cz-success)]">
            Admin đang mở đăng ký ngay. Nhấn trực tiếp vào ô trong bảng để tích đăng ký ca cho tuần sau.
          </div>
        ) : isRequestMode && !isRegistrationWindowLoading && !canRegisterToday ? (
          <div className="mt-3 rounded-[6px] border border-[var(--cz-warning)]/40 bg-[var(--cz-warning-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--cz-warning)]">
            Cổng đăng ký hiện đang đóng — chỉ mở vào thứ 7, chủ nhật (hoặc khi Admin mở thủ công).
          </div>
        ) : null}
      </AdminSectionBlock>

      {/* Main Content */}
      <AdminSectionBlock>
        {isRequestMode ? (
          <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
            <ShiftTickRegistrationTable
              weekDays={requestWeekDays}
              shifts={shifts}
              scheduleItems={myScheduleItems}
              selectedDate={effectiveSelectedDate}
              selectedShiftId={effectiveSelectedShiftId}
              canRegisterToday={canRegisterToday}
              pendingCellKey={pendingCellKey}
              now={now}
              onSelectCell={(dateIso, shiftId) => {
                setSelectedDate(dateIso);
                if (shiftId > 0) setSelectedShiftId(shiftId);
              }}
              onToggleRegister={(dateIso, shiftId) =>
                requestMutation.mutate({ shiftId, workDate: dateIso })
              }
              onRequestDelete={requestDeleteSchedule}
            />

            {/* Side Panel: Manual form + Selected Day Detail */}
            <aside className="h-fit space-y-4 rounded-[8px] border border-[var(--cz-border)] bg-[var(--cz-elevated)]/40 p-4">
              <div className="border-b border-[var(--cz-border)] pb-2.5 text-xs font-extrabold uppercase tracking-wider text-[var(--cz-text)]">
                Đăng ký nhanh & Chi tiết ngày
              </div>

              <div className="space-y-3">
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[var(--cz-text-muted)]">
                    Ngày làm
                  </label>
                  <input
                    type="date"
                    min={registrationStart}
                    max={registrationEnd}
                    disabled={!canRegisterToday}
                    value={effectiveSelectedDate}
                    onChange={(event) => setSelectedDate(event.target.value)}
                    className={fieldClass}
                  />
                  <div className="mt-1 text-xs font-semibold text-[var(--cz-text-muted)]">
                    {formatDateLong(effectiveSelectedDate)}
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[var(--cz-text-muted)]">
                    Ca làm
                  </label>
                  <div className="grid gap-1.5">
                    {shifts.map((shift) => {
                      const active = Number(shift.id) === effectiveSelectedShiftId;
                      return (
                        <button
                          key={shift.id}
                          type="button"
                          disabled={!canRegisterToday}
                          onClick={() => setSelectedShiftId(Number(shift.id))}
                          className={`flex items-center justify-between rounded-[6px] border px-3 py-2 text-left transition ${
                            active
                              ? "border-[var(--cz-accent)] bg-[var(--cz-accent)] text-white"
                              : "border-[var(--cz-border)] bg-[var(--cz-window)] text-[var(--cz-text)] hover:border-[var(--cz-accent)]"
                          } disabled:cursor-not-allowed disabled:opacity-50`}
                        >
                          <span className="text-xs font-bold">{shift.name}</span>
                          <span
                            className={`font-mono text-[11px] ${
                              active ? "text-white/90" : "text-[var(--cz-text-muted)]"
                            }`}
                          >
                            {formatShiftRange(shift)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!canSubmit || requestMutation.isPending}
                  onClick={() => requestMutation.mutate(undefined)}
                  className={`${btnPrimary} h-10 w-full`}
                >
                  {requestMutation.isPending ? "Đang gửi..." : "Gửi đăng ký ca"}
                </button>
              </div>

              <div className="border-t border-[var(--cz-border)] pt-3.5">
                <div className="mb-2 text-xs font-extrabold uppercase tracking-wider text-[var(--cz-text-muted)]">
                  Ca đã đăng ký trong ngày
                </div>
                <div className="space-y-2">
                  {selectedDayEntries.length ? (
                    selectedDayEntries.map((item) => (
                      <ShiftCard
                        key={item.id}
                        item={item}
                        now={now}
                        actions={renderScheduleActions(item)}
                      />
                    ))
                  ) : (
                    <div className="rounded-[6px] border border-dashed border-[var(--cz-border-strong)] bg-[var(--cz-window)] px-3 py-3 text-center text-xs text-[var(--cz-text-muted)]">
                      Chưa có ca nào trong ngày này.
                    </div>
                  )}
                </div>
              </div>
            </aside>
          </div>
        ) : (
          <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
            <StaffScheduleThisWeek
              weekDays={viewWeekDays}
              rows={cinemaRows}
              schedules={cinemaScheduleItems}
              schedulesByCell={cinemaSchedulesByCell}
              emptyTitle="Chưa có lịch làm trong rạp"
              emptyDescription=""
              interactive={false}
              highlightStaffId={currentStaffId}
              onOpenCell={() => undefined}
            />

            <aside className="h-fit space-y-4 rounded-[8px] border border-[var(--cz-border)] bg-[var(--cz-elevated)]/40 p-4">
              <div className="border-b border-[var(--cz-border)] pb-2.5 text-xs font-extrabold uppercase tracking-wider text-[var(--cz-text)]">
                Ca trong ngày
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[var(--cz-text-muted)]">
                  Chọn ngày
                </label>
                <input
                  type="date"
                  value={effectiveSelectedDate}
                  onChange={(event) => handleViewDateChange(event.target.value)}
                  className={fieldClass}
                />
                <div className="mt-1 text-xs font-semibold text-[var(--cz-text-muted)]">
                  {formatDateLong(effectiveSelectedDate)}
                </div>
              </div>

              <div className="space-y-2 border-t border-[var(--cz-border)] pt-3">
                {selectedCinemaDayEntries.length ? (
                  selectedCinemaDayEntries.map((item) => (
                    <ShiftCard
                      key={item.id}
                      item={item}
                      showStaff
                      highlight={
                        Number(currentStaffId || 0) > 0 &&
                        Number(item.staff.id) === Number(currentStaffId)
                      }
                      now={now}
                      actions={renderScheduleActions(item)}
                    />
                  ))
                ) : (
                  <div className="rounded-[6px] border border-dashed border-[var(--cz-border-strong)] bg-[var(--cz-window)] px-3 py-4 text-center text-xs text-[var(--cz-text-muted)]">
                    Chưa có ca trong ngày.
                  </div>
                )}
              </div>
            </aside>
          </div>
        )}
      </AdminSectionBlock>

      {/* Swap shortcut bar (Request mode) */}
      {isRequestMode && (
        <AdminSectionBlock>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <IconSwapShift size={26} className="shrink-0" />
              <div>
                <div className="text-sm font-extrabold text-[var(--cz-text)]">
                  Nhờ làm thay
                </div>
                <div className="text-xs text-[var(--cz-text-muted)]">
                  {incomingPendingCount} chờ phản hồi · {outgoingPendingCount} đã gửi
                </div>
              </div>
            </div>

            <Link href="/admin/staff-schedules/my/swaps" className={btnPrimary}>
              Mở nhờ làm thay
            </Link>
          </div>
        </AdminSectionBlock>
      )}

      {/* Urgent & Late Requests */}
      <AdminSectionBlock noBorder>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-extrabold text-[var(--cz-text)]">
            Xin nghỉ khẩn & xin đi muộn
          </h2>
          <span className="text-xs text-[var(--cz-text-muted)]">
            Chọn trực tiếp ca hôm nay để gửi yêu cầu xin nghỉ hoặc đi muộn.
          </span>
        </div>

        <div className="space-y-2.5">
          {orderedUrgentRequests.length ? (
            orderedUrgentRequests.map((item) => (
              <UrgentRequestCard
                key={item.id}
                item={item}
                highlight={Number(item.id) === focusUrgentRequestId}
              />
            ))
          ) : (
            <div className="rounded-[6px] border border-dashed border-[var(--cz-border-strong)] bg-[var(--cz-elevated)]/40 px-4 py-4 text-center text-xs text-[var(--cz-text-muted)]">
              Chưa có yêu cầu khẩn hoặc xin đi muộn.
            </div>
          )}
        </div>
      </AdminSectionBlock>

      {/* Urgent Modal */}
      <Modal
        open={urgentModalSchedule != null}
        onClose={() => {
          if (createUrgentRequestMutation.isPending) return;
          setUrgentModalSchedule(null);
        }}
        closeAfterTransition
        slots={{ backdrop: Backdrop }}
        slotProps={{
          backdrop: {
            timeout: 200,
            className: "bg-black/60 backdrop-blur-[2px]",
          },
        }}
      >
        <div className="flex min-h-full items-center justify-center p-4">
          <div className="w-full max-w-md overflow-hidden rounded-[8px] border border-[var(--cz-border)] bg-[var(--cz-window)] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--cz-border)] px-4 py-3.5">
              <div className="text-base font-extrabold text-[var(--cz-text)]">
                {urgentRequestType === UrgentRequestType.LATE_ARRIVAL
                  ? "Xin đi muộn"
                  : "Xin nghỉ khẩn"}
              </div>

              <button
                type="button"
                onClick={() => {
                  if (createUrgentRequestMutation.isPending) return;
                  setUrgentModalSchedule(null);
                }}
                aria-label="Đóng"
                className="inline-flex h-7 w-7 items-center justify-center rounded-[6px] border border-[var(--cz-border)] bg-[var(--cz-elevated)] text-[var(--cz-text)] hover:border-[var(--cz-accent)]"
              >
                <X size={15} />
              </button>
            </div>

            <div className="space-y-3.5 p-4">
              <div className="grid grid-cols-2 gap-1.5 rounded-[6px] border border-[var(--cz-border)] bg-[var(--cz-elevated)] p-1">
                <button
                  type="button"
                  onClick={() =>
                    setUrgentRequestType(UrgentRequestType.EMERGENCY_LEAVE)
                  }
                  className={`rounded-[5px] px-3 py-2 text-xs font-bold transition ${
                    urgentRequestType === UrgentRequestType.EMERGENCY_LEAVE
                      ? "bg-[var(--cz-accent)] text-white"
                      : "text-[var(--cz-text-muted)] hover:text-[var(--cz-text)]"
                  }`}
                >
                  Xin nghỉ khẩn
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setUrgentRequestType(UrgentRequestType.LATE_ARRIVAL)
                  }
                  className={`rounded-[5px] px-3 py-2 text-xs font-bold transition ${
                    urgentRequestType === UrgentRequestType.LATE_ARRIVAL
                      ? "bg-[var(--cz-accent)] text-white"
                      : "text-[var(--cz-text-muted)] hover:text-[var(--cz-text)]"
                  }`}
                >
                  Xin đi muộn
                </button>
              </div>

              <div className="rounded-[6px] border border-[var(--cz-border)] bg-[var(--cz-elevated)]/70 px-3 py-2 text-xs">
                <span className="font-bold text-[var(--cz-text)]">
                  {urgentModalSchedule?.shift.name || "-"}
                </span>
                <span className="text-[var(--cz-text-muted)]">
                  {urgentModalSchedule
                    ? ` · ${formatDateLong(urgentModalSchedule.workDate)} · ${formatShiftRange(urgentModalSchedule.shift)}`
                    : ""}
                </span>
              </div>

              {urgentRequestType === UrgentRequestType.LATE_ARRIVAL ? (
                <div>
                  <label className="mb-1 block text-xs font-bold text-[var(--cz-text-muted)]">
                    Giờ dự kiến có mặt
                  </label>
                  <input
                    type="time"
                    value={expectedArrivalTime}
                    onChange={(event) => setExpectedArrivalTime(event.target.value)}
                    className={fieldClass}
                  />
                </div>
              ) : null}

              <div>
                <label className="mb-1 block text-xs font-bold text-[var(--cz-text-muted)]">
                  Lý do
                </label>
                <textarea
                  rows={3}
                  value={urgentReason}
                  onChange={(event) => setUrgentReason(event.target.value)}
                  placeholder={
                    urgentRequestType === UrgentRequestType.LATE_ARRIVAL
                      ? "Ví dụ: kẹt xe, mưa lớn..."
                      : "Nhập ngắn gọn lý do xin nghỉ..."
                  }
                  className="w-full rounded-[6px] border border-[var(--cz-border-strong)] bg-[var(--cz-elevated)] p-2.5 text-sm text-[var(--cz-text)] outline-none focus:border-[var(--cz-brand-blue)]"
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-[var(--cz-border)] pt-3">
                <button
                  type="button"
                  onClick={() => {
                    if (createUrgentRequestMutation.isPending) return;
                    setUrgentModalSchedule(null);
                  }}
                  className={btnSecondary}
                >
                  Đóng
                </button>
                <button
                  type="button"
                  disabled={!canSubmitUrgentRequest}
                  onClick={() => createUrgentRequestMutation.mutate()}
                  className={btnPrimary}
                >
                  {createUrgentRequestMutation.isPending
                    ? "Đang gửi..."
                    : "Gửi yêu cầu"}
                </button>
              </div>
            </div>
          </div>
        </div>
      </Modal>
    </AdminSection>
  );
}

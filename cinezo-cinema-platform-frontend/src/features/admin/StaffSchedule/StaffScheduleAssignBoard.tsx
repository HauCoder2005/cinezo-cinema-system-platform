"use client";
/* eslint-disable @next/next/no-img-element */

import React, { useEffect, useMemo, useState } from "react";
import {
  type CollisionDetection,
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  TouchSensor,
  pointerWithin,
  rectIntersection,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import {
  AlertTriangle,
  Check,
  GripVertical,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";

import type { ICinema } from "@/types/data/cinema/type";
import type { IStaffScheduleItem } from "@/types/data/staff/schedule/type";
import type { IStaffShiftTemplate } from "@/types/data/staff/type";

import type { StaffScheduleOption } from "./staffScheduleUtils";
import {
  STAFF_SCHEDULE_MAX_ACTIVE_HOURS_PER_DAY,
  STAFF_SCHEDULE_MAX_ACTIVE_SHIFTS_PER_DAY,
  createCellKey,
  formatShiftRange,
  getCinemaNameById,
  getInitials,
  getPositionLabel,
  isShiftActiveAt,
  isTodayIso,
  normalizeNumber,
  resolveMediaUrl,
  summarizeCellLoad,
  type WeekDay,
} from "./staffScheduleUtils";
import { staffScheduleSurface } from "./staffScheduleTheme";

interface StaffScheduleAssignBoardProps {
  weekDays: WeekDay[];
  rows: StaffScheduleOption[];
  schedules: IStaffScheduleItem[];
  schedulesByCell: Map<string, IStaffScheduleItem[]>;
  shifts: IStaffShiftTemplate[];
  cinemas?: ICinema[];
  emptyTitle?: string;
  emptyDescription?: string;
  onOpenCell: (
    _staff: StaffScheduleOption,
    _workDate: string,
    _schedule?: IStaffScheduleItem | null,
  ) => void | undefined;
  onQuickAssign: (
    _staff: StaffScheduleOption,
    _workDate: string,
    _shiftId: number,
  ) => void;
  onOpenCreateShift: () => void;
  onEditShift: (_shift: IStaffShiftTemplate) => void;
  onDeleteShift: (_shift: IStaffShiftTemplate) => void;
  quickAssignPending?: boolean;
  shiftTemplatePending?: boolean;
}

function buildCellId(staffId: number, workDate: string) {
  return `staff-cell:${staffId}:${workDate}`;
}

function parseCellId(value: string) {
  const match = String(value).match(/^staff-cell:(\d+):(\d{4}-\d{2}-\d{2})$/);
  if (!match) return null;
  return {
    staffId: Number(match[1]),
    workDate: match[2],
  };
}

function formatHourLabel(value: number) {
  return `${Number.isInteger(value) ? value : Number(value.toFixed(1))}h`;
}

function DraggableShiftCard({
  shift,
  selected = false,
  onSelect,
  onEdit,
  onDelete,
  disabled = false,
}: {
  shift: IStaffShiftTemplate;
  selected?: boolean;
  onSelect: (_shiftId: number) => void;
  onEdit: (_shift: IStaffShiftTemplate) => void;
  onDelete: (_shift: IStaffShiftTemplate) => void;
  disabled?: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({
      id: `shift-template:${shift.id}`,
      disabled,
      data: {
        type: "shift-template",
        shiftId: shift.id,
      },
    });

  const style = {
    transform: CSS.Translate.toString(transform),
    opacity: isDragging ? 0.45 : 1,
    cursor: disabled ? "not-allowed" : "grab",
    touchAction: disabled ? "auto" : "none",
  } as React.CSSProperties;

  const stopCardAction = (event: React.SyntheticEvent) => {
    event.preventDefault();
    event.stopPropagation();
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      onClick={() => {
        if (!disabled) onSelect(shift.id);
      }}
      className={`flex items-center justify-between gap-2 rounded-[6px] border px-3 py-2.5 transition ${
        selected
          ? "border-[var(--cz-accent)] bg-[var(--cz-accent-soft)] text-[var(--cz-text)]"
          : disabled
            ? "border-[var(--cz-border)] bg-[var(--cz-subtle)] text-[var(--cz-text-subtle)] opacity-60"
            : "border-[var(--cz-border-strong)] bg-[var(--cz-elevated)] text-[var(--cz-text)] hover:border-[var(--cz-accent)]"
      }`}
      {...attributes}
      {...listeners}
    >
      <div className="flex min-w-0 items-center gap-2">
        <span
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-[5px] border ${
            selected
              ? "border-[var(--cz-accent)] bg-[var(--cz-accent)] text-white"
              : "border-[var(--cz-border)] bg-[var(--cz-window)] text-[var(--cz-accent)]"
          }`}
        >
          <GripVertical size={14} />
        </span>
        <div className="min-w-0">
          <div className="truncate text-xs font-extrabold">{shift.name}</div>
          <div className="font-mono text-[11px] text-[var(--cz-text-muted)]">
            {formatShiftRange(shift)}
          </div>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          disabled={disabled}
          onPointerDown={stopCardAction}
          onClick={(event) => {
            stopCardAction(event);
            onEdit(shift);
          }}
          className="flex h-7 w-7 items-center justify-center rounded-[5px] border border-[var(--cz-border)] bg-[var(--cz-window)] text-[var(--cz-text-muted)] transition hover:border-[var(--cz-accent)] hover:text-[var(--cz-text)] disabled:opacity-45"
          title="Sửa ca mẫu"
          aria-label="Sửa ca"
        >
          <Pencil size={12} />
        </button>
        <button
          type="button"
          disabled={disabled}
          onPointerDown={stopCardAction}
          onClick={(event) => {
            stopCardAction(event);
            onDelete(shift);
          }}
          className="flex h-7 w-7 items-center justify-center rounded-[5px] border border-[var(--cz-danger)]/35 bg-[var(--cz-danger-soft)] text-[var(--cz-danger)] transition hover:opacity-85 disabled:opacity-45"
          title="Xóa ca mẫu"
          aria-label="Xóa ca"
        >
          <Trash2 size={12} />
        </button>
      </div>
    </div>
  );
}

function DroppableExcelCell({
  id,
  isOverloaded,
  isToday,
  children,
}: {
  id: string;
  isOverloaded?: boolean;
  isToday?: boolean;
  children: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id });

  return (
    <td
      ref={setNodeRef}
      className={`relative border-r border-[var(--cz-border)] p-1.5 align-top transition last:border-r-0 ${
        isOver
          ? "bg-[var(--cz-accent-soft)] ring-2 ring-inset ring-[var(--cz-accent)]"
          : isOverloaded
            ? "bg-[var(--cz-warning-soft)]/60"
            : isToday
              ? "bg-[var(--cz-accent-soft)]/25"
              : "bg-[var(--cz-window)]"
      }`}
    >
      {children}

      {isOver ? (
        <div className="pointer-events-none absolute inset-1 z-10 flex items-center justify-center rounded-[5px] border-2 border-dashed border-[var(--cz-accent)] bg-[var(--cz-window)]/85 backdrop-blur-[1px]">
          <span className="rounded-[4px] bg-[var(--cz-accent)] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-white">
            Thả ca vào đây
          </span>
        </div>
      ) : null}
    </td>
  );
}

function ShiftOverlayCard({ shift }: { shift: IStaffShiftTemplate }) {
  return (
    <div className="w-[210px] rounded-[6px] border border-[var(--cz-accent)] bg-[var(--cz-window)] px-3 py-2.5 shadow-xl">
      <div className="flex items-center gap-2">
        <span className="flex h-7 w-7 items-center justify-center rounded-[5px] bg-[var(--cz-accent)] text-white">
          <GripVertical size={14} />
        </span>
        <div>
          <div className="text-xs font-extrabold text-[var(--cz-text)]">
            {shift.name}
          </div>
          <div className="font-mono text-[11px] text-[var(--cz-text-muted)]">
            {formatShiftRange(shift)}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function StaffScheduleAssignBoard({
  weekDays,
  rows,
  schedules,
  schedulesByCell,
  shifts,
  cinemas = [],
  emptyTitle = "Không có nhân viên",
  emptyDescription = "",
  onOpenCell,
  onQuickAssign,
  onOpenCreateShift,
  quickAssignPending = false,
  onEditShift,
  onDeleteShift,
  shiftTemplatePending = false,
}: StaffScheduleAssignBoardProps) {
  const [activeShiftId, setActiveShiftId] = useState<number | null>(null);
  const [selectedTemplateShiftId, setSelectedTemplateShiftId] = useState<
    number | null
  >(null);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 60 * 1000);
    return () => window.clearInterval(timer);
  }, []);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 120, tolerance: 8 },
    }),
  );

  const collisionDetectionStrategy: CollisionDetection = (args) => {
    const pointerCollisions = pointerWithin(args);
    if (pointerCollisions.length) return pointerCollisions;
    return rectIntersection(args);
  };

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

  const activeShift =
    shifts.find((item) => Number(item.id) === Number(activeShiftId || 0)) ??
    null;
  const selectedTemplateShift =
    shifts.find(
      (item) => Number(item.id) === Number(selectedTemplateShiftId || 0),
    ) ?? null;

  const handleDragStart = (event: DragStartEvent) => {
    const nextShiftId = Number(event.active.data.current?.shiftId || 0);
    setActiveShiftId(nextShiftId > 0 ? nextShiftId : null);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const shiftId = Number(event.active.data.current?.shiftId || 0);
    const parsed = event.over?.id ? parseCellId(String(event.over.id)) : null;

    setActiveShiftId(null);
    if (!parsed || shiftId <= 0) return;

    const matchedStaff =
      rows.find((item) => Number(item.id) === Number(parsed.staffId)) ?? null;
    if (!matchedStaff) return;

    onQuickAssign(matchedStaff, parsed.workDate, shiftId);
  };

  if (!rows.length) {
    return (
      <div className={`${staffScheduleSurface} px-6 py-12 text-center`}>
        <h3 className="text-base font-extrabold text-[var(--cz-text)]">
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
    <div className="min-w-0 space-y-3.5">
      {/* Compact Draggable Shift Templates Bar */}
      <section className={`${staffScheduleSurface} p-3.5`}>
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--cz-text)]">
              Ca mẫu (kéo thả vào bảng hoặc bấm chọn)
            </span>
            {selectedTemplateShift ? (
              <span className="rounded-[4px] border border-[var(--cz-accent)]/40 bg-[var(--cz-accent-soft)] px-2 py-0.5 text-[11px] font-bold text-[var(--cz-accent)]">
                Đang chọn: {selectedTemplateShift.name} (
                {formatShiftRange(selectedTemplateShift)})
              </span>
            ) : null}
          </div>

          <button
            type="button"
            onClick={onOpenCreateShift}
            className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--cz-accent)] bg-[var(--cz-accent)] px-2.5 py-1.5 text-xs font-bold text-white transition hover:bg-[var(--cz-accent-hover)]"
          >
            <Plus size={14} />
            Thêm ca mẫu
          </button>
        </div>

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {shifts.length ? (
            shifts.map((shift) => (
              <DraggableShiftCard
                key={shift.id}
                shift={shift}
                selected={
                  Number(selectedTemplateShiftId || 0) === Number(shift.id)
                }
                onSelect={(shiftId) =>
                  setSelectedTemplateShiftId((prev) =>
                    prev === shiftId ? null : shiftId,
                  )
                }
                onEdit={onEditShift}
                onDelete={onDeleteShift}
                disabled={quickAssignPending || shiftTemplatePending}
              />
            ))
          ) : (
            <div className="rounded-[6px] border border-dashed border-[var(--cz-border-strong)] px-3 py-3 text-xs text-[var(--cz-text-muted)]">
              Chưa có ca mẫu. Hãy tạo ca mẫu trước khi kéo phân ca.
            </div>
          )}
        </div>
      </section>

      {/* Excel-Style Availability Tick Matrix + Drag & Drop Grid */}
      <div className={`${staffScheduleSurface} overflow-hidden`}>
        {/* Legend Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--cz-border)] bg-[var(--cz-elevated)]/70 px-4 py-2.5">
          <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--cz-text)]">
            Bảng phân ca Excel (tích đăng ký của nhân viên & kéo thả ca)
          </span>
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-[var(--cz-text-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-[4px] bg-[var(--cz-warning)] text-black">
                <Check size={11} strokeWidth={3} />
              </span>
              NV đã tích (nhấn Chốt)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-[4px] bg-[var(--cz-success)] text-white">
                <Check size={11} strokeWidth={3} />
              </span>
              Đã chốt ca
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-4 w-4 rounded-[4px] border border-[var(--cz-border-strong)] bg-[var(--cz-window)]" />
              Trống (kéo ca / bấm gán)
            </span>
          </div>
        </div>

        <DndContext
          sensors={sensors}
          collisionDetection={collisionDetectionStrategy}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
        >
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[1260px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[var(--cz-border)] bg-[var(--cz-elevated)]/40">
                  <th className="sticky left-0 z-20 w-[220px] border-r border-[var(--cz-border)] bg-[var(--cz-window)] px-3.5 py-3 text-[11px] font-extrabold uppercase tracking-wider text-[var(--cz-text-muted)]">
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
                        className={`min-w-[148px] border-r border-[var(--cz-border)] px-2.5 py-2.5 last:border-r-0 ${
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
                            Tích {stat.assigned}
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

                  return (
                    <tr key={staff.id}>
                      {/* Sticky Staff Cell */}
                      <td className="sticky left-0 z-10 border-r border-[var(--cz-border)] bg-[var(--cz-window)] px-3.5 py-2.5 align-top">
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
                            <div className="truncate text-xs font-extrabold text-[var(--cz-text)]">
                              {staff.fullName}
                            </div>
                            <div className="mt-0.5 truncate text-[11px] text-[var(--cz-text-muted)]">
                              {getPositionLabel(staff.position)}
                              {cinemaName ? ` · ${cinemaName}` : ""}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* 7 Day Droppable Excel Cells */}
                      {weekDays.map((day) => {
                        const cellId = buildCellId(staff.id, day.iso);
                        const items =
                          schedulesByCell.get(createCellKey(staff.id, day.iso)) ??
                          [];
                        const activeItems = items.filter(
                          (item) => item.status !== "CANCELLED",
                        );
                        const itemByShiftId = new Map<number, IStaffScheduleItem>();
                        activeItems.forEach((item) => {
                          itemByShiftId.set(Number(item.shift.id), item);
                        });

                        const loadSummary = summarizeCellLoad(items);
                        const isOverloaded =
                          loadSummary.exceedsHourLimit ||
                          loadSummary.exceedsShiftLimit;
                        const isToday = isTodayIso(day.iso, now);

                        // Include any schedule whose shift isn't in current templates
                        const extraItems = activeItems.filter(
                          (item) =>
                            !shifts.some(
                              (s) => Number(s.id) === Number(item.shift.id),
                            ),
                        );

                        return (
                          <DroppableExcelCell
                            key={`${staff.id}-${day.iso}`}
                            id={cellId}
                            isOverloaded={isOverloaded}
                            isToday={isToday}
                          >
                            {/* Cell micro header: load summary + overload warning */}
                            <div className="mb-1.5 flex items-center justify-between gap-1 px-0.5">
                              <span className="font-mono text-[10px] font-semibold text-[var(--cz-text-subtle)]">
                                {loadSummary.activeCount > 0
                                  ? `${loadSummary.activeCount} ca · ${formatHourLabel(loadSummary.activeHours)}`
                                  : "Trống"}
                              </span>
                              {isOverloaded ? (
                                <span
                                  title={`Vượt ngưỡng (${STAFF_SCHEDULE_MAX_ACTIVE_SHIFTS_PER_DAY} ca / ${STAFF_SCHEDULE_MAX_ACTIVE_HOURS_PER_DAY}h)`}
                                  className="inline-flex items-center gap-0.5 rounded-[4px] bg-[var(--cz-warning-soft)] px-1 py-0.5 text-[9px] font-extrabold text-[var(--cz-warning)]"
                                >
                                  <AlertTriangle size={10} />
                                  Quá tải
                                </span>
                              ) : null}
                            </div>

                            {/* Excel shift tick checklist inside cell */}
                            <div className="space-y-1">
                              {shifts.map((shift) => {
                                const existing = itemByShiftId.get(
                                  Number(shift.id),
                                );
                                const isConfirmed =
                                  existing?.status === "CONFIRMED";
                                const isStaffTicked =
                                  existing?.status === "ASSIGNED";
                                const isLive = existing
                                  ? isShiftActiveAt(
                                      existing.workDate,
                                      existing.shift,
                                      now,
                                    )
                                  : false;

                                if (isConfirmed && existing) {
                                  return (
                                    <button
                                      key={shift.id}
                                      type="button"
                                      onClick={() =>
                                        onOpenCell(staff, day.iso, existing)
                                      }
                                      title={`${shift.name} (${formatShiftRange(shift)}) · Đã chốt`}
                                      className={`flex w-full items-center justify-between gap-1.5 rounded-[5px] border px-2 py-1 text-left transition ${
                                        isLive
                                          ? "border-[var(--cz-accent)] bg-[var(--cz-accent-soft)]"
                                          : "border-[var(--cz-success)]/45 bg-[var(--cz-success-soft)] hover:border-[var(--cz-success)]"
                                      }`}
                                    >
                                      <span className="flex min-w-0 items-center gap-1.5">
                                        <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[3px] bg-[var(--cz-success)] text-white">
                                          <Check size={11} strokeWidth={3} />
                                        </span>
                                        <span className="truncate text-[11px] font-bold text-[var(--cz-text)]">
                                          {shift.name}
                                        </span>
                                      </span>
                                      {isLive ? (
                                        <span className="shrink-0 rounded-[3px] bg-[var(--cz-accent)] px-1 py-0.5 text-[9px] font-extrabold uppercase text-white">
                                          Live
                                        </span>
                                      ) : existing.requestedByRole === "STAFF" ? (
                                        <span className="shrink-0 text-[9px] font-bold uppercase text-[var(--cz-success)]">
                                          NV
                                        </span>
                                      ) : null}
                                    </button>
                                  );
                                }

                                if (isStaffTicked && existing) {
                                  return (
                                    <div
                                      key={shift.id}
                                      className="flex w-full items-center justify-between gap-1 rounded-[5px] border border-[var(--cz-warning)]/55 bg-[var(--cz-warning-soft)] px-2 py-1"
                                    >
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onOpenCell(staff, day.iso, existing)
                                        }
                                        title={`NV đã tích đăng ký ${shift.name} (${formatShiftRange(shift)})`}
                                        className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                                      >
                                        <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[3px] bg-[var(--cz-warning)] text-black">
                                          <Check size={11} strokeWidth={3} />
                                        </span>
                                        <span className="truncate text-[11px] font-bold text-[var(--cz-text)]">
                                          {shift.name}
                                        </span>
                                      </button>
                                      <button
                                        type="button"
                                        disabled={quickAssignPending}
                                        onClick={() =>
                                          onQuickAssign(
                                            staff,
                                            day.iso,
                                            Number(shift.id),
                                          )
                                        }
                                        title="Chốt nhanh ca nhân viên đã tích"
                                        className="shrink-0 rounded-[4px] bg-[var(--cz-success)] px-1.5 py-0.5 text-[9px] font-extrabold uppercase text-white transition hover:opacity-90 disabled:opacity-45"
                                      >
                                        Chốt
                                      </button>
                                    </div>
                                  );
                                }

                                // Empty shift slot in Excel cell — click to quick assign
                                return (
                                  <button
                                    key={shift.id}
                                    type="button"
                                    disabled={quickAssignPending}
                                    onClick={() =>
                                      onQuickAssign(
                                        staff,
                                        day.iso,
                                        Number(shift.id),
                                      )
                                    }
                                    title={`Nhấn để gán nhanh ${shift.name} (${formatShiftRange(shift)})`}
                                    className="group flex w-full items-center gap-1.5 rounded-[5px] border border-dashed border-[var(--cz-border)] bg-[var(--cz-elevated)]/30 px-2 py-1 text-left transition hover:border-[var(--cz-accent)] hover:bg-[var(--cz-accent-soft)] disabled:cursor-not-allowed disabled:opacity-45"
                                  >
                                    <span className="inline-block h-3.5 w-3.5 shrink-0 rounded-[3px] border border-[var(--cz-border-strong)] bg-[var(--cz-window)] group-hover:border-[var(--cz-accent)]" />
                                    <span className="truncate text-[11px] font-medium text-[var(--cz-text-subtle)] group-hover:text-[var(--cz-text)]">
                                      {shift.name}
                                    </span>
                                  </button>
                                );
                              })}

                              {extraItems.map((item) => (
                                <button
                                  key={item.id}
                                  type="button"
                                  onClick={() => onOpenCell(staff, day.iso, item)}
                                  className="flex w-full items-center gap-1.5 rounded-[5px] border border-[var(--cz-border-strong)] bg-[var(--cz-elevated)] px-2 py-1 text-left text-[11px] font-bold text-[var(--cz-text)]"
                                >
                                  <Check size={11} />
                                  <span className="truncate">
                                    {item.shift.name}
                                  </span>
                                </button>
                              ))}
                            </div>
                          </DroppableExcelCell>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <DragOverlay>
            {activeShift ? <ShiftOverlayCard shift={activeShift} /> : null}
          </DragOverlay>
        </DndContext>
      </div>
    </div>
  );
}

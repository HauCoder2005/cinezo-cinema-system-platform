"use client";

import React from "react";
import { CalendarCheck2, CalendarX2, RotateCcw } from "lucide-react";

import type {
  IStaffScheduleItem,
  ScheduleFormData,
} from "@/types/data/staff/schedule/type";
import { ScheduleStatus } from "@/types/data/staff/schedule/type";
import type { IStaffShiftTemplate } from "@/types/data/staff/type";

import type { StaffScheduleOption } from "./staffScheduleUtils";
import {
  canWriteShiftSchedule,
  formatDateLong,
  formatShiftRange,
  getShiftWriteValidationMessage,
  getStatusMeta,
} from "./staffScheduleUtils";
import { staffScheduleSurface } from "./staffScheduleTheme";

interface AssignStaffPanelProps {
  form: ScheduleFormData;
  onChange: (_patch: Partial<ScheduleFormData>) => void;
  onSubmit: () => void;
  onReset: () => void;
  shifts: IStaffShiftTemplate[];
  staffOptions: StaffScheduleOption[];
  selectedSchedule?: IStaffScheduleItem | null;
  submitting?: boolean;
  warningMessage?: string | null;
}

const fieldClass =
  "h-10 w-full rounded-[6px] border border-[var(--cz-border-strong)] bg-[var(--cz-elevated)] px-3 text-sm font-medium text-[var(--cz-text)] outline-none transition focus:border-[var(--cz-accent)]";

const neutralSummaryMeta = {
  lightBadgeClass:
    "border border-[var(--cz-border)] bg-[var(--cz-subtle)] text-[var(--cz-text-muted)]",
  label: "Chưa chọn",
};

const draftSummaryMeta = {
  lightBadgeClass:
    "border border-[var(--cz-info)]/40 bg-[var(--cz-info-soft)] text-[var(--cz-info)]",
  label: "Chưa lưu",
};

export default function AssignStaffPanel({
  form,
  onChange,
  onSubmit,
  onReset,
  shifts,
  staffOptions,
  selectedSchedule,
  submitting = false,
  warningMessage = null,
}: AssignStaffPanelProps) {
  const selectedStaff =
    staffOptions.find((item) => Number(item.id) === Number(form.staffId || 0)) ??
    null;
  const selectedShift =
    shifts.find((item) => Number(item.id) === Number(form.shiftId || 0)) ??
    null;

  const actionStatus =
    form.status === ScheduleStatus.CANCELLED
      ? ScheduleStatus.CANCELLED
      : ScheduleStatus.CONFIRMED;
  const statusMeta = getStatusMeta(actionStatus);
  const hasSelection =
    Number(form.staffId || 0) > 0 &&
    Number(form.shiftId || 0) > 0 &&
    Boolean(form.workDate);
  const summaryStatusMeta = !hasSelection
    ? neutralSummaryMeta
    : selectedSchedule
      ? statusMeta
      : draftSummaryMeta;

  const canCancel = Boolean(selectedSchedule);
  const targetShiftForAction =
    actionStatus === ScheduleStatus.CANCELLED
      ? (selectedSchedule?.shift ?? selectedShift ?? null)
      : (selectedShift ?? null);
  const canSubmit =
    Number(form.staffId || 0) > 0 &&
    Number(form.shiftId || 0) > 0 &&
    Boolean(form.workDate) &&
    canWriteShiftSchedule(form.workDate, targetShiftForAction) &&
    (actionStatus !== ScheduleStatus.CANCELLED || canCancel);
  const shiftWriteValidationMessage = getShiftWriteValidationMessage(
    form.workDate,
    targetShiftForAction,
  );

  const submitText =
    actionStatus === ScheduleStatus.CANCELLED
      ? "Huỷ ca"
      : selectedSchedule
        ? "Cập nhật"
        : "Chốt ca";

  return (
    <aside className="space-y-4">
      <div className={`${staffScheduleSurface} sticky top-4 p-4`}>
        <div className="flex items-center justify-between gap-2 border-b border-[var(--cz-border)] pb-3">
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-[var(--cz-text)]">
            Chi tiết phân ca
          </h2>
          <button
            type="button"
            onClick={onReset}
            title="Đặt lại lựa chọn"
            className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--cz-border-strong)] bg-[var(--cz-elevated)] text-[var(--cz-text-muted)] transition hover:border-[var(--cz-accent)] hover:text-[var(--cz-accent)]"
          >
            <RotateCcw size={14} />
          </button>
        </div>

        <div className="mt-3.5 space-y-3.5">
          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[var(--cz-text-muted)]">
              Nhân viên
            </label>
            <select
              value={Number(form.staffId || 0)}
              onChange={(event) =>
                onChange({ staffId: Number(event.target.value) || null })
              }
              className={fieldClass}
            >
              <option value={0}>Chọn nhân viên</option>
              {staffOptions.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.fullName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[var(--cz-text-muted)]">
              Ngày làm việc
            </label>
            <input
              type="date"
              value={form.workDate || ""}
              min={new Date().toISOString().slice(0, 10)}
              onChange={(event) => onChange({ workDate: event.target.value })}
              className={fieldClass}
            />
          </div>

          <div>
            <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--cz-text-muted)]">
              Ca làm
            </div>
            <div className="grid gap-1.5">
              {shifts.map((shift) => {
                const active = Number(form.shiftId || 0) === Number(shift.id);
                const shiftUnavailable =
                  Boolean(form.workDate) &&
                  !canWriteShiftSchedule(form.workDate, shift);

                return (
                  <button
                    key={shift.id}
                    type="button"
                    disabled={shiftUnavailable}
                    onClick={() => onChange({ shiftId: shift.id })}
                    className={`flex items-center justify-between rounded-[6px] border px-3 py-2 text-left transition ${
                      active
                        ? "border-[var(--cz-accent)] bg-[var(--cz-accent)] text-white"
                        : "border-[var(--cz-border)] bg-[var(--cz-elevated)] text-[var(--cz-text)] hover:border-[var(--cz-accent)]"
                    } disabled:cursor-not-allowed disabled:opacity-45`}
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

              {!shifts.length ? (
                <div className="rounded-[6px] border border-dashed border-[var(--cz-border-strong)] px-3 py-3 text-xs text-[var(--cz-text-subtle)]">
                  Không có ca mẫu
                </div>
              ) : null}
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--cz-text-muted)]">
              Thao tác
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onChange({ status: ScheduleStatus.CONFIRMED })}
                className={`flex items-center justify-center gap-1.5 rounded-[6px] border px-3 py-2 text-xs font-bold transition ${
                  actionStatus === ScheduleStatus.CONFIRMED
                    ? "border-[var(--cz-success)] bg-[var(--cz-success)] text-white"
                    : "border-[var(--cz-border)] bg-[var(--cz-elevated)] text-[var(--cz-text)] hover:border-[var(--cz-success)]"
                }`}
              >
                <CalendarCheck2 size={14} />
                Chốt ca
              </button>
              <button
                type="button"
                onClick={() =>
                  canCancel && onChange({ status: ScheduleStatus.CANCELLED })
                }
                disabled={!canCancel}
                className={`flex items-center justify-center gap-1.5 rounded-[6px] border px-3 py-2 text-xs font-bold transition ${
                  actionStatus === ScheduleStatus.CANCELLED && canCancel
                    ? "border-[var(--cz-danger)] bg-[var(--cz-danger)] text-white"
                    : "border-[var(--cz-border)] bg-[var(--cz-elevated)] text-[var(--cz-text)] hover:border-[var(--cz-danger)]"
                } disabled:cursor-not-allowed disabled:opacity-45`}
              >
                <CalendarX2 size={14} />
                Huỷ ca
              </button>
            </div>
          </div>

          {/* Summary Box */}
          <div className="rounded-[6px] border border-[var(--cz-border)] bg-[var(--cz-elevated)]/60 p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--cz-text-muted)]">
                Tóm tắt
              </span>
              <span
                className={`inline-flex items-center rounded-[4px] px-2 py-0.5 text-[10px] font-bold uppercase ${summaryStatusMeta.lightBadgeClass}`}
              >
                {summaryStatusMeta.label}
              </span>
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-[var(--cz-text-muted)]">Nhân viên:</span>
                <span className="truncate font-bold text-[var(--cz-text)]">
                  {selectedStaff?.fullName || "—"}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[var(--cz-text-muted)]">Ngày:</span>
                <span className="truncate font-bold text-[var(--cz-text)]">
                  {form.workDate ? formatDateLong(form.workDate) : "—"}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[var(--cz-text-muted)]">Ca:</span>
                <span className="truncate font-bold text-[var(--cz-text)]">
                  {selectedShift
                    ? `${selectedShift.name} · ${formatShiftRange(selectedShift)}`
                    : "—"}
                </span>
              </div>
            </div>
          </div>

          {warningMessage ? (
            <div className="rounded-[6px] border border-[var(--cz-warning)]/40 bg-[var(--cz-warning-soft)] px-3 py-2 text-xs font-medium text-[var(--cz-warning)]">
              {warningMessage}
            </div>
          ) : null}

          {shiftWriteValidationMessage ? (
            <div className="rounded-[6px] border border-[var(--cz-warning)]/40 bg-[var(--cz-warning-soft)] px-3 py-2 text-xs font-medium text-[var(--cz-warning)]">
              {shiftWriteValidationMessage}
            </div>
          ) : null}

          <div className="flex gap-2">
            <button
              type="button"
              onClick={onReset}
              className="h-10 flex-1 rounded-[6px] border border-[var(--cz-border-strong)] bg-[var(--cz-elevated)] px-3 text-xs font-bold text-[var(--cz-text)] transition hover:border-[var(--cz-accent)]"
            >
              Bỏ chọn
            </button>
            <button
              type="button"
              disabled={!canSubmit || submitting}
              onClick={onSubmit}
              className="h-10 flex-1 rounded-[6px] border border-[var(--cz-accent)] bg-[var(--cz-accent)] px-3 text-xs font-extrabold text-white transition hover:bg-[var(--cz-accent-hover)] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {submitting ? "Đang lưu..." : submitText}
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}

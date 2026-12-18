"use client";
/* eslint-disable @next/next/no-img-element */

import React from "react";
import {
  EventAvailable,
  EventBusy,
  PersonOutline,
} from "@mui/icons-material";

import AppDialog from "@/components/common/AppDialog";
import AppButton from "@/components/common/AppButton";

import type {
  IStaffScheduleItem,
  ScheduleFormData,
} from "@/types/data/staff/schedule/type";
import { ScheduleStatus } from "@/types/data/staff/schedule/type";
import type { IStaffShiftTemplate } from "@/types/data/staff/type";

import {
  canWriteShiftSchedule,
  formatDateLong,
  formatShiftRange,
  getInitials,
  getPositionLabel,
  getStatusMeta,
  resolveMediaUrl,
} from "./staffScheduleUtils";

export interface StaffScheduleOption {
  id: number;
  avatarUrl?: string | null;
  cinemaId?: number | string | null;
  cinemaName?: string | null;
  fullName: string;
  position?: string | null;
  roleName?: string | null;
}

interface AssignStaffModalProps {
  open: boolean;
  onClose: () => void;
  form: ScheduleFormData;
  onChange: (_patch: Partial<ScheduleFormData>) => void;
  onSubmit: () => void;
  shifts: IStaffShiftTemplate[];
  staffOptions: StaffScheduleOption[];
  selectedSchedule?: IStaffScheduleItem | null;
  submitting?: boolean;
}

const fieldClass =
  "h-11 w-full rounded-[6px] border border-[var(--cz-border-strong)] bg-[var(--cz-window)] px-3.5 text-sm font-medium text-[var(--cz-text)] outline-none transition focus:border-[var(--cz-accent)] focus:ring-0";

const neutralSummaryMeta = {
  lightBadgeClass: "border border-[var(--cz-border)] bg-[var(--cz-subtle)] text-[var(--cz-text-muted)]",
  label: "Chưa chọn",
};

const draftSummaryMeta = {
  lightBadgeClass: "border border-[var(--cz-info)]/40 bg-[var(--cz-info-soft)] text-[var(--cz-info)]",
  label: "Chưa lưu",
};

export default function AssignStaffModal({
  open,
  onClose,
  form,
  onChange,
  onSubmit,
  shifts,
  staffOptions,
  selectedSchedule,
  submitting = false,
}: AssignStaffModalProps) {
  const selectedStaff =
    staffOptions.find((item) => Number(item.id) === Number(form.staffId || 0)) ??
    null;
  const selectedShift =
    shifts.find((item) => Number(item.id) === Number(form.shiftId || 0)) ?? null;

  const actionStatus =
    form.status === ScheduleStatus.CANCELLED
      ? ScheduleStatus.CANCELLED
      : ScheduleStatus.CONFIRMED;
  const statusMeta = getStatusMeta(actionStatus);
  const currentStatusMeta = getStatusMeta(selectedSchedule?.status);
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
      ? selectedSchedule?.shift ?? selectedShift ?? null
      : selectedShift ?? null;
  const canSubmit =
    Number(form.staffId || 0) > 0 &&
    Number(form.shiftId || 0) > 0 &&
    Boolean(form.workDate) &&
    canWriteShiftSchedule(form.workDate, targetShiftForAction) &&
    (actionStatus !== ScheduleStatus.CANCELLED || canCancel);

  const submitText =
    actionStatus === ScheduleStatus.CANCELLED
      ? "Huỷ ca làm"
      : selectedSchedule
        ? "Cập nhật quyết định"
        : "Chốt ca làm";

  const selectedStaffAvatar = resolveMediaUrl(selectedStaff?.avatarUrl);

  const actions = (
    <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
      {!canWriteShiftSchedule(form.workDate, targetShiftForAction) &&
      form.workDate ? (
        <div className="mr-auto text-xs font-medium text-[var(--cz-warning)]">
          Không thể thao tác ca đã bắt đầu hoặc đã qua.
        </div>
      ) : null}

      <div className="flex items-center justify-end gap-2.5">
        <AppButton variantType="ghost" onClick={onClose} disabled={submitting}>
          Hủy
        </AppButton>
        <AppButton
          variantType={
            actionStatus === ScheduleStatus.CANCELLED ? "danger" : "primary"
          }
          disabled={!canSubmit}
          loading={submitting}
          onClick={onSubmit}
        >
          {submitText}
        </AppButton>
      </div>
    </div>
  );

  return (
    <AppDialog
      open={open}
      onClose={submitting ? undefined : onClose}
      title={selectedSchedule ? "Chỉnh sửa phân ca" : "Phân ca nhân viên"}
      subtitle="Chọn nhân sự, ca làm và ngày áp dụng cho lịch trực tại rạp."
      actions={actions}
      maxWidth={false}
      PaperProps={{
        sx: {
          width: "min(96vw, 1280px)",
          maxWidth: "none",
        },
      }}
    >

            <div className="grid gap-6 px-6 py-6 xl:grid-cols-[minmax(0,1fr)_320px]">
              <section className="space-y-5">
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="rounded-[6px] border border-[var(--cz-border)] bg-[var(--cz-window)] p-4">
                    <label className="mb-2 block text-[11px] font-black uppercase tracking-[0.16em] text-[var(--cz-text-muted)]">
                      Nhân viên
                    </label>
                    <div className="relative">
                      <PersonOutline className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--cz-text-subtle)]" />
                      <select
                        value={Number(form.staffId || 0)}
                        onChange={(event) =>
                          onChange({ staffId: Number(event.target.value) || null })
                        }
                        className={`${fieldClass} pl-10`}
                      >
                        <option value={0}>Chọn nhân viên</option>
                        {staffOptions.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.fullName}
                          </option>
                        ))}
                      </select>
                    </div>

                    {selectedStaff ? (
                      <div className="mt-3 flex items-center gap-3 rounded-[6px] border border-[var(--cz-border)] bg-[var(--cz-window)] p-3">
                        {selectedStaffAvatar ? (
                          <img
                            alt={selectedStaff.fullName}
                            src={selectedStaffAvatar}
                            className="h-11 w-11 rounded-[6px] border border-[var(--cz-border)] object-cover"
                          />
                        ) : (
                          <div className="flex h-11 w-11 items-center justify-center rounded-[6px] border border-[var(--cz-border)] bg-[var(--cz-subtle)] text-sm font-black text-[var(--cz-text)]">
                            {getInitials(selectedStaff.fullName)}
                          </div>
                        )}

                        <div className="min-w-0">
                          <div className="truncate text-sm font-bold text-[var(--cz-text)]">
                            {selectedStaff.fullName}
                          </div>
                          <div className="mt-1 truncate text-xs text-[var(--cz-text-muted)]">
                            {getPositionLabel(selectedStaff.position)}
                            {selectedStaff.cinemaName
                              ? ` • ${selectedStaff.cinemaName}`
                              : ""}
                          </div>
                        </div>
                      </div>
                    ) : null}
                  </div>

                  <div className="rounded-[6px] border border-[var(--cz-border)] bg-[var(--cz-window)] p-4">
                    <label className="mb-2 block text-[11px] font-black uppercase tracking-[0.16em] text-[var(--cz-text-muted)]">
                      Ngày
                    </label>
                    <input
                      type="date"
                      value={form.workDate || ""}
                      min={new Date().toISOString().slice(0, 10)}
                      onChange={(event) => onChange({ workDate: event.target.value })}
                      className={fieldClass}
                    />
                    <div className="mt-3 rounded-[6px] border border-[var(--cz-border)] bg-[var(--cz-window)] px-3 py-3 text-sm text-[var(--cz-text-muted)]">
                      {form.workDate
                        ? formatDateLong(form.workDate)
                        : "Chưa chọn ngày làm"}
                    </div>
                  </div>
                </div>

                <div className="rounded-[6px] border border-[var(--cz-border)] bg-[var(--cz-window)] p-4">
                  <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                    <div className="text-[11px] font-black uppercase tracking-[0.16em] text-[var(--cz-text-muted)]">
                      Ca
                    </div>

                    {selectedShift ? (
                      <div className="rounded-[6px] border border-[var(--cz-border)] bg-[var(--cz-window)] px-3 py-1.5 text-xs font-semibold text-[var(--cz-text-muted)]">
                        {formatShiftRange(selectedShift)}
                      </div>
                    ) : null}
                  </div>

                  <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                    {shifts.map((shift) => {
                      const active = Number(form.shiftId || 0) === Number(shift.id);

                      return (
                        <button
                          key={shift.id}
                          type="button"
                          onClick={() => onChange({ shiftId: shift.id })}
                          className={`rounded-[6px] border px-4 py-4 text-left transition ${
                            active
                              ? "border-[var(--cz-accent)] bg-[var(--cz-accent)] text-white"
                              : "border-[var(--cz-border)] bg-[var(--cz-window)] hover:border-[var(--cz-border-strong)]"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className={`text-sm font-black ${active ? "text-white" : "text-[var(--cz-text)]"}`}>
                              {shift.name}
                            </div>
                            <span
                              className={`h-2.5 w-2.5 ${
                                active ? "bg-[var(--cz-window)]" : "bg-slate-300"
                              }`}
                            />
                          </div>
                          <div className={`mt-2 text-xs font-medium ${active ? "text-white" : "text-[var(--cz-text-muted)]"}`}>
                            {formatShiftRange(shift)}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-[6px] border border-[var(--cz-border)] bg-[var(--cz-window)] p-4">
                  <div className="text-[11px] font-black uppercase tracking-[0.16em] text-[var(--cz-text-muted)]">
                    Thao tác
                  </div>

                  <div className="mt-4 grid gap-3 md:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => onChange({ status: ScheduleStatus.CONFIRMED })}
                      className={`rounded-[6px] border p-4 text-left transition ${
                        actionStatus === ScheduleStatus.CONFIRMED
                          ? "border-[var(--cz-accent)] bg-[var(--cz-accent)]"
                          : "border-[var(--cz-border)] bg-[var(--cz-window)] hover:border-[var(--cz-border-strong)]"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className={`flex h-10 w-10 items-center justify-center rounded-[6px] border ${actionStatus === ScheduleStatus.CONFIRMED ? "border-white bg-[var(--cz-window)] text-[var(--cz-accent)]" : "border-[var(--cz-accent)] bg-[var(--cz-accent)] text-white"}`}>
                          <EventAvailable fontSize="small" />
                        </div>
                        <div>
                          <div className={`text-sm font-black ${actionStatus === ScheduleStatus.CONFIRMED ? "text-white" : "text-[var(--cz-text)]"}`}>
                            Chốt
                          </div>
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        canCancel && onChange({ status: ScheduleStatus.CANCELLED })
                      }
                      disabled={!canCancel}
                      className={`rounded-[6px] border p-4 text-left transition ${
                        actionStatus === ScheduleStatus.CANCELLED && canCancel
                          ? "border-[var(--cz-accent)] bg-[var(--cz-accent)]"
                          : "border-[var(--cz-border)] bg-[var(--cz-window)]"
                      } ${canCancel ? "hover:border-[var(--cz-border-strong)]" : "cursor-not-allowed opacity-45"}`}
                    >
                      <div className="flex items-center gap-3">
                        <div className={`flex h-10 w-10 items-center justify-center rounded-[6px] border ${actionStatus === ScheduleStatus.CANCELLED && canCancel ? "border-white bg-[var(--cz-window)] text-[var(--cz-accent)]" : "border-[var(--cz-accent)] bg-[var(--cz-accent)] text-white"}`}>
                          <EventBusy fontSize="small" />
                        </div>
                        <div>
                          <div className={`text-sm font-black ${actionStatus === ScheduleStatus.CANCELLED && canCancel ? "text-white" : "text-[var(--cz-text)]"}`}>
                            Huỷ ca
                          </div>
                        </div>
                      </div>
                    </button>
                  </div>
                </div>
              </section>

              <aside className="space-y-4">
                <div className="rounded-[6px] border border-[var(--cz-border)] bg-[var(--cz-window)] p-4">
                  <div className="text-[11px] font-black uppercase tracking-[0.16em] text-[var(--cz-text-muted)]">
                    Tóm tắt
                  </div>

                  <div className="mt-4">
                    <span
                      className={`inline-flex items-center rounded-[6px] px-3 py-1 text-xs font-black uppercase tracking-[0.14em] ${summaryStatusMeta.lightBadgeClass}`}
                    >
                      {summaryStatusMeta.label}
                    </span>
                  </div>

                  <div className="mt-4 space-y-3 rounded-[6px] border border-[var(--cz-border)] bg-[var(--cz-window)] p-4">
                    <div>
                      <div className="text-[11px] uppercase tracking-[0.14em] text-[var(--cz-text-subtle)]">
                        Nhân viên
                      </div>
                      <div className="mt-1 text-sm font-bold text-[var(--cz-text)]">
                        {selectedStaff?.fullName || "Chưa chọn nhân viên"}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] uppercase tracking-[0.14em] text-[var(--cz-text-subtle)]">
                        Ngày làm
                      </div>
                      <div className="mt-1 text-sm font-bold text-[var(--cz-text)]">
                        {form.workDate
                          ? formatDateLong(form.workDate)
                          : "Chưa chọn ngày"}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] uppercase tracking-[0.14em] text-[var(--cz-text-subtle)]">
                        Ca làm
                      </div>
                      <div className="mt-1 text-sm font-bold text-[var(--cz-text)]">
                        {selectedShift
                          ? `${selectedShift.name} • ${formatShiftRange(selectedShift)}`
                          : "Chưa chọn ca"}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="rounded-[6px] border border-[var(--cz-border)] bg-[var(--cz-window)] p-4">
                  <div className="text-[11px] font-black uppercase tracking-[0.16em] text-[var(--cz-text-muted)]">
                    Đang chọn
                  </div>

                  {selectedSchedule ? (
                    <div className="mt-4 rounded-[6px] border border-[var(--cz-border)] bg-[var(--cz-window)] p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="text-sm font-black text-[var(--cz-text)]">
                            {selectedSchedule.shift.name}
                          </div>
                          <div className="mt-1 text-xs text-[var(--cz-text-muted)]">
                            {formatShiftRange(selectedSchedule.shift)}
                          </div>
                        </div>
                        <span
                          className={`inline-flex items-center rounded-[6px] px-3 py-1 text-[11px] font-black uppercase tracking-[0.14em] ${currentStatusMeta.lightBadgeClass}`}
                        >
                          {currentStatusMeta.label}
                        </span>
                      </div>
                      <div className="mt-3 text-sm text-[var(--cz-text)]">
                        {formatDateLong(selectedSchedule.workDate)}
                      </div>
                    </div>
                  ) : (
                    <div className="mt-4 rounded-[6px] border border-dashed border-[var(--cz-border-strong)] bg-[var(--cz-window)] px-4 py-6 text-sm text-[var(--cz-text-muted)]">
                      Mới
                    </div>
                  )}
                </div>
              </aside>
            </div>
    </AppDialog>
  );
}

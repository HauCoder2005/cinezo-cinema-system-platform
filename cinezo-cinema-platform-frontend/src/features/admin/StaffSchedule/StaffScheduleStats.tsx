"use client";

import React, { useMemo, useState } from "react";
import {
  CalendarMonthRounded,
  InsightsRounded,
} from "@mui/icons-material";
import { useQuery } from "@tanstack/react-query";

import { useAuth } from "@/contexts/AuthContext";
import { Cinema } from "@/types/data/cinema/cinema";
import type { ICinema } from "@/types/data/cinema/type";
import {
  Schedule,
  ScheduleStatus,
  type IStaffScheduleItem,
} from "@/types/data/staff/schedule";

import ManagerScheduleTabs from "./ManagerScheduleTabs";
import {
  getManagerCinemaId,
  resolveManagerCinemaName,
} from "./managerCinemaUtils";
import {
  formatWeekRange,
  getErrorMessage,
  getPositionLabel,
  getTotalHours,
  getWeekDays,
} from "./staffScheduleUtils";
import { AdminSection, AdminSectionBlock } from "@/components/common/AdminSection";
import {
  staffScheduleControlBtn,
  staffSchedulePrimaryBtn,
  staffScheduleRoboto,
  staffScheduleSurface,
} from "./staffScheduleTheme";

interface StaffStatEntry {
  staffId: number;
  fullName: string;
  position: string;
  totalShifts: number;
  totalHours: number;
  activeDays: number;
}

function WeekSwitcher({
  weekLabel,
  onPrev,
  onCurrent,
  onNext,
}: {
  weekLabel: string;
  onPrev: () => void;
  onCurrent: () => void;
  onNext: () => void;
}) {
  return (
    <div className={`${staffScheduleSurface} p-4`}>
      <div className="flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.14em] text-[var(--cz-text-muted)]">
        <CalendarMonthRounded sx={{ fontSize: 16 }} />
        Điều hướng tuần
      </div>
      <div className="mt-2 text-base font-black text-[var(--cz-text)]">{weekLabel}</div>
      <div className="mt-4 grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={onPrev}
          className="h-10 border border-[var(--cz-border-strong)] bg-[var(--cz-window)] px-3 text-sm font-semibold text-[var(--cz-text)] transition hover:border-[var(--cz-border-strong)] hover:bg-[var(--cz-subtle)]"
        >
          Tuần trước
        </button>
        <button
          type="button"
          onClick={onCurrent}
          className="h-10 border border-[var(--cz-accent)] bg-[var(--cz-accent)] px-3 text-sm font-bold text-white transition hover:bg-[var(--cz-accent-hover)]"
        >
          Tuần này
        </button>
        <button
          type="button"
          onClick={onNext}
          className="h-10 border border-[var(--cz-border-strong)] bg-[var(--cz-window)] px-3 text-sm font-semibold text-[var(--cz-text)] transition hover:border-[var(--cz-border-strong)] hover:bg-[var(--cz-subtle)]"
        >
          Tuần sau
        </button>
      </div>
    </div>
  );
}

function formatHours(value: number) {
  return `${value.toFixed(1)} giờ`;
}

function RankingRow({
  rank,
  item,
}: {
  rank: number;
  item: StaffStatEntry;
}) {
  return (
    <div className="grid gap-3 rounded-[6px] border border-[var(--cz-border)] bg-[var(--cz-elevated)]/40 px-4 py-3 md:grid-cols-[56px_minmax(0,1.2fr)_repeat(3,minmax(0,0.8fr))] md:items-center">
      <div className="flex h-10 w-10 items-center justify-center rounded-[6px] border border-[var(--cz-accent)]/30 bg-[var(--cz-accent-soft)] font-mono text-sm font-extrabold text-[var(--cz-accent)]">
        #{rank}
      </div>
      <div className="min-w-0">
        <div className="truncate text-sm font-extrabold text-[var(--cz-text)]">
          {item.fullName}
        </div>
        <div className="mt-0.5 text-xs text-[var(--cz-text-muted)]">{item.position}</div>
      </div>
      <div>
        <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--cz-text-muted)]">
          Tổng ca
        </div>
        <div className="mt-0.5 font-mono text-sm font-extrabold text-[var(--cz-text)]">
          {item.totalShifts}
        </div>
      </div>
      <div>
        <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--cz-text-muted)]">
          Tổng giờ
        </div>
        <div className="mt-0.5 font-mono text-sm font-extrabold text-[var(--cz-text)]">
          {formatHours(item.totalHours)}
        </div>
      </div>
      <div>
        <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--cz-text-muted)]">
          Ngày làm
        </div>
        <div className="mt-0.5 font-mono text-sm font-extrabold text-[var(--cz-text)]">
          {item.activeDays}
        </div>
      </div>
    </div>
  );
}

export default function StaffScheduleStats() {
  const { user, loading } = useAuth();

  const role = String(user?.role || "").toUpperCase();
  const isManager = role === "MANAGER";
  const [weekOffset, setWeekOffset] = useState(0);

  const weekDays = useMemo(() => getWeekDays(weekOffset), [weekOffset]);
  const weekLabel = formatWeekRange(weekDays);
  const startDate = weekDays[0]?.iso ?? "";
  const endDate = weekDays[6]?.iso ?? "";
  const effectiveCinemaId = useMemo(() => getManagerCinemaId(user), [user]);

  const qCinemas = useQuery({
    ...Cinema.getCinemaPublic({ page: 1, perPage: 50 }),
    enabled: Boolean(user) && isManager,
  });

  const cinemas: ICinema[] = useMemo(
    () => (Array.isArray(qCinemas.data?.data) ? qCinemas.data.data : []),
    [qCinemas.data],
  );

  const selectedCinemaName = useMemo(() => {
    return resolveManagerCinemaName(user, cinemas, "Chưa xác định chi nhánh");
  }, [cinemas, user]);

  const qConfirmedSchedules = useQuery({
    ...Schedule.getCinemaSchedule({
      startDate,
      endDate,
      status: ScheduleStatus.CONFIRMED,
      cinemaId: effectiveCinemaId,
    }),
    enabled: Boolean(user) && isManager && Boolean(effectiveCinemaId),
  });

  const confirmedSchedules = useMemo(
    () =>
      Array.isArray(qConfirmedSchedules.data?.data)
        ? qConfirmedSchedules.data.data
        : [],
    [qConfirmedSchedules.data],
  );

  const staffRanking = useMemo(() => {
    const grouped = new Map<number, IStaffScheduleItem[]>();

    confirmedSchedules.forEach((item) => {
      const current = grouped.get(item.staff.id) ?? [];
      current.push(item);
      grouped.set(item.staff.id, current);
    });

    return [...grouped.entries()]
      .map(([staffId, items]) => {
        const firstItem = items[0];
        return {
          staffId,
          fullName: firstItem?.staff.fullName ?? `Nhân viên #${staffId}`,
          position: getPositionLabel(
            firstItem?.staff.position || firstItem?.staff.roleName,
          ),
          totalShifts: items.length,
          totalHours: getTotalHours(items, [ScheduleStatus.CONFIRMED]),
          activeDays: new Set(items.map((item) => item.workDate)).size,
        } satisfies StaffStatEntry;
      })
      .sort((left, right) => {
        if (right.totalShifts !== left.totalShifts) {
          return right.totalShifts - left.totalShifts;
        }
        if (right.totalHours !== left.totalHours) {
          return right.totalHours - left.totalHours;
        }
        return left.fullName.localeCompare(right.fullName);
      });
  }, [confirmedSchedules]);

  const positionSummary = useMemo(() => {
    const grouped = new Map<string, number>();
    staffRanking.forEach((item) => {
      grouped.set(item.position, (grouped.get(item.position) ?? 0) + item.totalShifts);
    });

    return [...grouped.entries()]
      .map(([position, totalShifts]) => ({ position, totalShifts }))
      .sort((left, right) => right.totalShifts - left.totalShifts);
  }, [staffRanking]);

  const errorMessage = qConfirmedSchedules.isError
    ? getErrorMessage(qConfirmedSchedules.error)
    : qCinemas.isError
      ? getErrorMessage(qCinemas.error)
      : "";

  if (loading) {
    return (
      <div
        className={`${staffScheduleRoboto.className} ${staffScheduleSurface} px-6 py-10 text-sm font-semibold text-[var(--cz-text-muted)]`}
      >
        Đang tải thống kê lịch làm...
      </div>
    );
  }

  if (!isManager) {
    return (
      <div
        className={`${staffScheduleRoboto.className} rounded-[6px] border border-[var(--cz-warning)]/40 bg-[var(--cz-window)] px-6 py-6 text-sm text-[var(--cz-warning)]`}
      >
        Trang này chỉ dành cho manager chi nhánh.
      </div>
    );
  }

  return (
    <AdminSection>
      <AdminSectionBlock>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-[4px] bg-[var(--cz-accent-soft)] px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[var(--cz-accent)]">
                {selectedCinemaName}
              </span>
              <span className="font-mono text-xs font-semibold text-[var(--cz-text-muted)]">
                {weekLabel}
              </span>
            </div>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[var(--cz-text)]">
              Thống kê lịch làm
            </h1>
            <p className="mt-0.5 text-sm text-[var(--cz-text-muted)]">
              So sánh số ca đã chốt và tổng giờ làm giữa các nhân viên theo tuần.
            </p>
          </div>

          <ManagerScheduleTabs activeHref="/admin/staff-schedules/stats" role={role} />
        </div>
      </AdminSectionBlock>

      <AdminSectionBlock>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm font-semibold text-[var(--cz-text-muted)]">
            Tuần làm việc:{" "}
            <span className="font-mono font-bold text-[var(--cz-text)]">{weekLabel}</span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setWeekOffset((prev) => prev - 1)}
              className={staffScheduleControlBtn}
            >
              Tuần trước
            </button>
            <button
              type="button"
              onClick={() => setWeekOffset(0)}
              className={staffSchedulePrimaryBtn}
            >
              Tuần này
            </button>
            <button
              type="button"
              onClick={() => setWeekOffset((prev) => prev + 1)}
              className={staffScheduleControlBtn}
            >
              Tuần sau
            </button>
          </div>
        </div>

        {errorMessage ? (
          <div className="mt-3 rounded-[6px] border border-[var(--cz-danger)]/40 bg-[var(--cz-danger-soft)] px-3.5 py-2.5 text-xs font-semibold text-[var(--cz-danger)]">
            {errorMessage}
          </div>
        ) : null}
      </AdminSectionBlock>

      <AdminSectionBlock noBorder>
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(280px,0.7fr)]">
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-[var(--cz-text)]">
                Xếp hạng số ca theo nhân viên
              </h2>
              <span className="rounded-[4px] bg-[var(--cz-elevated)] px-2 py-0.5 font-mono text-xs font-bold text-[var(--cz-text-muted)]">
                {qConfirmedSchedules.isLoading ? "..." : `${staffRanking.length} nhân viên`}
              </span>
            </div>

            <div className="space-y-2">
              {qConfirmedSchedules.isLoading ? (
                <div className="rounded-[6px] border border-[var(--cz-border)] bg-[var(--cz-elevated)] px-4 py-5 text-sm text-[var(--cz-text-muted)]">
                  Đang tính thống kê...
                </div>
              ) : staffRanking.length ? (
                staffRanking.map((item, index) => (
                  <RankingRow key={item.staffId} rank={index + 1} item={item} />
                ))
              ) : (
                <div className="rounded-[6px] border border-dashed border-[var(--cz-border-strong)] bg-[var(--cz-elevated)]/40 px-4 py-6 text-center text-xs text-[var(--cz-text-muted)]">
                  Tuần này chưa có lịch làm nào được chốt.
                </div>
              )}
            </div>
          </div>

          <div>
            <div className="mb-3 flex items-center gap-1.5 text-sm font-extrabold uppercase tracking-wider text-[var(--cz-text)]">
              <InsightsRounded fontSize="small" />
              Tổng ca theo vị trí
            </div>

            <div className="space-y-2">
              {positionSummary.length ? (
                positionSummary.map((item) => (
                  <div
                    key={item.position}
                    className="flex items-center justify-between rounded-[6px] border border-[var(--cz-border)] bg-[var(--cz-elevated)]/40 px-4 py-3"
                  >
                    <div>
                      <div className="text-sm font-extrabold text-[var(--cz-text)]">
                        {item.position}
                      </div>
                      <div className="text-xs text-[var(--cz-text-muted)]">
                        Ca đã chốt trong tuần
                      </div>
                    </div>
                    <div className="font-mono text-xl font-black text-[var(--cz-accent)]">
                      {item.totalShifts}
                    </div>
                  </div>
                ))
              ) : (
                <div className="rounded-[6px] border border-dashed border-[var(--cz-border-strong)] bg-[var(--cz-elevated)]/40 px-4 py-6 text-center text-xs text-[var(--cz-text-muted)]">
                  Chưa có thống kê vị trí nào trong tuần đang chọn.
                </div>
              )}
            </div>
          </div>
        </div>
      </AdminSectionBlock>
    </AdminSection>
  );
}

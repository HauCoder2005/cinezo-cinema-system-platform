"use client";

import React, { useDeferredValue, useMemo, useState } from "react";
import { Check, List, Search, Table2, X } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useAuth } from "@/contexts/AuthContext";
import { useNotification } from "@/hooks/useNotification";
import { AdminSection, AdminSectionBlock } from "@/components/common/AdminSection";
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
  formatDateLong,
  formatShiftRange,
  formatWeekRange,
  getErrorMessage,
  getInitials,
  getPositionLabel,
  getStatusMeta,
  getWeekDays,
  isTodayIso,
} from "./staffScheduleUtils";
import {
  staffScheduleControlBtn,
  staffSchedulePrimaryBtn,
} from "./staffScheduleTheme";

export default function StaffRegistrationReviewCenter() {
  const { user, loading } = useAuth();
  const n = useNotification();
  const { ConfirmDialog } = n;
  const queryClient = useQueryClient();

  const role = String(user?.role || "").toUpperCase();
  const isManager = role === "MANAGER";
  const [weekOffset, setWeekOffset] = useState(1);
  const [searchKeyword, setSearchKeyword] = useState("");
  const [viewMode, setViewMode] = useState<"excel" | "list">("excel");
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const deferredKeyword = useDeferredValue(searchKeyword.trim().toLowerCase());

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

  const selectedCinemaName = useMemo(
    () => resolveManagerCinemaName(user, cinemas, "Chưa xác định chi nhánh"),
    [cinemas, user],
  );

  const qRegistrations = useQuery({
    ...Schedule.getCinemaSchedule({
      startDate,
      endDate,
      cinemaId: effectiveCinemaId,
    }),
    enabled: Boolean(user) && isManager && Boolean(effectiveCinemaId),
  });

  const registrations = useMemo(() => {
    const items = Array.isArray(qRegistrations.data?.data)
      ? qRegistrations.data.data
      : [];

    return [...items]
      .filter((item) => item.requestedByRole === "STAFF")
      .sort((left, right) => {
        const statusPriority = (status: string) => {
          if (status === ScheduleStatus.ASSIGNED) return 0;
          if (status === ScheduleStatus.CONFIRMED) return 1;
          return 2;
        };
        const byStatus =
          statusPriority(left.status) - statusPriority(right.status);
        if (byStatus !== 0) return byStatus;
        const byDate = String(left.workDate).localeCompare(
          String(right.workDate),
        );
        if (byDate !== 0) return byDate;
        return String(left.shift.startTime).localeCompare(
          String(right.shift.startTime),
        );
      });
  }, [qRegistrations.data]);

  const filteredRegistrations = useMemo(() => {
    if (!deferredKeyword) return registrations;
    return registrations.filter((item) => {
      const haystack = [
        item.staff.fullName,
        item.staff.position,
        item.staff.roleName,
        item.shift.name,
        item.workDate,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(deferredKeyword);
    });
  }, [deferredKeyword, registrations]);

  // Build Excel rows grouped by Staff
  const excelRows = useMemo(() => {
    const map = new Map<
      number,
      {
        staff: IStaffScheduleItem["staff"];
        byDate: Map<string, IStaffScheduleItem[]>;
        pendingCount: number;
        approvedCount: number;
      }
    >();

    filteredRegistrations.forEach((item) => {
      const existing = map.get(item.staff.id) ?? {
        staff: item.staff,
        byDate: new Map<string, IStaffScheduleItem[]>(),
        pendingCount: 0,
        approvedCount: 0,
      };
      const list = existing.byDate.get(item.workDate) ?? [];
      list.push(item);
      list.sort((a, b) =>
        String(a.shift.startTime).localeCompare(String(b.shift.startTime)),
      );
      existing.byDate.set(item.workDate, list);
      if (item.status === ScheduleStatus.ASSIGNED) existing.pendingCount += 1;
      if (item.status === ScheduleStatus.CONFIRMED) existing.approvedCount += 1;
      map.set(item.staff.id, existing);
    });

    return [...map.values()].sort((a, b) =>
      String(a.staff.fullName).localeCompare(String(b.staff.fullName), "vi"),
    );
  }, [filteredRegistrations]);

  const reviewMutation = useMutation({
    mutationFn: ({
      item,
      status,
    }: {
      item: IStaffScheduleItem;
      status: ScheduleStatus;
    }) =>
      Schedule.upsert({
        staffId: Number(item.staff.id),
        shiftId: Number(item.shift.id),
        workDate: item.workDate,
        status,
      }).then((response) => response.data),
    onMutate: ({ item, status }) => {
      const token = `${status === ScheduleStatus.CONFIRMED ? "approve" : "reject"}-${item.id}`;
      setPendingAction(token);
      return { token };
    },
    onSuccess: (response, variables) => {
      n.success(
        response.message ||
          (variables.status === ScheduleStatus.CONFIRMED
            ? "Đã duyệt đăng ký ca."
            : "Đã từ chối đăng ký ca."),
      );
      queryClient.invalidateQueries({
        queryKey: [Schedule.queryKeys.cinemaSchedule],
      });
      queryClient.invalidateQueries({
        queryKey: [Schedule.queryKeys.mySchedule],
      });
    },
    onError: (error) => {
      n.error(getErrorMessage(error));
    },
    onSettled: () => {
      setPendingAction(null);
    },
  });

  const requestReview = (
    item: IStaffScheduleItem,
    status: typeof ScheduleStatus.CONFIRMED | typeof ScheduleStatus.CANCELLED,
  ) => {
    n.confirm(
      status === ScheduleStatus.CONFIRMED
        ? `Duyệt đăng ký ca ${item.shift.name} của ${item.staff.fullName}?`
        : `Từ chối đăng ký ca ${item.shift.name} của ${item.staff.fullName}?`,
      {
        title: "Xác nhận",
        confirmText:
          status === ScheduleStatus.CONFIRMED ? "Đồng ý" : "Từ chối",
        cancelText: "Quay lại",
        onConfirm: () => reviewMutation.mutate({ item, status }),
      },
    );
  };

  const errorMessage = qRegistrations.isError
    ? getErrorMessage(qRegistrations.error)
    : qCinemas.isError
      ? getErrorMessage(qCinemas.error)
      : "";

  if (loading) {
    return (
      <AdminSection>
        <AdminSectionBlock noBorder>
          <div className="py-6 text-sm font-medium text-[var(--cz-text-muted)]">
            Đang tải lịch nhân viên đăng ký...
          </div>
        </AdminSectionBlock>
      </AdminSection>
    );
  }

  if (!isManager) {
    return (
      <AdminSection>
        <AdminSectionBlock noBorder>
          <div className="rounded-[6px] border border-[var(--cz-warning)]/40 bg-[var(--cz-warning-soft)] px-4 py-3 text-sm font-semibold text-[var(--cz-warning)]">
            Trang này chỉ dành cho manager chi nhánh.
          </div>
        </AdminSectionBlock>
      </AdminSection>
    );
  }

  return (
    <AdminSection>
      <ConfirmDialog />

      {/* Header + Navigation Tabs */}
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
              Lịch nhân viên đăng ký
            </h1>
            <p className="mt-0.5 text-sm text-[var(--cz-text-muted)]">
              Xem nhanh các dấu tích đăng ký ca của nhân viên dạng bảng tính Excel và duyệt ngay trên từng ô.
            </p>
          </div>

          <ManagerScheduleTabs
            activeHref="/admin/staff-schedules/registrations"
            role={role}
          />
        </div>
      </AdminSectionBlock>

      {/* Toolbar: Search + Week switcher + Excel/List toggle */}
      <AdminSectionBlock>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                size={14}
                className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--cz-text-subtle)]"
              />
              <input
                value={searchKeyword}
                onChange={(e) => setSearchKeyword(e.target.value)}
                placeholder="Tìm nhân viên, ca..."
                className="h-9 w-52 rounded-[6px] border border-[var(--cz-border-strong)] bg-[var(--cz-elevated)] pl-8 pr-3 text-xs font-medium text-[var(--cz-text)] outline-none focus:border-[var(--cz-accent)]"
              />
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setWeekOffset((p) => p - 1)}
                className={staffScheduleControlBtn}
              >
                Trước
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
                onClick={() => setWeekOffset((p) => p + 1)}
                className={staffScheduleControlBtn}
              >
                Sau
              </button>
            </div>

            <div className="inline-flex rounded-[6px] border border-[var(--cz-border)] bg-[var(--cz-elevated)] p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("excel")}
                className={`inline-flex items-center gap-1 rounded-[5px] px-2.5 py-1 text-xs font-bold transition ${
                  viewMode === "excel"
                    ? "bg-[var(--cz-accent)] text-white"
                    : "text-[var(--cz-text-muted)] hover:text-[var(--cz-text)]"
                }`}
              >
                <Table2 size={13} />
                Bảng Excel
              </button>
              <button
                type="button"
                onClick={() => setViewMode("list")}
                className={`inline-flex items-center gap-1 rounded-[5px] px-2.5 py-1 text-xs font-bold transition ${
                  viewMode === "list"
                    ? "bg-[var(--cz-accent)] text-white"
                    : "text-[var(--cz-text-muted)] hover:text-[var(--cz-text)]"
                }`}
              >
                <List size={13} />
                Danh sách
              </button>
            </div>
          </div>
        </div>

        {errorMessage ? (
          <div className="mt-3 rounded-[6px] border border-[var(--cz-danger)]/40 bg-[var(--cz-danger-soft)] px-3.5 py-2.5 text-xs font-semibold text-[var(--cz-danger)]">
            {errorMessage}
          </div>
        ) : null}
      </AdminSectionBlock>

      {/* Main Excel Matrix or Compact List */}
      <AdminSectionBlock noBorder noPadding={viewMode === "excel"}>
        {qRegistrations.isLoading ? (
          <div className="p-6 text-center text-sm text-[var(--cz-text-muted)]">
            Đang tải đăng ký ca...
          </div>
        ) : !filteredRegistrations.length ? (
          <div className="p-8 text-center text-sm text-[var(--cz-text-muted)]">
            Không có đăng ký nào của nhân viên trong tuần đang chọn.
          </div>
        ) : viewMode === "excel" ? (
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[1120px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[var(--cz-border)] bg-[var(--cz-elevated)]/60">
                  <th className="sticky left-0 z-10 w-[220px] border-r border-[var(--cz-border)] bg-[var(--cz-window)] px-4 py-3 text-[11px] font-extrabold uppercase tracking-wider text-[var(--cz-text-muted)]">
                    Nhân viên ({excelRows.length})
                  </th>
                  {weekDays.map((day) => {
                    const isToday = isTodayIso(day.iso);
                    return (
                      <th
                        key={day.iso}
                        className={`min-w-[130px] border-r border-[var(--cz-border)] px-2.5 py-2.5 text-center last:border-r-0 ${
                          isToday ? "bg-[var(--cz-accent-soft)]/50" : ""
                        }`}
                      >
                        <div
                          className={`text-[11px] font-extrabold uppercase ${
                            isToday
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
                {excelRows.map((row) => (
                  <tr key={row.staff.id} className="hover:bg-[var(--cz-elevated)]/25">
                    <td className="sticky left-0 z-10 border-r border-[var(--cz-border)] bg-[var(--cz-window)] px-4 py-3 align-top">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] border border-[var(--cz-border)] bg-[var(--cz-elevated)] text-xs font-extrabold text-[var(--cz-text)]">
                          {getInitials(row.staff.fullName)}
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-xs font-extrabold text-[var(--cz-text)]">
                            {row.staff.fullName}
                          </div>
                          <div className="text-[11px] text-[var(--cz-text-muted)]">
                            {getPositionLabel(
                              row.staff.position || row.staff.roleName,
                            )}
                          </div>
                        </div>
                      </div>
                    </td>

                    {weekDays.map((day) => {
                      const items = row.byDate.get(day.iso) ?? [];
                      return (
                        <td
                          key={`${row.staff.id}-${day.iso}`}
                          className="border-r border-[var(--cz-border)] p-1.5 align-top last:border-r-0"
                        >
                          {items.length ? (
                            <div className="space-y-1">
                              {items.map((item) => {
                                const isPending =
                                  item.status === ScheduleStatus.ASSIGNED;
                                const isApproved =
                                  item.status === ScheduleStatus.CONFIRMED;
                                return (
                                  <div
                                    key={item.id}
                                    className={`flex items-center justify-between gap-1 rounded-[5px] border px-2 py-1.5 ${
                                      isApproved
                                        ? "border-[var(--cz-success)]/45 bg-[var(--cz-success-soft)]"
                                        : isPending
                                          ? "border-[var(--cz-warning)]/55 bg-[var(--cz-warning-soft)]"
                                          : "border-[var(--cz-border)] bg-[var(--cz-elevated)] opacity-55"
                                    }`}
                                  >
                                    <div className="flex min-w-0 items-center gap-1.5">
                                      <span
                                        className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[3px] ${
                                          isApproved
                                            ? "bg-[var(--cz-success)] text-white"
                                            : isPending
                                              ? "bg-[var(--cz-warning)] text-black"
                                              : "bg-[var(--cz-border-strong)] text-[var(--cz-text-muted)]"
                                        }`}
                                      >
                                        {isApproved || isPending ? (
                                          <Check size={10} strokeWidth={3} />
                                        ) : (
                                          <X size={10} strokeWidth={3} />
                                        )}
                                      </span>
                                      <span
                                        className={`truncate text-[11px] font-bold ${
                                          !isApproved && !isPending
                                            ? "line-through text-[var(--cz-text-muted)]"
                                            : "text-[var(--cz-text)]"
                                        }`}
                                      >
                                        {item.shift.name}
                                      </span>
                                    </div>

                                    {isPending ? (
                                      <div className="flex shrink-0 items-center gap-0.5">
                                        <button
                                          type="button"
                                          disabled={
                                            pendingAction ===
                                            `approve-${item.id}`
                                          }
                                          onClick={() =>
                                            reviewMutation.mutate({
                                              item,
                                              status: ScheduleStatus.CONFIRMED,
                                            })
                                          }
                                          title="Duyệt ca"
                                          className="flex h-5 w-5 items-center justify-center rounded-[4px] bg-[var(--cz-success)] text-white transition hover:opacity-90 disabled:opacity-45"
                                        >
                                          <Check size={11} strokeWidth={3} />
                                        </button>
                                        <button
                                          type="button"
                                          disabled={
                                            pendingAction === `reject-${item.id}`
                                          }
                                          onClick={() =>
                                            requestReview(
                                              item,
                                              ScheduleStatus.CANCELLED,
                                            )
                                          }
                                          title="Từ chối ca"
                                          className="flex h-5 w-5 items-center justify-center rounded-[4px] bg-[var(--cz-danger)] text-white transition hover:opacity-90 disabled:opacity-45"
                                        >
                                          <X size={11} strokeWidth={3} />
                                        </button>
                                      </div>
                                    ) : null}
                                  </div>
                                );
                              })}
                            </div>
                          ) : (
                            <div className="flex h-9 items-center justify-center text-xs text-[var(--cz-text-subtle)]/50">
                              —
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="divide-y divide-[var(--cz-border)] rounded-[8px] border border-[var(--cz-border)]">
            {filteredRegistrations.map((item) => {
              const meta = getStatusMeta(item.status);
              const canReview = item.status === ScheduleStatus.ASSIGNED;
              return (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-[var(--cz-elevated)]/40"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`inline-flex rounded-[4px] px-2 py-0.5 text-[10px] font-bold uppercase ${meta.lightBadgeClass}`}
                    >
                      {meta.label}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[var(--cz-text)]">
                        {item.staff.fullName}{" "}
                        <span className="font-normal text-[var(--cz-text-muted)]">
                          ·{" "}
                          {getPositionLabel(
                            item.staff.position || item.staff.roleName,
                          )}
                        </span>
                      </div>
                      <div className="text-xs text-[var(--cz-text-muted)]">
                        {item.shift.name} ({formatShiftRange(item.shift)}) ·{" "}
                        {formatDateLong(item.workDate)}
                      </div>
                    </div>
                  </div>

                  {canReview ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={pendingAction === `approve-${item.id}`}
                        onClick={() =>
                          requestReview(item, ScheduleStatus.CONFIRMED)
                        }
                        className="inline-flex items-center gap-1 rounded-[6px] bg-[var(--cz-success)] px-3 py-1.5 text-xs font-bold text-white transition hover:opacity-90 disabled:opacity-45"
                      >
                        <Check size={13} />
                        {pendingAction === `approve-${item.id}`
                          ? "Đang duyệt..."
                          : "Đồng ý"}
                      </button>
                      <button
                        type="button"
                        disabled={pendingAction === `reject-${item.id}`}
                        onClick={() =>
                          requestReview(item, ScheduleStatus.CANCELLED)
                        }
                        className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--cz-danger)]/50 bg-[var(--cz-danger-soft)] px-3 py-1.5 text-xs font-bold text-[var(--cz-danger)] transition hover:opacity-90 disabled:opacity-45"
                      >
                        <X size={13} />
                        {pendingAction === `reject-${item.id}`
                          ? "Đang xử lý..."
                          : "Từ chối"}
                      </button>
                    </div>
                  ) : (
                    <span className="text-xs font-semibold text-[var(--cz-text-subtle)]">
                      Đã xử lý
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </AdminSectionBlock>
    </AdminSection>
  );
}

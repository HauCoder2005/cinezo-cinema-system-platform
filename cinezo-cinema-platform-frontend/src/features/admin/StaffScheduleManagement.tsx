"use client";

import Link from "next/link";
import React, { useDeferredValue, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Building2, CalendarDays, AlertCircle } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { notify } from "@/lib/notifications";

import CreateWorkShiftDialog from "@/features/admin/StaffSchedule/CreateWorkShiftDialog";
import { User } from "@/features/admin/user/user";
import type { IStaff } from "@/features/admin/user/type";
import AssignStaffPanel from "@/features/admin/StaffSchedule/AssignStaffPanel";
import StaffScheduleAssignBoard from "@/features/admin/StaffSchedule/StaffScheduleAssignBoard";
import StaffScheduleThisWeek from "@/features/admin/StaffSchedule/StaffScheduleThisWeek";
import {
  buildProjectedCellLoadSummary,
  canWriteShiftSchedule,
  formatWeekRange,
  getErrorMessage,
  getShiftWriteValidationMessage,
  getUrgentStatusMeta,
  getUrgentTypeLabel,
  getWeekDays,
  groupSchedulesByCell,
  normalizeNumber,
  STAFF_SCHEDULE_MAX_ACTIVE_HOURS_PER_DAY,
  STAFF_SCHEDULE_MAX_ACTIVE_SHIFTS_PER_DAY,
  sortByName,
  summarizeCellLoad,
  toIsoDate,
} from "@/features/admin/StaffSchedule/staffScheduleUtils";
import {
  staffScheduleRoboto,
  staffScheduleSurface,
} from "@/features/admin/StaffSchedule/staffScheduleTheme";
import ManagerScheduleTabs from "@/features/admin/StaffSchedule/ManagerScheduleTabs";
import {
  getManagerCinemaId,
  resolveManagerCinemaName,
} from "@/features/admin/StaffSchedule/managerCinemaUtils";
import { useAuth } from "@/contexts/AuthContext";
import { useNotification } from "@/hooks/useNotification";
import { AdminSection, AdminSectionBlock } from "@/components/common/AdminSection";
import AppButton from "@/components/common/AppButton";
import { Cinema } from "@/types/data/cinema/cinema";
import type { ICinema } from "@/types/data/cinema/type";
import {
  Schedule,
  ScheduleStatus,
  type IStaffRegistrationWindow,
  type IStaffScheduleItem,
  type IStaffUrgentRequestItem,
  type IStaffSwapRequestItem,
  type ScheduleFormData,
  UrgentRequestStatus,
} from "@/types/data/staff/schedule";
import {
  WorkShift,
  type CreateWorkShiftPayload,
  type IStaffShiftTemplate,
} from "@/types/data/staff";

type StaffScheduleScreenMode = "overview" | "assign";

interface StaffScheduleOption {
  id: number;
  avatarUrl?: string | null;
  cinemaId?: number | string | null;
  cinemaName?: string | null;
  fullName: string;
  position?: string | null;
  roleName?: string | null;
}

const fieldClass =
  "h-10 w-full rounded-[6px] border border-[var(--cz-border-strong)] bg-[var(--cz-elevated)] px-3 text-sm font-medium text-[var(--cz-text)] placeholder:text-[var(--cz-text-subtle)] outline-none transition focus:border-[var(--cz-accent)] focus:ring-0";

function toStaffOption(item: IStaff, cinemas: ICinema[]): StaffScheduleOption {
  const cinemaId = normalizeNumber(item.cinemaId);
  const cinemaName =
    cinemas.find((cinema) => Number(cinema.id) === Number(cinemaId))?.name ?? "";

  return {
    id: Number(item.id),
    avatarUrl: item.avatarUrl ?? null,
    cinemaId,
    cinemaName,
    fullName: item.fullName,
    position: item.position ?? null,
  };
}

function toStaffOptionFromSchedule(
  item: IStaffScheduleItem,
  existing: StaffScheduleOption | undefined,
) {
  return {
    id: item.staff.id,
    avatarUrl: item.staff.avatarUrl ?? item.staff.avatar ?? existing?.avatarUrl ?? null,
    cinemaId: item.staff.cinemaId ?? existing?.cinemaId ?? null,
    cinemaName: existing?.cinemaName ?? null,
    fullName: item.staff.fullName,
    position: item.staff.position ?? existing?.position ?? item.staff.roleName ?? null,
    roleName: item.staff.roleName ?? existing?.roleName ?? null,
  };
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
    <div className="space-y-2">
      <div className="text-[11px] font-black uppercase tracking-[0.14em] text-[var(--cz-text-muted)]">
        Tuần
      </div>
      <div className="text-sm font-bold text-[var(--cz-text)]">{weekLabel}</div>
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={onPrev}
          className="rounded-[6px] border border-[var(--cz-border)] bg-[var(--cz-elevated)] px-3 py-2 text-sm font-bold text-[var(--cz-text)] transition hover:border-[var(--cz-accent)] hover:bg-[var(--cz-subtle)]"
        >
          Trước
        </button>
        <button
          type="button"
          onClick={onCurrent}
          className="rounded-[6px] border border-[var(--cz-accent)] bg-[var(--cz-accent)] px-3 py-2 text-sm font-bold text-white transition hover:bg-[var(--cz-accent-hover)]"
        >
          Nay
        </button>
        <button
          type="button"
          onClick={onNext}
          className="rounded-[6px] border border-[var(--cz-border)] bg-[var(--cz-elevated)] px-3 py-2 text-sm font-bold text-[var(--cz-text)] transition hover:border-[var(--cz-accent)] hover:bg-[var(--cz-subtle)]"
        >
          Sau
        </button>
      </div>
    </div>
  );
}

function getManagementRoleLabel(role: string) {
  if (role === "ADMIN") return "Admin hệ thống";
  if (role === "MANAGER") return "Manager chi nhánh";
  return role || "Quản trị";
}

function PageHeader({
  title,
  role,
  weekLabel,
  currentModeRoute,
}: {
  title: string;
  role: string;
  weekLabel: string;
  currentModeRoute: string;
}) {
  const roleLabel = getManagementRoleLabel(role);
  const roleDescription =
    role === "ADMIN"
      ? "Chọn chi nhánh rồi mở đúng bảng để xem lịch, phân ca hoặc kiểm soát thời gian đăng ký của staff."
      : "Theo dõi lịch của chi nhánh, phân ca và xử lý yêu cầu làm thay trong cùng một cụm màn hình.";

  return (
    <AdminSectionBlock>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-[4px] bg-[var(--cz-accent-soft)] px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[var(--cz-accent)]">
              {roleLabel}
            </span>
            <span className="text-xs font-semibold text-[var(--cz-text-muted)]">
              {weekLabel}
            </span>
          </div>
          <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-[var(--cz-text)]">
            {title}
          </h1>
          <p className="mt-0.5 text-sm text-[var(--cz-text-muted)]">
            {roleDescription}
          </p>
        </div>

        <ManagerScheduleTabs activeHref={currentModeRoute} role={role} />
      </div>
    </AdminSectionBlock>
  );
}

type ScheduleToastVariant = "success" | "warning" | "error";

function showScheduleToast(
  variant: ScheduleToastVariant,
  title: string,
  description: string,
) {
  const payload = { description, duration: 4200 };
  if (variant === "success") {
    notify.success(title, payload);
    return;
  }
  if (variant === "warning") {
    notify.warning(title, payload);
    return;
  }
  notify.error(title, payload);
}

function UrgentReviewCard({
  item,
  pendingAction,
  onApprove,
  onReject,
}: {
  item: IStaffUrgentRequestItem;
  pendingAction?: string | null;
  onApprove: (_id: number) => void;
  onReject: (_id: number) => void;
}) {
  const meta = getUrgentStatusMeta(item.status);

  return (
    <article
      id={`urgent-review-card-${item.id}`}
      className="rounded-[8px] border border-[var(--cz-border)] bg-[var(--cz-elevated)]/45 px-4 py-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-[5px] border border-[var(--cz-border)] bg-[var(--cz-window)] px-2 py-0.5 text-[11px] font-bold text-[var(--cz-text)]">
              {item.type === "LATE_ARRIVAL" ? (
                <CalendarDays size={13} />
              ) : (
                <AlertCircle size={13} />
              )}
              {getUrgentTypeLabel(item.type)}
            </span>
            <span className="text-sm font-bold text-[var(--cz-text)]">
              {item.requester.fullName}
            </span>
            <span className="text-xs text-[var(--cz-text-muted)]">
              · {item.shift.name} ({item.workDate} · {item.shift.startTime.slice(0, 5)}–{item.shift.endTime.slice(0, 5)})
            </span>
            {item.expectedArrivalTime ? (
              <span className="rounded-[4px] bg-[var(--cz-warning-soft)] px-1.5 py-0.5 text-[11px] font-bold text-[var(--cz-warning)]">
                Dự kiến {String(item.expectedArrivalTime).slice(0, 5)}
              </span>
            ) : null}
          </div>
          {item.reason ? (
            <p className="mt-1.5 text-xs text-[var(--cz-text-muted)]">
              Lý do: <span className="text-[var(--cz-text)]">{item.reason}</span>
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center rounded-[5px] px-2 py-0.5 text-[11px] font-bold ${meta.lightBadgeClass}`}
          >
            {meta.label}
          </span>
          <button
            type="button"
            disabled={pendingAction === `approve-${item.id}`}
            onClick={() => onApprove(item.id)}
            className="h-8 rounded-[6px] bg-[var(--cz-success)] px-3 text-xs font-bold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {pendingAction === `approve-${item.id}` ? "Đang duyệt..." : "Duyệt"}
          </button>
          <button
            type="button"
            disabled={pendingAction === `reject-${item.id}`}
            onClick={() => onReject(item.id)}
            className="h-8 rounded-[6px] border border-[var(--cz-danger)]/50 bg-[var(--cz-window)] px-3 text-xs font-bold text-[var(--cz-danger)] transition hover:bg-[var(--cz-danger-soft)] disabled:cursor-not-allowed disabled:opacity-45"
          >
            {pendingAction === `reject-${item.id}` ? "Đang xử lý..." : "Từ chối"}
          </button>
        </div>
      </div>
    </article>
  );
}

export default function StaffScheduleManagement({
  mode = "overview",
}: {
  mode?: StaffScheduleScreenMode;
}) {
  const searchParams = useSearchParams();
  const { user, loading } = useAuth();
  const n = useNotification();
  const { ConfirmDialog } = n;
  const queryClient = useQueryClient();

  const role = String(user?.role || "").toUpperCase();
  const isAdmin = role === "ADMIN";
  const isManager = role === "MANAGER";
  const isAssignMode = mode === "assign";
  const focusUrgentRequestId = Number(searchParams.get("focusUrgentRequest") || 0);

  const [weekOffset, setWeekOffset] = useState(() => (isAssignMode ? 1 : 0));
  const [selectedCinemaId, setSelectedCinemaId] = useState<number | null>(null);
  const [statusFilter, setStatusFilter] = useState<ScheduleStatus | "">("");
  const [selectedStaffId, setSelectedStaffId] = useState<number | null>(null);
  const [searchKeyword, setSearchKeyword] = useState("");
  const [pendingUrgentAction, setPendingUrgentAction] = useState<string | null>(null);
  const deferredKeyword = useDeferredValue(searchKeyword.trim().toLowerCase());

  const [selectedSchedule, setSelectedSchedule] =
    useState<IStaffScheduleItem | null>(null);
  const [openCreateShiftDialog, setOpenCreateShiftDialog] = useState(false);
  const [editingShift, setEditingShift] = useState<IStaffShiftTemplate | null>(null);
  const [form, setForm] = useState<ScheduleFormData>({
    staffId: null,
    shiftId: 0,
    workDate: "",
    status: ScheduleStatus.CONFIRMED,
  });

  const weekDays = useMemo(() => getWeekDays(weekOffset), [weekOffset]);
  const weekLabel = formatWeekRange(weekDays);
  const startDate = weekDays[0]?.iso ?? "";
  const endDate = weekDays[6]?.iso ?? "";

  const qCinemas = useQuery({
    ...Cinema.getCinemaPublic({ page: 1, perPage: 50 }),
    enabled: Boolean(user) && (isAdmin || isManager),
  });

  const cinemas: ICinema[] = useMemo(
    () => (Array.isArray(qCinemas.data?.data) ? qCinemas.data.data : []),
    [qCinemas.data],
  );

  const defaultAdminCinemaId = useMemo(
    () => (isAdmin ? normalizeNumber(cinemas[0]?.id) : null),
    [cinemas, isAdmin],
  );

  const managerCinemaId = useMemo(() => getManagerCinemaId(user), [user]);

  const effectiveCinemaId = isManager
    ? managerCinemaId
    : selectedCinemaId ?? defaultAdminCinemaId;

  const selectedCinemaName = useMemo(() => {
    if (isManager) {
      return resolveManagerCinemaName(user, cinemas, "Chưa xác định chi nhánh");
    }
    if (!effectiveCinemaId) return "Chưa chọn chi nhánh";
    return (
      cinemas.find((cinema) => Number(cinema.id) === Number(effectiveCinemaId))
        ?.name ?? `Chi nhánh #${effectiveCinemaId}`
    );
  }, [cinemas, effectiveCinemaId, isManager, user]);

  const qShifts = useQuery({
    ...Schedule.getShiftTemplates(),
    enabled: isAdmin || isManager,
  });

  const qStaffs = useQuery({
    ...User.getStaffs({
      page: 1,
      perPage: 300,
      cinemaId: effectiveCinemaId ?? undefined,
    }),
    enabled:
      Boolean(user) &&
      (isManager || (isAdmin && Boolean(effectiveCinemaId))),
  });

  const qSchedules = useQuery({
    ...Schedule.getCinemaSchedule({
      startDate,
      endDate,
      status: statusFilter || null,
      staffId: selectedStaffId,
      cinemaId: effectiveCinemaId,
    }),
    enabled:
      Boolean(user) &&
      (isManager || (isAdmin && Boolean(effectiveCinemaId))),
  });

  const qSwapReviews = useQuery({
    ...Schedule.getSwapRequests({
      box: "review",
      cinemaId: effectiveCinemaId,
    }),
    enabled: Boolean(user) && isManager && Boolean(effectiveCinemaId),
  });

  const qUrgentReviews = useQuery({
    ...Schedule.getUrgentRequests({
      box: "review",
      status: UrgentRequestStatus.PENDING_ADMIN_APPROVAL,
      cinemaId: effectiveCinemaId,
    }),
    enabled: Boolean(user) && (isManager || isAdmin) && Boolean(effectiveCinemaId),
    refetchInterval: 15000,
    staleTime: 5000,
  });

  const qRegistrationWindow = useQuery({
    ...Schedule.getRegistrationWindow(),
    enabled: Boolean(user) && isAdmin,
  });

  const shifts = useMemo(
    () => (Array.isArray(qShifts.data?.data) ? qShifts.data.data : []),
    [qShifts.data],
  );
  const schedules = useMemo(
    () => (Array.isArray(qSchedules.data?.data) ? qSchedules.data.data : []),
    [qSchedules.data],
  );
  const swapReviews: IStaffSwapRequestItem[] = useMemo(
    () => (Array.isArray(qSwapReviews.data?.data) ? qSwapReviews.data.data : []),
    [qSwapReviews.data],
  );
  const urgentReviews: IStaffUrgentRequestItem[] = useMemo(
    () => (Array.isArray(qUrgentReviews.data?.data) ? qUrgentReviews.data.data : []),
    [qUrgentReviews.data],
  );
  const registrationWindow: IStaffRegistrationWindow | null = useMemo(
    () => qRegistrationWindow.data?.data ?? null,
    [qRegistrationWindow.data],
  );
  const staffFromApi: IStaff[] = useMemo(
    () => (Array.isArray(qStaffs.data?.data) ? qStaffs.data.data.flat() : []),
    [qStaffs.data],
  );

  const baseStaffOptions = useMemo(() => {
    const mapped = staffFromApi.map((item) => toStaffOption(item, cinemas));
    return sortByName(mapped);
  }, [cinemas, staffFromApi]);

  const staffOptions = useMemo(() => {
    const map = new Map<number, StaffScheduleOption>();

    baseStaffOptions.forEach((item) => {
      map.set(item.id, item);
    });

    schedules.forEach((item) => {
      const existing = map.get(item.staff.id);
      map.set(item.staff.id, toStaffOptionFromSchedule(item, existing));
    });

    return sortByName([...map.values()]);
  }, [baseStaffOptions, schedules]);

  useEffect(() => {
    if (!focusUrgentRequestId || !urgentReviews.length) return;

    const timer = window.setTimeout(() => {
      document
        .getElementById(`urgent-review-card-${focusUrgentRequestId}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 160);

    return () => window.clearTimeout(timer);
  }, [focusUrgentRequestId, urgentReviews.length]);

  const effectiveSelectedStaffId = useMemo(() => {
    if (!selectedStaffId) return null;
    return staffOptions.some((item) => Number(item.id) === Number(selectedStaffId))
      ? selectedStaffId
      : null;
  }, [selectedStaffId, staffOptions]);

  const filteredRows = useMemo(() => {
    let rows = [...staffOptions];

    if (effectiveSelectedStaffId) {
      rows = rows.filter(
        (item) => Number(item.id) === Number(effectiveSelectedStaffId),
      );
    }

    if (deferredKeyword) {
      rows = rows.filter((item) => {
        const haystack = [
          item.fullName,
          item.position,
          item.roleName,
          item.cinemaName,
        ]
          .join(" ")
          .toLowerCase();

        return haystack.includes(deferredKeyword);
      });
    }

    return rows;
  }, [deferredKeyword, effectiveSelectedStaffId, staffOptions]);

  const schedulesByCell = useMemo(
    () => groupSchedulesByCell(schedules),
    [schedules],
  );

  const getProjectedLoadWarning = (
    staffId: number | null | undefined,
    workDate: string,
    shiftId: number,
    replaceScheduleId?: number | null,
  ) => {
    const normalizedStaffId = Number(staffId || 0);
    const normalizedShiftId = Number(shiftId || 0);
    if (!normalizedStaffId || !workDate || !normalizedShiftId) {
      return null;
    }

    const nextShift =
      shifts.find((item) => Number(item.id) === normalizedShiftId) ?? null;
    if (!nextShift) {
      return null;
    }

    const cellItems =
      schedulesByCell.get(`${normalizedStaffId}__${workDate}`) ?? [];
    const baseItems = replaceScheduleId
      ? cellItems.filter((item) => Number(item.id) !== Number(replaceScheduleId))
      : cellItems;

    const alreadyHasSameShift = baseItems.some(
      (item) =>
        item.status !== ScheduleStatus.CANCELLED &&
        Number(item.shift.id) === normalizedShiftId,
    );

    const summary = alreadyHasSameShift
      ? summarizeCellLoad(baseItems)
      : buildProjectedCellLoadSummary(baseItems, nextShift);

    if (!summary.exceedsHourLimit && !summary.exceedsShiftLimit) {
      return null;
    }

    const messages: string[] = [];
    if (summary.exceedsShiftLimit) {
      messages.push(
        `Nhân viên này sẽ có ${summary.activeCount} ca trong ngày, vượt ngưỡng ${STAFF_SCHEDULE_MAX_ACTIVE_SHIFTS_PER_DAY} ca/ngày.`,
      );
    }
    if (summary.exceedsHourLimit) {
      messages.push(
        `Tổng thời lượng dự kiến ${summary.activeHours.toFixed(1)}h, vượt ngưỡng ${STAFF_SCHEDULE_MAX_ACTIVE_HOURS_PER_DAY}h/ngày.`,
      );
    }

    return messages.join(" ");
  };

  const boardEmptyState = useMemo(() => {
    if (isAdmin && !effectiveCinemaId) {
      return { title: "Chưa chọn chi nhánh", description: "" };
    }

    if (qStaffs.isError) {
      return { title: "Không tải được nhân viên", description: "" };
    }

    if (!staffOptions.length) {
      return { title: "Không có nhân viên", description: "" };
    }

    return { title: "Không có dữ liệu", description: "" };
  }, [effectiveCinemaId, isAdmin, qStaffs.isError, staffOptions.length]);

  const upsertMutation = useMutation({
    mutationFn: (payload: ScheduleFormData) =>
      Schedule.upsert(payload).then((response) => response.data),
    onSuccess: (response) => {
      showScheduleToast(
        "success",
        "Phân ca thành công",
        response.message || "Lịch làm đã được cập nhật vào hệ thống.",
      );
      setSelectedSchedule(null);
      setForm({
        staffId: effectiveSelectedStaffId ?? null,
        shiftId: Number(shifts[0]?.id || 0),
        workDate: "",
        status: ScheduleStatus.CONFIRMED,
      });
      queryClient.invalidateQueries({
        queryKey: [Schedule.queryKeys.cinemaSchedule],
      });
      queryClient.invalidateQueries({
        queryKey: [Schedule.queryKeys.mySchedule],
      });
    },
    onError: (error) => {
      showScheduleToast("error", "Không thể lưu phân ca", getErrorMessage(error));
    },
  });

  const createShiftMutation = useMutation({
    mutationFn: (payload: CreateWorkShiftPayload) =>
      WorkShift.create(payload).then((response) => response.data),
    onSuccess: (response) => {
      showScheduleToast(
        "success",
        "Tạo ca mẫu thành công",
        response.message || "Ca mẫu mới đã sẵn sàng để sử dụng khi phân công.",
      );
      setEditingShift(null);
      setOpenCreateShiftDialog(false);
      queryClient.invalidateQueries({
        queryKey: [Schedule.queryKeys.shifts],
      });
    },
    onError: (error) => {
      showScheduleToast("error", "Không thể tạo ca mẫu", getErrorMessage(error));
    },
  });

  const updateShiftMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: number;
      payload: CreateWorkShiftPayload;
    }) => WorkShift.update(id, payload).then((response) => response.data),
    onSuccess: (response) => {
      showScheduleToast(
        "success",
        "Cập nhật ca mẫu thành công",
        response.message || "Ca mẫu đã được cập nhật.",
      );
      setEditingShift(null);
      setOpenCreateShiftDialog(false);
      queryClient.invalidateQueries({
        queryKey: [Schedule.queryKeys.shifts],
      });
      queryClient.invalidateQueries({
        queryKey: [Schedule.queryKeys.cinemaSchedule],
      });
      queryClient.invalidateQueries({
        queryKey: [Schedule.queryKeys.mySchedule],
      });
    },
    onError: (error) => {
      showScheduleToast("error", "Không thể cập nhật ca mẫu", getErrorMessage(error));
    },
  });

  const deleteShiftMutation = useMutation({
    mutationFn: (shiftId: number) =>
      WorkShift.delete(shiftId).then((response) => response.data),
    onSuccess: (response) => {
      showScheduleToast(
        "success",
        "Xóa ca mẫu thành công",
        response.message || "Ca mẫu đã được xóa khỏi hệ thống.",
      );
      setEditingShift(null);
      setOpenCreateShiftDialog(false);
      queryClient.invalidateQueries({
        queryKey: [Schedule.queryKeys.shifts],
      });
    },
    onError: (error) => {
      showScheduleToast("error", "Không thể xóa ca mẫu", getErrorMessage(error));
    },
  });

  const updateRegistrationWindowMutation = useMutation({
    mutationFn: (forceOpen: boolean) =>
      Schedule.updateRegistrationWindow(forceOpen).then((response) => response.data),
    onSuccess: (response, forceOpen) => {
      showScheduleToast(
        "success",
        forceOpen ? "Đã mở đăng ký ngay" : "Đã bật lại cuối tuần",
        response.message ||
          (forceOpen
            ? "Staff có thể đăng ký tuần sau ngay hôm nay."
            : "Staff chỉ đăng ký vào thứ 7, chủ nhật."),
      );
      queryClient.invalidateQueries({
        queryKey: [Schedule.queryKeys.registrationWindow],
      });
    },
    onError: (error) => {
      showScheduleToast(
        "error",
        "Không thể đổi chế độ đăng ký",
        getErrorMessage(error),
      );
    },
  });

  const reviewUrgentMutation = useMutation({
    mutationFn: ({
      id,
      action,
    }: {
      id: number;
      action: "APPROVE" | "REJECT";
    }) => Schedule.reviewUrgentRequest(id, action).then((response) => response.data),
    onMutate: ({ id, action }) => {
      const token = `${action.toLowerCase()}-${id}`;
      setPendingUrgentAction(token);
      return { token };
    },
    onSuccess: (response, variables) => {
      showScheduleToast(
        "success",
        variables.action === "APPROVE" ? "Đã duyệt yêu cầu khẩn" : "Đã từ chối yêu cầu khẩn",
        response.message || "Yêu cầu khẩn đã được cập nhật.",
      );
      queryClient.invalidateQueries({
        queryKey: [Schedule.queryKeys.urgentRequests],
      });
      queryClient.invalidateQueries({
        queryKey: [Schedule.queryKeys.cinemaSchedule],
      });
      queryClient.invalidateQueries({
        queryKey: [Schedule.queryKeys.mySchedule],
      });
    },
    onError: (error) => {
      showScheduleToast("error", "Không thể xử lý yêu cầu khẩn", getErrorMessage(error));
    },
    onSettled: () => {
      setPendingUrgentAction(null);
    },
  });

  const getFormTargetShift = () => {
    if (form.status === ScheduleStatus.CANCELLED) {
      return selectedSchedule?.shift ?? null;
    }

    return shifts.find((item) => Number(item.id) === Number(form.shiftId || 0)) ?? null;
  };

  const getShiftTemplateById = (shiftId: number) =>
    shifts.find((item) => Number(item.id) === Number(shiftId)) ?? null;

  const patchForm = (patch: Partial<ScheduleFormData>) => {
    const shouldResetSelection =
      Object.prototype.hasOwnProperty.call(patch, "staffId") ||
      Object.prototype.hasOwnProperty.call(patch, "shiftId") ||
      Object.prototype.hasOwnProperty.call(patch, "workDate");

    if (shouldResetSelection) {
      setSelectedSchedule(null);
    }

    setForm((prev) => ({
      ...prev,
      ...patch,
      ...(shouldResetSelection && prev.status === ScheduleStatus.CANCELLED
        ? { status: ScheduleStatus.CONFIRMED }
        : {}),
    }));
  };

  const openAssignSelection = (
    staff: StaffScheduleOption,
    workDate: string,
    schedule?: IStaffScheduleItem | null,
  ) => {
    setSelectedSchedule(schedule ?? null);
    setForm({
      staffId: staff.id,
      shiftId: Number(schedule?.shift?.id || shifts[0]?.id || 0),
      workDate,
      status:
        schedule?.status === ScheduleStatus.CANCELLED
          ? ScheduleStatus.CANCELLED
          : ScheduleStatus.CONFIRMED,
    });
  };

  const clearAssignSelection = () => {
    const today = toIsoDate(new Date());
    const preferredDay =
      weekDays.find((item) => item.iso >= today)?.iso ?? weekDays[0]?.iso ?? "";

    setSelectedSchedule(null);
    setForm({
      staffId: effectiveSelectedStaffId ?? null,
      shiftId: Number(shifts[0]?.id || 0),
      workDate: preferredDay,
      status: ScheduleStatus.CONFIRMED,
    });
  };

  const handleSubmit = () => {
    const targetShift = getFormTargetShift();
    const writeValidationMessage = getShiftWriteValidationMessage(
      form.workDate,
      targetShift,
    );
    if (writeValidationMessage || !canWriteShiftSchedule(form.workDate, targetShift)) {
      showScheduleToast(
        "warning",
        "Không thể thêm lịch vào thời gian đã qua",
        writeValidationMessage ||
          "Ca này đã bắt đầu hoặc đã qua. Hãy chọn ca khác còn hiệu lực.",
      );
      return;
    }

    if (form.status !== ScheduleStatus.CANCELLED) {
      const warning = getProjectedLoadWarning(
        form.staffId,
        form.workDate,
        form.shiftId,
        selectedSchedule?.id ?? null,
      );

      if (warning) {
        showScheduleToast("warning", "Cảnh báo tải ca", warning);
      }
    }

    upsertMutation.mutate(form);
  };

  const handleQuickAssign = (
    staff: StaffScheduleOption,
    workDate: string,
    shiftId: number,
  ) => {
    const targetShift = getShiftTemplateById(shiftId);
    const writeValidationMessage = getShiftWriteValidationMessage(
      workDate,
      targetShift,
    );
    if (writeValidationMessage || !canWriteShiftSchedule(workDate, targetShift)) {
      showScheduleToast(
        "warning",
        "Không thể thêm lịch vào thời gian đã qua",
        writeValidationMessage ||
          "Ca này đã bắt đầu hoặc đã qua nên không thể phân công thêm.",
      );
      return;
    }

    const warning = getProjectedLoadWarning(staff.id, workDate, shiftId, null);
    if (warning) {
      showScheduleToast("warning", "Cảnh báo tải ca", warning);
    }

    setSelectedSchedule(null);
    setForm({
      staffId: staff.id,
      shiftId,
      workDate,
      status: ScheduleStatus.CONFIRMED,
    });

    upsertMutation.mutate({
      staffId: staff.id,
      shiftId,
      workDate,
      status: ScheduleStatus.CONFIRMED,
    });
  };

  const requestReviewUrgent = (id: number, action: "APPROVE" | "REJECT") => {
    n.confirm(
      action === "APPROVE"
        ? "Duyệt yêu cầu khẩn này?"
        : "Từ chối yêu cầu khẩn này?",
      {
        title: "Xác nhận",
        confirmText: action === "APPROVE" ? "Duyệt" : "Từ chối",
        cancelText: "Quay lại",
        onConfirm: () => reviewUrgentMutation.mutate({ id, action }),
      },
    );
  };

  const handleOpenCreateShiftDialog = () => {
    setEditingShift(null);
    setOpenCreateShiftDialog(true);
  };

  const handleOpenEditShiftDialog = (shift: IStaffShiftTemplate) => {
    setEditingShift(shift);
    setOpenCreateShiftDialog(true);
  };

  const handleCloseShiftDialog = () => {
    if (createShiftMutation.isPending || updateShiftMutation.isPending) {
      return;
    }
    setEditingShift(null);
    setOpenCreateShiftDialog(false);
  };

  const handleSubmitShift = (payload: CreateWorkShiftPayload) => {
    if (editingShift?.id) {
      updateShiftMutation.mutate({
        id: Number(editingShift.id),
        payload,
      });
      return;
    }

    createShiftMutation.mutate(payload);
  };

  const handleDeleteShift = (shift: IStaffShiftTemplate) => {
    if (deleteShiftMutation.isPending) {
      return;
    }

    n.confirm(`Bạn có chắc muốn xóa ca mẫu "${shift.name}" không?`, {
      title: "Xác nhận",
      confirmText: "Xóa ca mẫu",
      cancelText: "Quay lại",
      onConfirm: () => deleteShiftMutation.mutate(Number(shift.id)),
    });
  };

  const resetFilters = () => {
    setSelectedStaffId(null);
    setStatusFilter("");
    setSearchKeyword("");
  };

  const currentLoadWarning =
    form.status === ScheduleStatus.CANCELLED ||
    !form.staffId ||
    !form.workDate ||
    !form.shiftId
      ? null
      : getProjectedLoadWarning(
          form.staffId,
          form.workDate,
          form.shiftId,
          selectedSchedule?.id ?? null,
        );

  const currentModeRoute = isAssignMode
    ? "/admin/staff-schedules/assign"
    : "/admin/staff-schedules";

  if (loading) {
    return (
      <div
        className={`${staffScheduleRoboto.className} ${staffScheduleSurface} px-6 py-10 text-sm font-semibold text-[var(--cz-text-muted)]`}
      >
        Đang tải...
      </div>
    );
  }

  if (!isAdmin && !isManager) {
    return (
      <div
        className={`${staffScheduleRoboto.className} rounded-[6px] border border-[var(--cz-warning)]/40 bg-[var(--cz-window)] px-6 py-6 text-sm text-[var(--cz-warning)]`}
      >
        Không có quyền truy cập.
      </div>
    );
  }

  const errorMessage = qSchedules.isError
    ? getErrorMessage((qSchedules as any).error)
    : qStaffs.isError
      ? getErrorMessage((qStaffs as any).error)
      : qShifts.isError
        ? getErrorMessage((qShifts as any).error)
        : qUrgentReviews.isError
          ? getErrorMessage((qUrgentReviews as any).error)
        : isAdmin && qRegistrationWindow.isError
          ? getErrorMessage((qRegistrationWindow as any).error)
        : qSwapReviews.isError
          ? getErrorMessage((qSwapReviews as any).error)
        : qCinemas.isError
          ? getErrorMessage((qCinemas as any).error)
          : "";

  const registrationWindowPanel =
    isAdmin && (qRegistrationWindow.isLoading || registrationWindow) ? (
      <AdminSectionBlock
        sx={{
          py: 1.5,
          bgcolor: "background.default",
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 2,
        }}
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-sm font-bold text-[var(--cz-text)]">
            Mở đăng ký ca:
          </span>
          <span
            className={`rounded-[4px] border px-2.5 py-0.5 text-xs font-bold ${
              registrationWindow?.forceOpen
                ? "border-[var(--cz-success)]/40 bg-[var(--cz-success-soft)] text-[var(--cz-success)]"
                : "border-[var(--cz-border)] bg-[var(--cz-elevated)] text-[var(--cz-text-muted)]"
            }`}
          >
            {qRegistrationWindow.isLoading
              ? "Đang tải..."
              : registrationWindow?.forceOpen
                ? "Đang mở thủ công"
                : "Theo cuối tuần (T7, CN)"}
          </span>
          <span className="text-xs text-[var(--cz-text-muted)]">
            {registrationWindow?.forceOpen
              ? "Staff được đăng ký tuần sau ngay hôm nay."
              : "Staff chỉ đăng ký vào thứ 7, chủ nhật."}
          </span>
        </div>

        <AppButton
          size="small"
          variantType={registrationWindow?.forceOpen ? "outline" : "primary"}
          loading={updateRegistrationWindowMutation.isPending}
          disabled={qRegistrationWindow.isLoading}
          onClick={() =>
            updateRegistrationWindowMutation.mutate(
              !Boolean(registrationWindow?.forceOpen),
            )
          }
          sx={{ py: 0.6, px: 2 }}
        >
          {registrationWindow?.forceOpen ? "Tắt mở ngay" : "Mở đăng ký ngay"}
        </AppButton>
      </AdminSectionBlock>
    ) : null;

  const swapReviewPanel =
    isManager && swapReviews.length > 0 ? (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-[var(--cz-warning)]/40 bg-[var(--cz-warning-soft)] px-4 py-3">
        <div className="text-sm font-semibold text-[var(--cz-text)]">
          Có <strong className="text-[var(--cz-warning)]">{swapReviews.length}</strong> yêu cầu nhờ làm thay chờ duyệt tại {selectedCinemaName}.
        </div>
        <Link
          href="/admin/staff-schedules/swaps"
          className="inline-flex h-8 items-center justify-center rounded-[6px] bg-[var(--cz-accent)] px-3.5 text-xs font-bold text-white transition hover:bg-[var(--cz-accent-hover)]"
        >
          Mở duyệt làm thay
        </Link>
      </div>
    ) : null;

  const urgentReviewPanel =
    (isManager || isAdmin) && urgentReviews.length > 0 ? (
      <div className="space-y-2.5">
        <div className="text-sm font-extrabold text-[var(--cz-text)]">
          Yêu cầu xin nghỉ khẩn & xin đi muộn ({urgentReviews.length})
        </div>
        <div className="space-y-2">
          {urgentReviews.map((item) => (
            <UrgentReviewCard
              key={item.id}
              item={item}
              pendingAction={pendingUrgentAction}
              onApprove={(id) => requestReviewUrgent(id, "APPROVE")}
              onReject={(id) => requestReviewUrgent(id, "REJECT")}
            />
          ))}
        </div>
      </div>
    ) : null;

  const filters = (
    <AdminSectionBlock>
      <div className="grid gap-3 xl:grid-cols-[240px_minmax(0,1fr)_200px_190px_280px] xl:items-end">
        <div>
          <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--cz-text-muted)]">
            <Building2 size={13} />
            Chi nhánh
          </div>
          {isAdmin ? (
            <select
              value={effectiveCinemaId ?? ""}
              onChange={(event) => {
                setSelectedCinemaId(Number(event.target.value) || null);
                setSelectedStaffId(null);
                setSearchKeyword("");
              }}
              className={fieldClass}
            >
              {cinemas.map((cinema) => (
                <option key={cinema.id} value={cinema.id}>
                  {cinema.name}
                </option>
              ))}
            </select>
          ) : (
            <div className="flex h-10 items-center rounded-[6px] border border-[var(--cz-border)] bg-[var(--cz-elevated)] px-3 text-sm font-semibold text-[var(--cz-text)]">
              {selectedCinemaName}
            </div>
          )}
        </div>

        <div>
          <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[var(--cz-text-muted)]">
            Tìm kiếm
          </label>
          <input
            value={searchKeyword}
            onChange={(event) => setSearchKeyword(event.target.value)}
            placeholder="Tìm nhân viên..."
            className={fieldClass}
          />
        </div>

        <div>
          <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[var(--cz-text-muted)]">
            Nhân viên
          </label>
          <select
            value={effectiveSelectedStaffId ?? 0}
            onChange={(event) =>
              setSelectedStaffId(Number(event.target.value) || null)
            }
            className={fieldClass}
          >
            <option value={0}>Tất cả</option>
            {staffOptions.map((item) => (
              <option key={item.id} value={item.id}>
                {item.fullName}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[var(--cz-text-muted)]">
            Trạng thái
          </label>
          <select
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter((event.target.value as ScheduleStatus | "") || "")
            }
            className={fieldClass}
          >
            <option value="">Tất cả</option>
            <option value={ScheduleStatus.ASSIGNED}>Chờ duyệt</option>
            <option value={ScheduleStatus.CONFIRMED}>Đã chốt</option>
            <option value={ScheduleStatus.CANCELLED}>Đã huỷ</option>
          </select>
        </div>

        <div className="flex items-end gap-2">
          <div className="flex-1">
            <WeekSwitcher
              weekLabel={weekLabel}
              onPrev={() => setWeekOffset((prev) => prev - 1)}
              onCurrent={() => setWeekOffset(0)}
              onNext={() => setWeekOffset((prev) => prev + 1)}
            />
          </div>
          <AppButton
            size="small"
            variantType="outline"
            onClick={resetFilters}
            sx={{ height: 38, px: 1.5, whiteSpace: "nowrap", flexShrink: 0 }}
          >
            Xoá lọc
          </AppButton>
        </div>
      </div>
    </AdminSectionBlock>
  );

  if (isAssignMode) {
    return (
      <AdminSection className={staffScheduleRoboto.className}>
        <ConfirmDialog />
        <PageHeader
          title="Phân ca"
          role={role}
          weekLabel={weekLabel}
          currentModeRoute={currentModeRoute}
        />

        {filters}
        {registrationWindowPanel}

        {errorMessage ? (
          <AdminSectionBlock>
            <div className="text-sm font-semibold text-[var(--cz-danger)]">
              {errorMessage}
            </div>
          </AdminSectionBlock>
        ) : null}

        {swapReviewPanel ? (
          <AdminSectionBlock>{swapReviewPanel}</AdminSectionBlock>
        ) : null}
        {urgentReviewPanel ? (
          <AdminSectionBlock>{urgentReviewPanel}</AdminSectionBlock>
        ) : null}

        <AdminSectionBlock noBorder>
          <div className="grid gap-4 2xl:grid-cols-[minmax(0,1fr)_390px]">
            <div className="min-w-0">
              <StaffScheduleAssignBoard
                weekDays={weekDays}
                rows={filteredRows}
                schedules={schedules}
                schedulesByCell={schedulesByCell}
                shifts={shifts}
                cinemas={cinemas}
                emptyTitle={boardEmptyState.title}
                emptyDescription=""
                onOpenCell={openAssignSelection}
                onQuickAssign={handleQuickAssign}
                onOpenCreateShift={handleOpenCreateShiftDialog}
                onEditShift={handleOpenEditShiftDialog}
                onDeleteShift={handleDeleteShift}
                quickAssignPending={upsertMutation.isPending}
                shiftTemplatePending={
                  createShiftMutation.isPending ||
                  updateShiftMutation.isPending ||
                  deleteShiftMutation.isPending
                }
              />
            </div>

            <AssignStaffPanel
              form={form}
              onChange={patchForm}
              onSubmit={handleSubmit}
              onReset={clearAssignSelection}
              shifts={shifts}
              staffOptions={staffOptions}
              selectedSchedule={selectedSchedule}
              submitting={upsertMutation.isPending}
              warningMessage={currentLoadWarning}
            />
          </div>
        </AdminSectionBlock>

        <CreateWorkShiftDialog
          open={openCreateShiftDialog}
          onClose={handleCloseShiftDialog}
          mode={editingShift ? "edit" : "create"}
          initialValues={editingShift}
          onSubmit={handleSubmitShift}
          submitting={createShiftMutation.isPending || updateShiftMutation.isPending}
        />
      </AdminSection>
    );
  }

  return (
    <AdminSection className={staffScheduleRoboto.className}>
      <ConfirmDialog />
      <PageHeader
        title="Lịch làm tuần"
        role={role}
        weekLabel={weekLabel}
        currentModeRoute={currentModeRoute}
      />

      {filters}
      {registrationWindowPanel}

      {errorMessage ? (
        <AdminSectionBlock>
          <div className="text-sm font-semibold text-[var(--cz-danger)]">
            {errorMessage}
          </div>
        </AdminSectionBlock>
      ) : null}

      {swapReviewPanel ? (
        <AdminSectionBlock>{swapReviewPanel}</AdminSectionBlock>
      ) : null}
      {urgentReviewPanel ? (
        <AdminSectionBlock>{urgentReviewPanel}</AdminSectionBlock>
      ) : null}

      <AdminSectionBlock noBorder noPadding>
        <StaffScheduleThisWeek
          weekDays={weekDays}
          rows={filteredRows}
          schedules={schedules}
          schedulesByCell={schedulesByCell}
          cinemas={cinemas}
          emptyTitle={boardEmptyState.title}
          emptyDescription=""
          interactive={false}
          hideCancelledCards
          embedded
          onOpenCell={() => undefined}
        />
      </AdminSectionBlock>
    </AdminSection>
  );
}

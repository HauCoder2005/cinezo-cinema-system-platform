"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useAuth } from "@/contexts/AuthContext";
import { useNotification } from "@/hooks/useNotification";
import AppConfirmDialog from "@/components/common/AppConfirmDialog";
import { AdminSection, AdminSectionBlock } from "@/components/common/AdminSection";
import { IconSwapShift } from "@/components/icons/CinezoIcons";
import {
  Schedule,
  ScheduleStatus,
  type IStaffScheduleItem,
  type IStaffSwapRequestItem,
  type ISwapCandidate,
  SwapRequestStatus,
} from "@/types/data/staff/schedule";

import {
  addDays,
  canWriteShiftSchedule,
  formatDateLong,
  formatShiftRange,
  getErrorMessage,
  getInitials,
  getPositionLabel,
  getSwapStatusMeta,
  toIsoDate,
} from "./staffScheduleUtils";
import StaffSelfTabs from "./StaffSelfTabs";

type SwapListTab = "incoming" | "outgoing";

function SwapRequestRow({
  item,
  variant,
  highlight,
  pendingAction,
  onAccept,
  onReject,
  onCancel,
}: {
  item: IStaffSwapRequestItem;
  variant: "incoming" | "outgoing";
  highlight?: boolean;
  pendingAction?: string | null;
  onAccept?: (_id: number) => void;
  onReject?: (_id: number) => void;
  onCancel?: (_id: number) => void;
}) {
  const meta = getSwapStatusMeta(item.status);
  const actor = variant === "incoming" ? item.requester : item.target;
  const actorPrefix = variant === "incoming" ? "Từ" : "Nhờ";
  const canRespond =
    variant === "incoming" &&
    item.status === SwapRequestStatus.PENDING_STAFF_RESPONSE;
  const canCancel =
    variant === "outgoing" &&
    (item.status === SwapRequestStatus.PENDING_STAFF_RESPONSE ||
      item.status === SwapRequestStatus.PENDING_ADMIN_APPROVAL);

  return (
    <article
      id={`swap-request-card-${item.id}`}
      className={`rounded-[8px] border border-[var(--cz-border)] bg-[var(--cz-elevated)]/45 p-3.5 transition ${
        highlight ? "ring-2 ring-[var(--cz-accent)]/50" : ""
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[7px] border border-[var(--cz-border)] bg-[var(--cz-window)] text-xs font-extrabold text-[var(--cz-text)]">
            {getInitials(actor.fullName)}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-[var(--cz-text-muted)]">
                {actorPrefix}
              </span>
              <span className="truncate text-sm font-bold text-[var(--cz-text)]">
                {actor.fullName}
              </span>
              <span className="text-xs text-[var(--cz-text-muted)]">
                ({getPositionLabel(actor.position || actor.roleName)})
              </span>
            </div>

            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--cz-text-muted)]">
              <span className="font-bold text-[var(--cz-text)]">{item.shift.name}</span>
              <span>·</span>
              <span>{formatDateLong(item.workDate)}</span>
              <span>·</span>
              <span className="font-mono">{formatShiftRange(item.shift)}</span>
            </div>

            {item.note?.trim() ? (
              <p className="mt-1.5 text-xs leading-5 text-[var(--cz-text-muted)]">
                Lý do: <span className="text-[var(--cz-text)]">{item.note.trim()}</span>
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center rounded-[5px] px-2 py-0.5 text-[11px] font-bold ${meta.lightBadgeClass}`}
          >
            {meta.label}
          </span>

          {canRespond ? (
            <>
              <button
                type="button"
                disabled={pendingAction === `accept-${item.id}`}
                onClick={() => onAccept?.(item.id)}
                className="h-8 rounded-[6px] bg-[var(--cz-success)] px-3 text-xs font-bold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
              >
                {pendingAction === `accept-${item.id}` ? "Đang xử lý..." : "Đồng ý"}
              </button>
              <button
                type="button"
                disabled={pendingAction === `reject-${item.id}`}
                onClick={() => onReject?.(item.id)}
                className="h-8 rounded-[6px] border border-[var(--cz-danger)]/50 bg-[var(--cz-window)] px-3 text-xs font-bold text-[var(--cz-danger)] transition hover:bg-[var(--cz-danger-soft)] disabled:cursor-not-allowed disabled:opacity-45"
              >
                {pendingAction === `reject-${item.id}` ? "Đang xử lý..." : "Từ chối"}
              </button>
            </>
          ) : null}

          {canCancel ? (
            <button
              type="button"
              disabled={pendingAction === `cancel-${item.id}`}
              onClick={() => onCancel?.(item.id)}
              className="h-8 rounded-[6px] border border-[var(--cz-border-strong)] bg-[var(--cz-window)] px-3 text-xs font-bold text-[var(--cz-text-muted)] transition hover:border-[var(--cz-danger)] hover:text-[var(--cz-danger)] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {pendingAction === `cancel-${item.id}` ? "Đang hủy..." : "Hủy"}
            </button>
          ) : null}
        </div>
      </div>
    </article>
  );
}

export default function StaffSwapCenter() {
  const { user, loading } = useAuth();
  const n = useNotification();
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();

  const role = String(user?.role || "").toUpperCase();
  const isStaff = role === "STAFF";
  const todayIso = toIsoDate(new Date());
  const focusRequestId = Number(searchParams.get("focusRequest") || 0);

  const [selectedSwapScheduleId, setSelectedSwapScheduleId] = useState<number>(0);
  const [selectedSwapTargetId, setSelectedSwapTargetId] = useState<number>(0);
  const [swapNote, setSwapNote] = useState("");
  const [pendingSwapAction, setPendingSwapAction] = useState<string | null>(null);
  const [listTab, setListTab] = useState<SwapListTab>("incoming");

  const qMySwapSchedule = useQuery({
    ...Schedule.getMySchedule({
      startDate: todayIso,
      endDate: toIsoDate(addDays(new Date(), 21)),
    }),
    enabled: isStaff,
  });

  const qIncomingSwapRequests = useQuery({
    ...Schedule.getSwapRequests({ box: "incoming" }),
    enabled: isStaff,
    refetchInterval: 45000,
    staleTime: 15000,
  });

  const qOutgoingSwapRequests = useQuery({
    ...Schedule.getSwapRequests({ box: "outgoing" }),
    enabled: isStaff,
    refetchInterval: 45000,
    staleTime: 15000,
  });

  const mySwapScheduleItems: IStaffScheduleItem[] = useMemo(
    () => (Array.isArray(qMySwapSchedule.data?.data) ? qMySwapSchedule.data.data : []),
    [qMySwapSchedule.data],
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

  const swappableItems = useMemo(
    () =>
      mySwapScheduleItems
        .filter((item) => item.status === ScheduleStatus.CONFIRMED)
        .filter((item) => canWriteShiftSchedule(item.workDate, item.shift))
        .sort((left, right) => {
          const dateCompare = String(left.workDate).localeCompare(String(right.workDate));
          if (dateCompare !== 0) return dateCompare;
          return String(left.shift.startTime).localeCompare(String(right.shift.startTime));
        }),
    [mySwapScheduleItems],
  );

  const effectiveSelectedSwapScheduleId = useMemo(() => {
    if (!swappableItems.length) return 0;
    return swappableItems.some((item) => Number(item.id) === Number(selectedSwapScheduleId))
      ? Number(selectedSwapScheduleId)
      : Number(swappableItems[0]?.id || 0);
  }, [selectedSwapScheduleId, swappableItems]);

  const qSwapCandidates = useQuery({
    ...Schedule.getSwapCandidates(effectiveSelectedSwapScheduleId),
    enabled: isStaff && effectiveSelectedSwapScheduleId > 0,
  });

  const swapCandidates: ISwapCandidate[] = useMemo(
    () => (Array.isArray(qSwapCandidates.data?.data) ? qSwapCandidates.data.data : []),
    [qSwapCandidates.data],
  );

  const selectedSwapSchedule =
    swappableItems.find(
      (item) => Number(item.id) === Number(effectiveSelectedSwapScheduleId),
    ) ??
    swappableItems[0] ??
    null;

  const effectiveSelectedSwapTargetId = useMemo(() => {
    if (!swapCandidates.length) return 0;
    return swapCandidates.some((item) => Number(item.id) === Number(selectedSwapTargetId))
      ? Number(selectedSwapTargetId)
      : Number(swapCandidates[0]?.id || 0);
  }, [selectedSwapTargetId, swapCandidates]);

  const selectedSwapTarget =
    swapCandidates.find(
      (item) => Number(item.id) === Number(effectiveSelectedSwapTargetId),
    ) ?? null;

  const orderedIncomingSwapRequests = useMemo(() => {
    const toTimestamp = (item: IStaffSwapRequestItem) => {
      const value = item.updatedAt || item.createdAt || item.workDate;
      return value ? new Date(value).getTime() : 0;
    };

    return [...incomingSwapRequests].sort((left, right) => {
      const leftFocused = Number(left.id === focusRequestId);
      const rightFocused = Number(right.id === focusRequestId);
      if (leftFocused !== rightFocused) return rightFocused - leftFocused;

      const leftPending = Number(left.status === SwapRequestStatus.PENDING_STAFF_RESPONSE);
      const rightPending = Number(right.status === SwapRequestStatus.PENDING_STAFF_RESPONSE);
      if (leftPending !== rightPending) return rightPending - leftPending;

      return toTimestamp(right) - toTimestamp(left);
    });
  }, [focusRequestId, incomingSwapRequests]);

  const pendingIncomingCount = useMemo(
    () =>
      orderedIncomingSwapRequests.filter(
        (item) => item.status === SwapRequestStatus.PENDING_STAFF_RESPONSE,
      ).length,
    [orderedIncomingSwapRequests],
  );

  const orderedOutgoingSwapRequests = useMemo(() => {
    const toTimestamp = (item: IStaffSwapRequestItem) => {
      const value = item.updatedAt || item.createdAt || item.workDate;
      return value ? new Date(value).getTime() : 0;
    };

    return [...outgoingSwapRequests].sort(
      (left, right) => toTimestamp(right) - toTimestamp(left),
    );
  }, [outgoingSwapRequests]);

  const activeListTab: SwapListTab =
    focusRequestId > 0 &&
    orderedOutgoingSwapRequests.some((item) => Number(item.id) === focusRequestId)
      ? "outgoing"
      : listTab;

  useEffect(() => {
    if (!focusRequestId) return;
    const timer = window.setTimeout(() => {
      document
        .getElementById(`swap-request-card-${focusRequestId}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 160);
    return () => window.clearTimeout(timer);
  }, [focusRequestId, incomingSwapRequests.length, outgoingSwapRequests.length]);

  const createSwapMutation = useMutation({
    mutationFn: () =>
      Schedule.createSwapRequest({
        scheduleId: Number(selectedSwapSchedule?.id || 0),
        targetStaffId: Number(effectiveSelectedSwapTargetId || 0),
        note: swapNote.trim() || null,
      }).then((response) => response.data),
    onSuccess: (response) => {
      n.success(response.message || "Đã gửi yêu cầu nhờ làm thay.");
      setSwapNote("");
      setSelectedSwapTargetId(0);
      setListTab("outgoing");
      queryClient.invalidateQueries({
        queryKey: [Schedule.queryKeys.swapRequests],
      });
      queryClient.invalidateQueries({
        queryKey: [Schedule.queryKeys.swapCandidates, Number(selectedSwapSchedule?.id || 0)],
      });
    },
    onError: (error) => {
      n.error(getErrorMessage(error));
    },
  });

  const respondSwapMutation = useMutation({
    mutationFn: ({
      id,
      action,
    }: {
      id: number;
      action: "ACCEPT" | "REJECT" | "CANCEL";
    }) => Schedule.respondSwapRequest(id, action).then((response) => response.data),
    onMutate: ({ id, action }) => {
      const token = `${action.toLowerCase()}-${id}`;
      setPendingSwapAction(token);
      return { token };
    },
    onSuccess: (response) => {
      n.success(response.message || "Đã cập nhật yêu cầu làm thay.");
      queryClient.invalidateQueries({ queryKey: [Schedule.queryKeys.swapRequests] });
      queryClient.invalidateQueries({ queryKey: [Schedule.queryKeys.mySchedule] });
      queryClient.invalidateQueries({ queryKey: [Schedule.queryKeys.cinemaSchedule] });
    },
    onError: (error) => {
      n.error(getErrorMessage(error));
    },
    onSettled: () => {
      setPendingSwapAction(null);
    },
  });

  const canCreateSwapRequest =
    selectedSwapSchedule != null &&
    Number(effectiveSelectedSwapTargetId || 0) > 0 &&
    !createSwapMutation.isPending;

  const activeError = qMySwapSchedule.isError
    ? getErrorMessage(qMySwapSchedule.error)
    : qIncomingSwapRequests.isError
      ? getErrorMessage(qIncomingSwapRequests.error)
      : qOutgoingSwapRequests.isError
        ? getErrorMessage(qOutgoingSwapRequests.error)
        : qSwapCandidates.isError
          ? getErrorMessage(qSwapCandidates.error)
          : "";

  const requestCreateSwap = () => {
    if (!selectedSwapSchedule || !selectedSwapTarget) {
      n.warning("Chọn ca và người được nhờ.");
      return;
    }

    n.confirm(
      `Nhờ ${selectedSwapTarget.fullName} làm thay ca ${selectedSwapSchedule.shift.name} vào ${formatDateLong(selectedSwapSchedule.workDate)}?`,
      {
        title: "Xác nhận",
        confirmText: "Gửi",
        cancelText: "Quay lại",
        onConfirm: () => createSwapMutation.mutate(),
      },
    );
  };

  const requestRespondSwap = (id: number, action: "ACCEPT" | "REJECT" | "CANCEL") => {
    const config =
      action === "ACCEPT"
        ? {
            message: "Đồng ý làm thay? Sau đó chờ manager chi nhánh duyệt.",
            title: "Xác nhận",
            confirmText: "Đồng ý",
          }
        : action === "REJECT"
          ? {
              message: "Từ chối yêu cầu này?",
              title: "Xác nhận",
              confirmText: "Từ chối",
            }
          : {
              message: "Hủy yêu cầu này?",
              title: "Xác nhận",
              confirmText: "Hủy",
            };

    n.confirm(config.message, {
      title: config.title,
      confirmText: config.confirmText,
      cancelText: "Quay lại",
      onConfirm: () => respondSwapMutation.mutate({ id, action }),
    });
  };

  if (loading) {
    return (
      <AdminSection>
        <AdminSectionBlock noBorder>
          <div className="py-6 text-sm font-medium text-[var(--cz-text-muted)]">
            Đang tải nhờ làm thay...
          </div>
        </AdminSectionBlock>
      </AdminSection>
    );
  }

  if (!isStaff) {
    return (
      <AdminSection>
        <AdminSectionBlock noBorder>
          <div className="rounded-[6px] border border-[var(--cz-warning)]/40 bg-[var(--cz-warning-soft)] px-4 py-3 text-sm text-[var(--cz-warning)]">
            Trang này chỉ dành cho tài khoản STAFF.
          </div>
        </AdminSectionBlock>
      </AdminSection>
    );
  }

  const displayedList =
    activeListTab === "incoming"
      ? orderedIncomingSwapRequests
      : orderedOutgoingSwapRequests;

  return (
    <AdminSection>
      <AppConfirmDialog {...n.confirmDialogProps} />

      {/* Compact Header */}
      <AdminSectionBlock>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <IconSwapShift size={26} className="shrink-0" />
            <div>
              <h1 className="text-xl font-extrabold tracking-tight text-[var(--cz-text)] sm:text-2xl">
                Nhờ làm thay
              </h1>
              <p className="text-xs text-[var(--cz-text-muted)] sm:text-sm">
                Chọn ca cần chuyển, gửi đồng nghiệp cùng vị trí hoặc xác nhận lời nhờ.
              </p>
            </div>
          </div>

          <StaffSelfTabs active="swaps" />
        </div>

        {activeError ? (
          <div className="mt-3 rounded-[6px] border border-[var(--cz-danger)]/40 bg-[var(--cz-danger-soft)] px-3.5 py-2.5 text-xs font-semibold text-[var(--cz-danger)]">
            {activeError}
          </div>
        ) : null}
      </AdminSectionBlock>

      {/* Compact 2-Column Workspace: Create Request + Track Requests */}
      <AdminSectionBlock noBorder>
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Left: Compact Create Swap Form */}
          <section className="space-y-4 rounded-[8px] border border-[var(--cz-border)] bg-[var(--cz-elevated)]/35 p-4 lg:col-span-5">
            <h2 className="text-sm font-extrabold text-[var(--cz-text)]">
              Tạo yêu cầu nhờ làm thay
            </h2>

            {/* Step 1: Select Shift */}
            <div>
              <label
                htmlFor="swap-shift-select"
                className="mb-1.5 block text-xs font-bold text-[var(--cz-text-muted)]"
              >
                1. Chọn ca đã chốt
              </label>
              {qMySwapSchedule.isLoading ? (
                <div className="rounded-[6px] border border-[var(--cz-border)] bg-[var(--cz-window)] px-3 py-2.5 text-xs text-[var(--cz-text-muted)]">
                  Đang tải danh sách ca...
                </div>
              ) : swappableItems.length ? (
                <select
                  id="swap-shift-select"
                  value={effectiveSelectedSwapScheduleId}
                  onChange={(e) => setSelectedSwapScheduleId(Number(e.target.value))}
                  className="h-10 w-full rounded-[6px] border border-[var(--cz-border-strong)] bg-[var(--cz-window)] px-3 text-sm font-semibold text-[var(--cz-text)] outline-none focus:border-[var(--cz-brand-blue)]"
                >
                  {swappableItems.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.shift.name} · {formatDateLong(item.workDate)} ({formatShiftRange(item.shift)})
                    </option>
                  ))}
                </select>
              ) : (
                <div className="rounded-[6px] border border-dashed border-[var(--cz-border-strong)] bg-[var(--cz-window)] px-3 py-2.5 text-xs text-[var(--cz-text-muted)]">
                  Không có ca nào khả dụng để nhờ làm thay.
                </div>
              )}
            </div>

            {/* Step 2: Select Candidate */}
            <div>
              <label className="mb-1.5 block text-xs font-bold text-[var(--cz-text-muted)]">
                2. Chọn đồng nghiệp cùng vị trí đang trống ca
              </label>
              {!selectedSwapSchedule ? (
                <div className="rounded-[6px] border border-dashed border-[var(--cz-border-strong)] bg-[var(--cz-window)] px-3 py-2.5 text-xs text-[var(--cz-text-muted)]">
                  Hãy chọn ca trước.
                </div>
              ) : qSwapCandidates.isLoading ? (
                <div className="rounded-[6px] border border-[var(--cz-border)] bg-[var(--cz-window)] px-3 py-2.5 text-xs text-[var(--cz-text-muted)]">
                  Đang tìm đồng nghiệp trống ca...
                </div>
              ) : swapCandidates.length ? (
                <div className="grid max-h-[180px] gap-1.5 overflow-y-auto pr-0.5">
                  {swapCandidates.map((candidate) => {
                    const active =
                      Number(candidate.id) === Number(effectiveSelectedSwapTargetId);
                    return (
                      <button
                        key={candidate.id}
                        type="button"
                        onClick={() => setSelectedSwapTargetId(Number(candidate.id))}
                        className={`flex items-center gap-2.5 rounded-[6px] border px-3 py-2 text-left transition ${
                          active
                            ? "border-[var(--cz-accent)] bg-[var(--cz-accent-soft)]"
                            : "border-[var(--cz-border)] bg-[var(--cz-window)] hover:border-[var(--cz-border-strong)]"
                        }`}
                      >
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[5px] border border-[var(--cz-border)] bg-[var(--cz-elevated)] text-[11px] font-bold text-[var(--cz-text)]">
                          {getInitials(candidate.fullName)}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-xs font-bold text-[var(--cz-text)]">
                            {candidate.fullName}
                          </span>
                          <span className="block truncate text-[11px] text-[var(--cz-text-muted)]">
                            {getPositionLabel(candidate.position || candidate.roleName)}
                            {candidate.phone ? ` · ${candidate.phone}` : ""}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-[6px] border border-dashed border-[var(--cz-warning)]/50 bg-[var(--cz-warning-soft)] px-3 py-2.5 text-xs text-[var(--cz-warning)]">
                  Không có nhân viên cùng vị trí đang trống ca này.
                </div>
              )}
            </div>

            {/* Step 3: Reason */}
            <div>
              <label
                htmlFor="swap-note"
                className="mb-1.5 block text-xs font-bold text-[var(--cz-text-muted)]"
              >
                3. Lý do (không bắt buộc)
              </label>
              <textarea
                id="swap-note"
                value={swapNote}
                onChange={(event) => setSwapNote(event.target.value)}
                rows={3}
                placeholder="Nhập ngắn gọn lý do cần nhờ làm thay..."
                className="w-full rounded-[6px] border border-[var(--cz-border-strong)] bg-[var(--cz-window)] px-3 py-2 text-sm text-[var(--cz-text)] outline-none transition focus:border-[var(--cz-brand-blue)]"
              />
            </div>

            <button
              type="button"
              disabled={!canCreateSwapRequest}
              onClick={requestCreateSwap}
              className="h-10 w-full rounded-[6px] bg-[var(--cz-accent)] text-sm font-bold text-white transition hover:bg-[var(--cz-accent-hover)] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {createSwapMutation.isPending ? "Đang gửi..." : "Gửi yêu cầu nhờ làm thay"}
            </button>
          </section>

          {/* Right: Clean Tabbed Request Lists */}
          <section className="flex flex-col rounded-[8px] border border-[var(--cz-border)] bg-[var(--cz-window)] lg:col-span-7">
            <div className="flex items-center gap-1 border-b border-[var(--cz-border)] px-3 pt-2.5">
              {(
                [
                  {
                    id: "incoming" as const,
                    label: "Cần xác nhận",
                    badge: pendingIncomingCount,
                  },
                  {
                    id: "outgoing" as const,
                    label: "Tôi đã nhờ",
                    badge: orderedOutgoingSwapRequests.length,
                  },
                ]
              ).map((tab) => {
                const active = activeListTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setListTab(tab.id)}
                    className={`inline-flex items-center gap-2 border-b-2 px-3 pb-2.5 text-sm font-bold transition ${
                      active
                        ? "border-[var(--cz-accent)] text-[var(--cz-text)]"
                        : "border-transparent text-[var(--cz-text-muted)] hover:text-[var(--cz-text)]"
                    }`}
                  >
                    <span>{tab.label}</span>
                    {tab.badge > 0 ? (
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold leading-none ${
                          tab.id === "incoming"
                            ? "bg-[var(--cz-accent)] text-white"
                            : "bg-[var(--cz-elevated)] text-[var(--cz-text-muted)]"
                        }`}
                      >
                        {tab.badge}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>

            <div className="space-y-2.5 p-4">
              {displayedList.length ? (
                displayedList.map((item) => (
                  <SwapRequestRow
                    key={item.id}
                    item={item}
                    variant={activeListTab}
                    highlight={Number(item.id) === focusRequestId}
                    pendingAction={pendingSwapAction}
                    onAccept={
                      activeListTab === "incoming"
                        ? (id) => requestRespondSwap(id, "ACCEPT")
                        : undefined
                    }
                    onReject={
                      activeListTab === "incoming"
                        ? (id) => requestRespondSwap(id, "REJECT")
                        : undefined
                    }
                    onCancel={
                      activeListTab === "outgoing"
                        ? (id) => requestRespondSwap(id, "CANCEL")
                        : undefined
                    }
                  />
                ))
              ) : (
                <div className="rounded-[6px] border border-dashed border-[var(--cz-border-strong)] bg-[var(--cz-elevated)]/40 px-4 py-8 text-center text-xs text-[var(--cz-text-muted)]">
                  {activeListTab === "incoming"
                    ? "Không có yêu cầu nào đang chờ bạn xác nhận."
                    : "Bạn chưa gửi yêu cầu nhờ làm thay nào."}
                </div>
              )}
            </div>
          </section>
        </div>
      </AdminSectionBlock>
    </AdminSection>
  );
}

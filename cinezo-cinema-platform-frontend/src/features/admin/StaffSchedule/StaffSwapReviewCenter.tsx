"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useAuth } from "@/contexts/AuthContext";
import { useNotification } from "@/hooks/useNotification";
import { Cinema } from "@/types/data/cinema/cinema";
import type { ICinema } from "@/types/data/cinema/type";
import {
  Schedule,
  type IStaffSwapRequestItem,
} from "@/types/data/staff/schedule";

import {
  formatDateLong,
  formatShiftRange,
  getErrorMessage,
  getInitials,
  getPositionLabel,
  getSwapStatusMeta,
} from "./staffScheduleUtils";
import ManagerScheduleTabs from "./ManagerScheduleTabs";
import {
  getManagerCinemaId,
  resolveManagerCinemaName,
} from "./managerCinemaUtils";
import { AdminSection, AdminSectionBlock } from "@/components/common/AdminSection";
import {
  staffScheduleRoboto,
  staffScheduleSurface,
} from "./staffScheduleTheme";

function SwapReviewCard({
  item,
  highlight,
  pendingAction,
  onApprove,
  onReject,
}: {
  item: IStaffSwapRequestItem;
  highlight?: boolean;
  pendingAction?: string | null;
  onApprove: (_id: number) => void;
  onReject: (_id: number) => void;
}) {
  const meta = getSwapStatusMeta(item.status);

  return (
    <article
      id={`swap-review-card-${item.id}`}
      className={`rounded-[8px] border border-[var(--cz-border)] bg-[var(--cz-elevated)]/45 p-4 transition ${
        highlight ? "ring-2 ring-[var(--cz-accent)]/50" : ""
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="inline-flex items-center gap-1.5 font-bold text-[var(--cz-text)]">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-[5px] border border-[var(--cz-border)] bg-[var(--cz-window)] text-[11px] font-extrabold">
                {getInitials(item.requester.fullName)}
              </span>
              {item.requester.fullName}
            </span>
            <span className="text-xs font-bold text-[var(--cz-text-muted)]">→</span>
            <span className="inline-flex items-center gap-1.5 font-bold text-[var(--cz-text)]">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-[5px] border border-[var(--cz-border)] bg-[var(--cz-window)] text-[11px] font-extrabold">
                {getInitials(item.target.fullName)}
              </span>
              {item.target.fullName}
            </span>
            <span className="text-xs text-[var(--cz-text-muted)]">
              ({getPositionLabel(item.requester.position || item.requester.roleName)})
            </span>
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--cz-text-muted)]">
            <span className="font-bold text-[var(--cz-text)]">{item.shift.name}</span>
            <span>·</span>
            <span>{formatDateLong(item.workDate)}</span>
            <span>·</span>
            <span className="font-mono">{formatShiftRange(item.shift)}</span>
          </div>

          {item.note?.trim() ? (
            <p className="mt-1.5 text-xs text-[var(--cz-text-muted)]">
              Lý do: <span className="text-[var(--cz-text)]">{item.note.trim()}</span>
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
            className="h-8 rounded-[6px] bg-[var(--cz-success)] px-3.5 text-xs font-bold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {pendingAction === `approve-${item.id}` ? "Đang duyệt..." : "Duyệt"}
          </button>
          <button
            type="button"
            disabled={pendingAction === `reject-${item.id}`}
            onClick={() => onReject(item.id)}
            className="h-8 rounded-[6px] border border-[var(--cz-danger)]/50 bg-[var(--cz-window)] px-3.5 text-xs font-bold text-[var(--cz-danger)] transition hover:bg-[var(--cz-danger-soft)] disabled:cursor-not-allowed disabled:opacity-45"
          >
            {pendingAction === `reject-${item.id}` ? "Đang xử lý..." : "Từ chối"}
          </button>
        </div>
      </div>
    </article>
  );
}

export default function StaffSwapReviewCenter() {
  const { user, loading } = useAuth();
  const n = useNotification();
  const { ConfirmDialog } = n;
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();

  const role = String(user?.role || "").toUpperCase();
  const isManager = role === "MANAGER";
  const focusRequestId = Number(searchParams.get("focusRequest") || 0);

  const [pendingSwapReviewAction, setPendingSwapReviewAction] = useState<string | null>(
    null,
  );

  const qCinemas = useQuery({
    ...Cinema.getCinemaPublic({ page: 1, perPage: 50 }),
    enabled: Boolean(user) && isManager,
  });

  const cinemas: ICinema[] = useMemo(
    () => (Array.isArray(qCinemas.data?.data) ? qCinemas.data.data : []),
    [qCinemas.data],
  );

  const effectiveCinemaId = useMemo(() => getManagerCinemaId(user), [user]);

  const selectedCinemaName = useMemo(() => {
    return resolveManagerCinemaName(user, cinemas, "Chưa chọn chi nhánh");
  }, [cinemas, user]);

  const qSwapReviews = useQuery({
    ...Schedule.getSwapRequests({
      box: "review",
      cinemaId: effectiveCinemaId,
    }),
    enabled: Boolean(user) && isManager && Boolean(effectiveCinemaId),
  });

  const swapReviews: IStaffSwapRequestItem[] = useMemo(
    () => (Array.isArray(qSwapReviews.data?.data) ? qSwapReviews.data.data : []),
    [qSwapReviews.data],
  );

  const reviewSwapMutation = useMutation({
    mutationFn: ({
      id,
      action,
    }: {
      id: number;
      action: "APPROVE" | "REJECT";
    }) => Schedule.reviewSwapRequest(id, action).then((response) => response.data),
    onMutate: ({ id, action }) => {
      const token = `${action.toLowerCase()}-${id}`;
      setPendingSwapReviewAction(token);
      return { token };
    },
    onSuccess: (response) => {
      n.success(response.message || "Đã cập nhật duyệt chuyển ca.");
      queryClient.invalidateQueries({
        queryKey: [Schedule.queryKeys.swapRequests],
      });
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
      setPendingSwapReviewAction(null);
    },
  });

  useEffect(() => {
    if (!focusRequestId) return;

    const timer = window.setTimeout(() => {
      document
        .getElementById(`swap-review-card-${focusRequestId}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 160);

    return () => window.clearTimeout(timer);
  }, [focusRequestId, swapReviews.length]);

  const errorMessage = qSwapReviews.isError
    ? getErrorMessage(qSwapReviews.error)
    : qCinemas.isError
      ? getErrorMessage(qCinemas.error)
      : "";

  const requestReviewSwap = (id: number, action: "APPROVE" | "REJECT") => {
    const config =
      action === "APPROVE"
        ? {
            title: "Xác nhận",
            message: "Duyệt yêu cầu này?",
            confirmText: "Duyệt",
          }
        : {
            title: "Xác nhận",
            message: "Từ chối yêu cầu này?",
            confirmText: "Từ chối",
          };

    n.confirm(config.message, {
      title: config.title,
      confirmText: config.confirmText,
      cancelText: "Quay lại",
      onConfirm: () => reviewSwapMutation.mutate({ id, action }),
    });
  };

  if (loading) {
    return (
      <div
        className={`${staffScheduleRoboto.className} ${staffScheduleSurface} px-6 py-10 text-sm font-semibold text-[var(--cz-text-muted)]`}
      >
        Đang tải yêu cầu làm thay...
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
      <ConfirmDialog />

      <AdminSectionBlock>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-[4px] bg-[var(--cz-accent-soft)] px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[var(--cz-accent)]">
                {selectedCinemaName}
              </span>
              <span className="text-xs font-semibold text-[var(--cz-text-muted)]">
                {qSwapReviews.isLoading ? "Đang tải..." : `${swapReviews.length} yêu cầu chờ duyệt`}
              </span>
            </div>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[var(--cz-text)]">
              Duyệt làm thay
            </h1>
            <p className="mt-0.5 text-sm text-[var(--cz-text-muted)]">
              Kiểm tra và phản hồi các yêu cầu đổi ca của nhân viên trong chi nhánh.
            </p>
          </div>

          <ManagerScheduleTabs activeHref="/admin/staff-schedules/swaps" role={role} />
        </div>

        {errorMessage ? (
          <div className="mt-3 rounded-[6px] border border-[var(--cz-danger)]/40 bg-[var(--cz-danger-soft)] px-3.5 py-2.5 text-xs font-semibold text-[var(--cz-danger)]">
            {errorMessage}
          </div>
        ) : null}
      </AdminSectionBlock>

      <AdminSectionBlock noBorder>
        <div className="space-y-3">
          {qSwapReviews.isLoading ? (
            <div className="rounded-[6px] border border-[var(--cz-border)] bg-[var(--cz-elevated)] px-4 py-5 text-sm text-[var(--cz-text-muted)]">
              Đang tải...
            </div>
          ) : swapReviews.length ? (
            swapReviews.map((item) => (
              <SwapReviewCard
                key={item.id}
                item={item}
                highlight={Number(item.id) === focusRequestId}
                pendingAction={pendingSwapReviewAction}
                onApprove={(id) => requestReviewSwap(id, "APPROVE")}
                onReject={(id) => requestReviewSwap(id, "REJECT")}
              />
            ))
          ) : (
            <div className="rounded-[6px] border border-dashed border-[var(--cz-border-strong)] bg-[var(--cz-elevated)]/40 px-4 py-6 text-center text-sm text-[var(--cz-text-muted)]">
              Không có yêu cầu làm thay nào đang chờ duyệt.
            </div>
          )}
        </div>
      </AdminSectionBlock>
    </AdminSection>
  );
}

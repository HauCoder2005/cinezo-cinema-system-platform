"use client";

import React, { useMemo, useState } from "react";
import Box from "@mui/material/Box";
import { Lock, LockOpen, Pencil } from "lucide-react";
import dayjs from "dayjs";

import { IStaff } from "../type";
import AppDataTable, { type AppDataTableColumn } from "@/components/common/AppDataTable";
import AppIconButton from "@/components/common/AppIconButton";
import AppConfirmDialog from "@/components/common/AppConfirmDialog";
import { useLockStaffMutation, useUnlockStaffMutation } from "../user";
import { resolveMediaUrl } from "@/utils/media";
import { isRecordActive } from "@/utils/format";
import type { StaffTableProps } from "./table.types";

function getPositionMeta(staff: IStaff): {
  label: string;
  badgeClass: string;
} {
  const roleCode = String(staff.role || staff.position || "").toUpperCase();
  const positionCode = String(staff.position || "").toUpperCase();

  if (roleCode === "MANAGER" || positionCode === "MANAGER") {
    return {
      label: "Quản lý",
      badgeClass:
        "border-[var(--cz-accent)]/40 bg-[var(--cz-accent-soft)] text-[var(--cz-accent)]",
    };
  }

  const mapping: Record<string, { label: string; badgeClass: string }> = {
    TICKET_SELLER: {
      label: "Bán vé",
      badgeClass:
        "border-[var(--cz-info)]/40 bg-[var(--cz-info-soft)] text-[var(--cz-info)]",
    },
    CASHIER: {
      label: "Bán vé",
      badgeClass:
        "border-[var(--cz-info)]/40 bg-[var(--cz-info-soft)] text-[var(--cz-info)]",
    },
    TICKET_CHECKER: {
      label: "Soát vé",
      badgeClass:
        "border-[var(--cz-success)]/40 bg-[var(--cz-success-soft)] text-[var(--cz-success)]",
    },
    USHER: {
      label: "Soát vé",
      badgeClass:
        "border-[var(--cz-success)]/40 bg-[var(--cz-success-soft)] text-[var(--cz-success)]",
    },
    CONCESSION: {
      label: "Bắp nước",
      badgeClass:
        "border-[var(--cz-warning)]/40 bg-[var(--cz-warning-soft)] text-[var(--cz-warning)]",
    },
    CLEANER: {
      label: "Vệ sinh",
      badgeClass:
        "border-[var(--cz-border-strong)] bg-[var(--cz-elevated)] text-[var(--cz-text-muted)]",
    },
    SECURITY: {
      label: "An ninh",
      badgeClass:
        "border-purple-500/40 bg-purple-500/15 text-purple-400",
    },
    TECHNICIAN: {
      label: "Kỹ thuật",
      badgeClass:
        "border-cyan-500/40 bg-cyan-500/15 text-cyan-400",
    },
  };

  return (
    mapping[positionCode] ?? {
      label: staff.position || "Nhân viên",
      badgeClass:
        "border-[var(--cz-border-strong)] bg-[var(--cz-elevated)] text-[var(--cz-text)]",
    }
  );
}

export default function StaffTable({
  staffs,
  refetch,
  onEdit,
  cinemaMap,
  emptyMessage = "Không có dữ liệu",
}: StaffTableProps) {
  const lockMutation = useLockStaffMutation();
  const unlockMutation = useUnlockStaffMutation();

  const [selectedStaff, setSelectedStaff] = useState<IStaff | null>(null);
  const [openPopup, setOpenPopup] = useState(false);

  const handleClickLockUnlock = (staff: IStaff) => {
    setSelectedStaff(staff);
    setOpenPopup(true);
  };

  const handleConfirm = () => {
    if (!selectedStaff) return;
    const action = isRecordActive(selectedStaff.isActive) ? lockMutation : unlockMutation;
    action.mutate(Number(selectedStaff.id), {
      onSuccess: () => {
        refetch();
        setSelectedStaff(null);
        setOpenPopup(false);
      },
    });
  };

  const columns = useMemo<AppDataTableColumn<IStaff>[]>(
    () => [
      {
        id: "index",
        header: "STT",
        width: 52,
        render: (_, idx) => (
          <span className="font-mono text-xs font-semibold text-[var(--cz-text-muted)]">
            {idx + 1}
          </span>
        ),
      },
      {
        id: "staff",
        header: "Nhân sự",
        render: (staff) => (
          <div className="flex items-center gap-3">
            <Box
              sx={{
                width: 36,
                height: 36,
                borderRadius: "6px",
                border: "1px solid",
                borderColor: "divider",
                backgroundImage: `url(${resolveMediaUrl(staff.avatarUrl, "/default-avatar.png")})`,
                backgroundSize: "cover",
                backgroundPosition: "center",
                flexShrink: 0,
              }}
            />
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-[var(--cz-text)]">
                {staff.fullName}
              </div>
              <div className="truncate text-xs text-[var(--cz-text-muted)]">
                {staff.email}
              </div>
            </div>
          </div>
        ),
      },
      {
        id: "position",
        header: "Vị trí",
        render: (staff) => {
          const posMeta = getPositionMeta(staff);
          return (
            <span
              className={`inline-flex items-center rounded-[5px] border px-2 py-0.5 text-xs font-bold ${posMeta.badgeClass}`}
            >
              {posMeta.label}
            </span>
          );
        },
      },
      {
        id: "phone",
        header: "Liên hệ",
        render: (staff) => (
          <span className="font-mono text-xs text-[var(--cz-text)]">
            {staff.phone || "—"}
          </span>
        ),
      },
      {
        id: "cinema",
        header: "Chi nhánh",
        render: (staff) => (
          <span className="text-xs font-semibold text-[var(--cz-text)]">
            {cinemaMap.get(String(staff.cinemaId)) ?? "—"}
          </span>
        ),
      },
      {
        id: "status",
        header: "Trạng thái",
        render: (staff) => {
          const active = isRecordActive(staff.isActive);
          return (
            <span
              className={`inline-flex items-center gap-1.5 rounded-[5px] border px-2 py-0.5 text-xs font-bold ${
                active
                  ? "border-[var(--cz-success)]/40 bg-[var(--cz-success-soft)] text-[var(--cz-success)]"
                  : "border-[var(--cz-danger)]/40 bg-[var(--cz-danger-soft)] text-[var(--cz-danger)]"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  active ? "bg-[var(--cz-success)]" : "bg-[var(--cz-danger)]"
                }`}
              />
              {active ? "Hoạt động" : "Bị khóa"}
            </span>
          );
        },
      },
      {
        id: "createdAt",
        header: "Ngày tạo",
        render: (staff) => (
          <span className="font-mono text-xs text-[var(--cz-text-muted)]">
            {dayjs(staff.createdAt).format("DD/MM/YYYY")}
          </span>
        ),
      },
      {
        id: "actions",
        header: "Thao tác",
        align: "right",
        width: 104,
        render: (staff) => {
          const active = isRecordActive(staff.isActive);
          return (
            <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 0.5 }}>
              <AppIconButton
                title="Chỉnh sửa thông tin & vị trí"
                color="primary"
                onClick={() => onEdit(staff)}
              >
                <Pencil size={16} />
              </AppIconButton>
              <AppIconButton
                title={active ? "Khóa tài khoản" : "Mở khóa tài khoản"}
                color={active ? "error" : "success"}
                onClick={() => handleClickLockUnlock(staff)}
              >
                {active ? <Lock size={16} /> : <LockOpen size={16} />}
              </AppIconButton>
            </Box>
          );
        },
      },
    ],
    [cinemaMap, onEdit],
  );

  return (
    <>
      <AppDataTable
        columns={columns}
        rows={staffs}
        rowKey={(staff) => staff.id}
        emptyMessage={emptyMessage}
        minWidth={760}
      />

      <AppConfirmDialog
        open={openPopup}
        onClose={() => setOpenPopup(false)}
        onConfirm={handleConfirm}
        loading={lockMutation.isPending || unlockMutation.isPending}
        severity={isRecordActive(selectedStaff?.isActive) ? "danger" : "info"}
        title={
          isRecordActive(selectedStaff?.isActive)
            ? "Xác nhận khóa tài khoản"
            : "Xác nhận mở khóa tài khoản"
        }
        confirmText={isRecordActive(selectedStaff?.isActive) ? "Khóa" : "Mở khóa"}
        message={
          isRecordActive(selectedStaff?.isActive)
            ? `Bạn có chắc chắn muốn khóa tài khoản "${selectedStaff?.fullName}"?`
            : `Bạn có chắc chắn muốn mở khóa tài khoản "${selectedStaff?.fullName}"?`
        }
      />
    </>
  );
}

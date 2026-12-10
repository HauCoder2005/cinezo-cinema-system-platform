"use client";

import React, { useState } from "react";
import {
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  TableContainer,
  IconButton,
  Box,
  Typography,
  Tooltip,
} from "@mui/material";
import { Lock, LockOpen, Pencil } from "lucide-react";
import dayjs from "dayjs";

import { IStaff } from "../type";
import DeletePopup from "../DeletePopup";
import { useLockStaffMutation, useUnlockStaffMutation } from "../user";
import { resolveMediaUrl } from "@/utils/media";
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
    const action = selectedStaff.isActive ? lockMutation : unlockMutation;
    action.mutate(Number(selectedStaff.id), {
      onSuccess: () => {
        refetch();
        setSelectedStaff(null);
        setOpenPopup(false);
      },
    });
  };

  return (
    <>
      <TableContainer sx={{ bgcolor: "transparent" }}>
        <Table size="small">
          <TableHead>
            <TableRow
              sx={{
                bgcolor: "background.default",
                "& th": {
                  fontWeight: 700,
                  fontSize: "0.72rem",
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                  color: "text.secondary",
                  borderBottom: "1px solid",
                  borderColor: "divider",
                  py: 1.5,
                  whiteSpace: "nowrap",
                },
              }}
            >
              <TableCell width={52}>STT</TableCell>
              <TableCell>Nhân sự</TableCell>
              <TableCell>Vị trí</TableCell>
              <TableCell>Liên hệ</TableCell>
              <TableCell>Chi nhánh</TableCell>
              <TableCell>Trạng thái</TableCell>
              <TableCell>Ngày tạo</TableCell>
              <TableCell align="center" width={104}>
                Thao tác
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody
            sx={{
              "& td": {
                borderBottom: "1px solid",
                borderColor: "divider",
                py: 1.35,
              },
              "& tr:last-child td": {
                borderBottom: "none",
              },
            }}
          >
            {staffs.length ? (
              staffs.map((staff, idx) => {
                const posMeta = getPositionMeta(staff);
                return (
                  <TableRow
                    key={staff.id}
                    hover
                    sx={{
                      "&:hover": { bgcolor: "action.hover" },
                    }}
                  >
                    <TableCell>
                      <span className="font-mono text-xs font-semibold text-[var(--cz-text-muted)]">
                        {idx + 1}
                      </span>
                    </TableCell>

                    <TableCell>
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
                    </TableCell>

                    <TableCell>
                      <span
                        className={`inline-flex items-center rounded-[5px] border px-2 py-0.5 text-xs font-bold ${posMeta.badgeClass}`}
                      >
                        {posMeta.label}
                      </span>
                    </TableCell>

                    <TableCell>
                      <span className="font-mono text-xs text-[var(--cz-text)]">
                        {staff.phone || "—"}
                      </span>
                    </TableCell>

                    <TableCell>
                      <span className="text-xs font-semibold text-[var(--cz-text)]">
                        {cinemaMap.get(String(staff.cinemaId)) ?? "—"}
                      </span>
                    </TableCell>

                    <TableCell>
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-[5px] border px-2 py-0.5 text-xs font-bold ${
                          staff.isActive
                            ? "border-[var(--cz-success)]/40 bg-[var(--cz-success-soft)] text-[var(--cz-success)]"
                            : "border-[var(--cz-danger)]/40 bg-[var(--cz-danger-soft)] text-[var(--cz-danger)]"
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            staff.isActive
                              ? "bg-[var(--cz-success)]"
                              : "bg-[var(--cz-danger)]"
                          }`}
                        />
                        {staff.isActive ? "Hoạt động" : "Bị khóa"}
                      </span>
                    </TableCell>

                    <TableCell>
                      <span className="font-mono text-xs text-[var(--cz-text-muted)]">
                        {dayjs(staff.createdAt).format("DD/MM/YYYY")}
                      </span>
                    </TableCell>

                    <TableCell align="center">
                      <Box display="flex" gap={0.75} justifyContent="center">
                        <Tooltip title="Chỉnh sửa thông tin & vị trí">
                          <IconButton
                            size="small"
                            onClick={() => onEdit(staff)}
                            sx={{
                              borderRadius: "6px",
                              border: "1px solid",
                              borderColor: "divider",
                              color: "text.primary",
                              "&:hover": {
                                borderColor: "primary.main",
                                color: "primary.main",
                              },
                            }}
                          >
                            <Pencil size={14} />
                          </IconButton>
                        </Tooltip>
                        <Tooltip
                          title={
                            staff.isActive ? "Khóa tài khoản" : "Mở khóa tài khoản"
                          }
                        >
                          <IconButton
                            size="small"
                            onClick={() => handleClickLockUnlock(staff)}
                            sx={{
                              borderRadius: "6px",
                              border: "1px solid",
                              borderColor: staff.isActive
                                ? "error.main"
                                : "success.main",
                              color: staff.isActive
                                ? "error.main"
                                : "success.main",
                              opacity: 0.9,
                              "&:hover": {
                                opacity: 1,
                                bgcolor: staff.isActive
                                  ? "rgba(239,68,68,0.12)"
                                  : "rgba(34,197,94,0.12)",
                              },
                            }}
                          >
                            {staff.isActive ? (
                              <Lock size={14} />
                            ) : (
                              <LockOpen size={14} />
                            )}
                          </IconButton>
                        </Tooltip>
                      </Box>
                    </TableCell>
                  </TableRow>
                );
              })
            ) : (
              <TableRow>
                <TableCell colSpan={8}>
                  <Box sx={{ py: 5, textAlign: "center" }}>
                    <Typography
                      variant="body2"
                      sx={{ fontWeight: 600, color: "text.secondary" }}
                    >
                      {emptyMessage}
                    </Typography>
                  </Box>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <DeletePopup
        open={openPopup}
        onClose={() => setOpenPopup(false)}
        onConfirm={handleConfirm}
        description={
          selectedStaff?.isActive
            ? `Khóa tài khoản "${selectedStaff.fullName}"?`
            : `Mở khóa tài khoản "${selectedStaff?.fullName}"?`
        }
      />
    </>
  );
}

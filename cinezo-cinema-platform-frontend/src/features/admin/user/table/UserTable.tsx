"use client";

import React, { useMemo, useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { Lock, LockOpen } from "lucide-react";
import dayjs from "dayjs";

import { IUser } from "../type";
import { useLockUserMutation, useUnlockUserMutation } from "../user";
import AppDataTable, { type AppDataTableColumn } from "@/components/common/AppDataTable";
import AppStatusBadge from "@/components/common/AppStatusBadge";
import AppIconButton from "@/components/common/AppIconButton";
import AppConfirmDialog from "@/components/common/AppConfirmDialog";
import { notify } from "@/lib/notifications";
import { isRecordActive } from "@/utils/format";
import { resolveMediaUrl } from "@/utils/media";
import type { UserTableProps } from "./table.types";

const getAvatarUrl = (avatarUrl?: string) =>
  resolveMediaUrl(avatarUrl, "/default-avatar.png");

export default function UserTable({
  users,
  refetchUsers,
  currentPage,
  rowsPerPage,
}: UserTableProps) {
  const lockMutation = useLockUserMutation();
  const unlockMutation = useUnlockUserMutation();

  const [selectedUser, setSelectedUser] = useState<IUser | null>(null);
  const [openPopup, setOpenPopup] = useState(false);

  const handleClickLockUnlock = (user: IUser) => {
    setSelectedUser(user);
    setOpenPopup(true);
  };

  const handleConfirm = () => {
    if (!selectedUser) return;

    const isActive = isRecordActive(selectedUser.isActive);
    const action = isActive ? lockMutation : unlockMutation;
    action.mutate(Number(selectedUser.id), {
      onSuccess: () => {
        notify.success(
          isActive
            ? `Đã khóa tài khoản "${selectedUser.fullName}"`
            : `Đã mở khóa tài khoản "${selectedUser.fullName}"`,
        );
        refetchUsers();
        setSelectedUser(null);
        setOpenPopup(false);
      },
      onError: (err: any) => {
        notify.error(err?.message || "Thao tác thất bại");
      },
    });
  };

  const columns = useMemo<AppDataTableColumn<IUser>[]>(
    () => [
      {
        id: "index",
        header: "STT",
        render: (_, index) => currentPage * rowsPerPage + index + 1,
      },
      {
        id: "avatar",
        header: "Avatar",
        render: (user) => (
          <Box
            sx={{
              width: 36,
              height: 36,
              borderRadius: "50%",
              backgroundImage: `url(${getAvatarUrl(user.avatarUrl)})`,
              backgroundSize: "cover",
              backgroundPosition: "center",
              bgcolor: "background.default",
              border: "1px solid",
              borderColor: "divider",
            }}
          />
        ),
      },
      {
        id: "fullName",
        header: "Họ Tên",
        render: (user) => (
          <Typography variant="body2" sx={{ fontWeight: 700 }}>
            {user.fullName}
          </Typography>
        ),
      },
      {
        id: "email",
        header: "Email",
        render: (user) => user.email,
      },
      {
        id: "phone",
        header: "Số Điện Thoại",
        render: (user) => user.phone || "--",
      },
      {
        id: "status",
        header: "Trạng Thái",
        render: (user) => {
          const active = isRecordActive(user.isActive);
          return (
            <AppStatusBadge
              status={active ? "success" : "neutral"}
              label={active ? "Hoạt động" : "Bị khóa"}
            />
          );
        },
      },
      {
        id: "createdAt",
        header: "Ngày Tạo",
        render: (user) =>
          user.createdAt ? dayjs(user.createdAt).format("DD/MM/YYYY") : "--",
      },
      {
        id: "actions",
        header: "Thao Tác",
        align: "right",
        render: (user) => {
          const active = isRecordActive(user.isActive);
          return (
            <AppIconButton
              title={active ? "Khóa tài khoản" : "Mở khóa tài khoản"}
              color={active ? "error" : "success"}
              onClick={() => handleClickLockUnlock(user)}
            >
              {active ? <Lock size={16} /> : <LockOpen size={16} />}
            </AppIconButton>
          );
        },
      },
    ],
    [currentPage, rowsPerPage],
  );

  const selectedIsActive = isRecordActive(selectedUser?.isActive);

  return (
    <>
      <AppDataTable
        columns={columns}
        rows={users}
        rowKey={(user) => user.id}
        emptyMessage="Chưa có người dùng nào trong danh sách."
        minWidth={650}
      />

      <AppConfirmDialog
        open={openPopup}
        onClose={() => setOpenPopup(false)}
        onConfirm={handleConfirm}
        title={selectedIsActive ? "Xác nhận khóa tài khoản" : "Xác nhận mở khóa"}
        message={
          selectedIsActive
            ? `Bạn có chắc muốn khóa tài khoản "${selectedUser?.fullName}"? Người dùng này sẽ không thể đăng nhập.`
            : `Bạn có muốn mở khóa tài khoản "${selectedUser?.fullName}"?`
        }
        severity={selectedIsActive ? "danger" : "info"}
        loading={lockMutation.isPending || unlockMutation.isPending}
      />
    </>
  );
}

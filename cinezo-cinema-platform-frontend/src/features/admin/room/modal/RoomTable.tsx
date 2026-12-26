"use client";

import React, { useCallback, useMemo, useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { Pencil, Trash2, RotateCcw } from "lucide-react";

import { IRoom } from "../type";
import { useToggleRoomStatusMutation } from "../room";
import { notify } from "@/lib/notifications";
import { mapNumberToStatus } from "../roomStatus";
import AppDataTable, { type AppDataTableColumn } from "@/components/common/AppDataTable";
import AppStatusBadge from "@/components/common/AppStatusBadge";
import AppIconButton from "@/components/common/AppIconButton";
import AppConfirmDialog from "@/components/common/AppConfirmDialog";

interface Props {
  rooms: IRoom[];
  setSelectedRoom: (_room: IRoom) => void;
  loading?: boolean;
}

export default function RoomTable({ rooms, setSelectedRoom, loading = false }: Props) {
  const toggleStatusMutation = useToggleRoomStatusMutation();
  const [confirmRoom, setConfirmRoom] = useState<IRoom | null>(null);

  const handleToggleStatus = useCallback(
    (room: IRoom) => {
      const newStatus = room.status === 1 ? 0 : 1;

      toggleStatusMutation.mutate(
        {
          id: room.id,
          status: newStatus,
        },
        {
          onSuccess: () => {
            const next = newStatus === 1 ? "HOẠT ĐỘNG" : "TẠM NGƯNG";
            notify.success(`Đã đổi trạng thái phòng "${room.name}" thành ${next}`);
            setConfirmRoom(null);
          },
          onError: (error: any) => {
            notify.error(error?.message || "Cập nhật trạng thái thất bại");
          },
        },
      );
    },
    [toggleStatusMutation],
  );

  const columns = useMemo<AppDataTableColumn<IRoom>[]>(
    () => [
      {
        id: "id",
        header: "ID",
        render: (room) => `#${room.id}`,
      },
      {
        id: "name",
        header: "Tên Phòng",
        render: (room) => (
          <Typography
            variant="body2"
            onClick={() => setSelectedRoom(room)}
            sx={{ fontWeight: 700, color: "primary.main", cursor: "pointer" }}
          >
            {room.name}
          </Typography>
        ),
      },
      {
        id: "cinemaName",
        header: "Rạp Chiếu",
        render: (room) => room.cinemaName || "—",
      },
      {
        id: "type",
        header: "Loại Phòng",
        render: (room) => room.type || "2D",
      },
      {
        id: "totalSeats",
        header: "Tổng Ghế",
        render: (room) => `${room.totalSeats ?? 0} ghế`,
      },
      {
        id: "status",
        header: "Trạng Thái",
        render: (room) => {
          const isActive = mapNumberToStatus(room.status) === "ACTIVE";
          return (
            <AppStatusBadge
              status={isActive ? "success" : "neutral"}
              label={isActive ? "Hoạt động" : "Tạm ngưng"}
            />
          );
        },
      },
      {
        id: "actions",
        header: "Thao tác",
        align: "right",
        render: (room) => {
          const isActive = mapNumberToStatus(room.status) === "ACTIVE";
          return (
            <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 0.5 }}>
              <AppIconButton
                title="Chỉnh sửa phòng & sơ đồ ghế"
                color="primary"
                onClick={() => setSelectedRoom(room)}
              >
                <Pencil size={16} />
              </AppIconButton>
              {isActive ? (
                <AppIconButton
                  title="Tạm ngưng phòng"
                  color="error"
                  onClick={() => setConfirmRoom(room)}
                >
                  <Trash2 size={16} />
                </AppIconButton>
              ) : (
                <AppIconButton
                  title="Kích hoạt lại phòng"
                  color="success"
                  onClick={() => handleToggleStatus(room)}
                  disabled={toggleStatusMutation.isPending}
                >
                  <RotateCcw size={16} />
                </AppIconButton>
              )}
            </Box>
          );
        },
      },
    ],
    [handleToggleStatus, setSelectedRoom, toggleStatusMutation.isPending],
  );

  return (
    <>
      <AppDataTable
        columns={columns}
        rows={rooms}
        rowKey={(room) => room.id}
        loading={loading}
        loadingMessage="Đang tải danh sách phòng chiếu..."
        emptyMessage="Chưa có phòng chiếu nào."
        minWidth={800}
      />

      <AppConfirmDialog
        open={!!confirmRoom}
        onClose={() => setConfirmRoom(null)}
        onConfirm={() => {
          if (confirmRoom) handleToggleStatus(confirmRoom);
        }}
        title="Xác nhận tạm ngưng phòng chiếu"
        message={`Bạn có chắc chắn muốn chuyển "${confirmRoom?.name}" sang trạng thái tạm ngưng?`}
        confirmText="Tạm ngưng"
        severity="danger"
        loading={toggleStatusMutation.isPending}
      />
    </>
  );
}

"use client";

import React, { useCallback, useMemo, useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { Pencil, Trash2, RotateCcw } from "lucide-react";
import dayjs from "dayjs";
import {
  ICinema,
  useDeactivateCinemaMutation,
  useActivateCinemaMutation,
} from "@/types/data/cinema";
import { notify } from "@/lib/notifications";
import { isRecordActive } from "@/utils/format";
import { resolveMediaUrl } from "@/utils/media";
import AppDataTable, { type AppDataTableColumn } from "@/components/common/AppDataTable";
import AppStatusBadge from "@/components/common/AppStatusBadge";
import AppIconButton from "@/components/common/AppIconButton";
import AppConfirmDialog from "@/components/common/AppConfirmDialog";

interface CinemaTableProps {
  cinemas: ICinema[];
  refetchCinemas: () => void;
  onEditCinema: (cinema: ICinema) => void;
}

export default function CinemaTable({
  cinemas,
  refetchCinemas,
  onEditCinema,
}: CinemaTableProps) {
  const [openDeletePopup, setOpenDeletePopup] = useState(false);
  const [selectedCinema, setSelectedCinema] = useState<ICinema | null>(null);

  const { mutate: deactivateCinema, isPending: isDeactivating } = useDeactivateCinemaMutation();
  const { mutate: activateCinema, isPending: isActivating } = useActivateCinemaMutation();

  const handleClickIconDelete = (cinema: ICinema) => {
    setSelectedCinema(cinema);
    setOpenDeletePopup(true);
  };

  const handleConfirmDelete = () => {
    if (!selectedCinema) return;
    deactivateCinema(selectedCinema.id, {
      onSuccess: () => {
        setOpenDeletePopup(false);
        setSelectedCinema(null);
        notify.success("Tạm ngưng hoạt động rạp thành công");
        refetchCinemas();
      },
      onError: (error: any) => {
        notify.error(error?.message || "Cập nhật thất bại");
      },
    });
  };

  const handleActivate = useCallback(
    (cinema: ICinema) => {
      activateCinema(cinema.id, {
        onSuccess: () => {
          notify.success("Kích hoạt lại rạp chiếu thành công");
          refetchCinemas();
        },
        onError: (error: any) => {
          notify.error(error?.message || "Kích hoạt thất bại");
        },
      });
    },
    [activateCinema, refetchCinemas],
  );

  const columns = useMemo<AppDataTableColumn<ICinema>[]>(
    () => [
      {
        id: "name",
        header: "Tên rạp chiếu",
        render: (cinema) => {
          const cinemaImage = cinema.imageUrl ? resolveMediaUrl(cinema.imageUrl) : "";
          return (
            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
              <Box
                sx={{
                  width: 44,
                  height: 44,
                  borderRadius: "4px",
                  bgcolor: "background.default",
                  border: "1px solid",
                  borderColor: "divider",
                  backgroundImage: cinemaImage ? `url(${cinemaImage})` : "none",
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                  flexShrink: 0,
                }}
              />
              <Box>
                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                  {cinema.name}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Mã rạp #{cinema.id}
                </Typography>
              </Box>
            </Box>
          );
        },
      },
      {
        id: "address",
        header: "Địa chỉ",
        cellSx: { maxWidth: 280 },
        render: (cinema) => (
          <Typography variant="body2" color="text.secondary" noWrap>
            {cinema.address}
          </Typography>
        ),
      },
      {
        id: "phone",
        header: "Số điện thoại",
        render: (cinema) => cinema.phone || "--",
      },
      {
        id: "status",
        header: "Trạng thái",
        render: (cinema) => {
          const isActive = isRecordActive(cinema.isActive);
          return (
            <AppStatusBadge
              status={isActive ? "success" : "neutral"}
              label={isActive ? "Hoạt động" : "Tạm ngưng"}
            />
          );
        },
      },
      {
        id: "createdAt",
        header: "Ngày tạo",
        render: (cinema) =>
          cinema.createdAt ? dayjs(cinema.createdAt).format("DD/MM/YYYY") : "--",
      },
      {
        id: "actions",
        header: "Thao tác",
        align: "right",
        render: (cinema) => {
          const isActive = isRecordActive(cinema.isActive);
          return (
            <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 0.5 }}>
              <AppIconButton
                title="Chỉnh sửa"
                color="primary"
                onClick={() => onEditCinema(cinema)}
              >
                <Pencil size={16} />
              </AppIconButton>

              {isActive ? (
                <AppIconButton
                  title="Tạm ngưng"
                  color="error"
                  onClick={() => handleClickIconDelete(cinema)}
                >
                  <Trash2 size={16} />
                </AppIconButton>
              ) : (
                <AppIconButton
                  title="Kích hoạt lại"
                  color="success"
                  onClick={() => handleActivate(cinema)}
                  disabled={isActivating}
                >
                  <RotateCcw size={16} />
                </AppIconButton>
              )}
            </Box>
          );
        },
      },
    ],
    [handleActivate, isActivating, onEditCinema],
  );

  return (
    <>
      <AppDataTable
        columns={columns}
        rows={cinemas}
        rowKey={(cinema) => cinema.id}
        emptyMessage="Chưa có rạp chiếu nào."
        minWidth={750}
      />

      <AppConfirmDialog
        open={openDeletePopup}
        onClose={() => setOpenDeletePopup(false)}
        onConfirm={handleConfirmDelete}
        title="Xác nhận tạm ngưng rạp chiếu"
        message={`Bạn có chắc chắn muốn chuyển rạp "${selectedCinema?.name}" sang trạng thái tạm ngưng?`}
        severity="danger"
        loading={isDeactivating}
      />
    </>
  );
}

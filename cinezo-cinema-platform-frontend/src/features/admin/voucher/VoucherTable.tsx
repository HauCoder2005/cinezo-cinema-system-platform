"use client";

import React, { useMemo, useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { Pencil, Trash2 } from "lucide-react";
import dayjs from "dayjs";

import {
  IVoucher,
  useDeleteVoucherMutation,
} from "@/types/data/voucher";
import VoucherFormModal from "./Modal/VoucherFormModal";
import { notify } from "@/lib/notifications";
import AppDataTable, { type AppDataTableColumn } from "@/components/common/AppDataTable";
import AppIconButton from "@/components/common/AppIconButton";
import AppConfirmDialog from "@/components/common/AppConfirmDialog";
import AppStatusBadge from "@/components/common/AppStatusBadge";

interface IVoucherTableProps {
  voucher: IVoucher[];
  refetchVoucher: () => void;
}

export default function VoucherTable({
  voucher,
  refetchVoucher,
}: IVoucherTableProps) {
  const [openEditVoucherModal, setEditVoucherModal] = useState(false);
  const [openDeletePopup, setOpenDeletePopup] = useState(false);
  const [selectedVoucher, setSelectedVoucher] = useState<IVoucher | null>(null);

  const { mutate: deleteVoucher, isPending } = useDeleteVoucherMutation();

  const handleClickIconDelete = (v: IVoucher) => {
    setSelectedVoucher(v);
    setOpenDeletePopup(true);
  };

  const handleClickIconEdit = (v: IVoucher) => {
    setSelectedVoucher(v);
    setEditVoucherModal(true);
  };

  const handleConfirmDelete = () => {
    if (selectedVoucher) {
      deleteVoucher(selectedVoucher.id, {
        onSuccess: () => {
          setOpenDeletePopup(false);
          setSelectedVoucher(null);
          refetchVoucher();
          notify.success("Xoá voucher thành công");
        },
        onError: (error: any) => {
          notify.error(error?.message || "Xoá voucher thất bại");
        },
      });
    }
  };

  const columns = useMemo<AppDataTableColumn<IVoucher>[]>(
    () => [
      {
        id: "code",
        header: "Mã Voucher",
        render: (item) => (
          <Typography variant="body2" sx={{ fontWeight: 800, color: "primary.main" }}>
            {item.code}
          </Typography>
        ),
      },
      {
        id: "type",
        header: "Loại",
        render: (item) => {
          const isPercent =
            item.discountType === "PERCENTAGE" || item.discountType === "PERCENT";
          return (
            <AppStatusBadge
              status={isPercent ? "info" : "warning"}
              label={isPercent ? "Phần trăm (%)" : "Cố định (đ)"}
            />
          );
        },
      },
      {
        id: "value",
        header: "Mức Giảm",
        cellSx: { fontWeight: 700 },
        render: (item) => {
          const isPercent =
            item.discountType === "PERCENTAGE" || item.discountType === "PERCENT";
          return isPercent
            ? `${item.discountValue}%`
            : `${Number(item.discountValue).toLocaleString("vi-VN")}đ`;
        },
      },
      {
        id: "minOrder",
        header: "Đơn Tối Thiểu",
        render: (item) => `${Number(item.minOrderAmount).toLocaleString("vi-VN")}đ`,
      },
      {
        id: "period",
        header: "Thời Gian",
        render: (item) => (
          <>
            <Typography variant="caption" display="block">
              Từ: {item.startAt ? dayjs(item.startAt).format("DD/MM/YYYY") : "--"}
            </Typography>
            <Typography variant="caption" display="block" color="text.secondary">
              Đến: {item.endAt ? dayjs(item.endAt).format("DD/MM/YYYY") : "--"}
            </Typography>
          </>
        ),
      },
      {
        id: "usage",
        header: "Đã Dùng / Giới Hạn",
        render: (item) => (
          <Typography variant="body2" sx={{ fontWeight: 700 }}>
            {item.usedCount} / {item.usageLimit || "∞"}
          </Typography>
        ),
      },
      {
        id: "actions",
        header: "Thao Tác",
        align: "right",
        render: (item) => (
          <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 0.5 }}>
            <AppIconButton
              title="Chỉnh sửa"
              color="primary"
              onClick={() => handleClickIconEdit(item)}
            >
              <Pencil size={16} />
            </AppIconButton>
            {item.usedCount === 0 && (
              <AppIconButton
                title="Xóa voucher"
                color="error"
                onClick={() => handleClickIconDelete(item)}
              >
                <Trash2 size={16} />
              </AppIconButton>
            )}
          </Box>
        ),
      },
    ],
    [],
  );

  return (
    <>
      <AppDataTable
        columns={columns}
        rows={voucher}
        rowKey={(item) => item.id || item.code}
        emptyMessage="Chưa có mã giảm giá nào."
        minWidth={800}
      />

      {selectedVoucher && openEditVoucherModal && (
        <VoucherFormModal
          mode="edit"
          open={openEditVoucherModal}
          onClose={() => {
            setEditVoucherModal(false);
            setSelectedVoucher(null);
          }}
          refetchVoucher={refetchVoucher}
          voucher={selectedVoucher}
        />
      )}

      <AppConfirmDialog
        open={openDeletePopup}
        onClose={() => setOpenDeletePopup(false)}
        onConfirm={handleConfirmDelete}
        title="Xác nhận xóa voucher"
        message={`Bạn có chắc chắn muốn xóa mã giảm giá "${selectedVoucher?.code}"? Thao tác không thể hoàn tác.`}
        severity="danger"
        loading={isPending}
      />
    </>
  );
}

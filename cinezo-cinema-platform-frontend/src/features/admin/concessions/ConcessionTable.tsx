"use client";

import React, { useCallback, useMemo, useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { Pencil, Trash2, ToggleRight, ToggleLeft } from "lucide-react";

import {
  ICombo,
  useDeleteComboMutation,
  useDeleteProductMutation,
  useUpdateComboActiveMutation,
  useUpdateProductActiveMutation,
} from "@/types/data/concession";
import { notify } from "@/lib/notifications";
import { isRecordActive } from "@/utils/format";
import { resolveMediaUrl } from "@/utils/media";
import EditComboModal from "./modal/EditConcessionModal";
import AppDataTable, { type AppDataTableColumn } from "@/components/common/AppDataTable";
import AppStatusBadge from "@/components/common/AppStatusBadge";
import AppIconButton from "@/components/common/AppIconButton";
import AppConfirmDialog from "@/components/common/AppConfirmDialog";

interface IConcessionTableProps {
  combo: ICombo[];
  refetchCombo: () => Promise<unknown> | void;
}

export default function ConcessionTable({
  combo,
  refetchCombo,
}: IConcessionTableProps) {
  const [openEditComboModal, setEditComboModal] = useState(false);
  const [openDeletePopup, setOpenDeletePopup] = useState(false);
  const [selectedCombo, setSelectedCombo] = useState<ICombo | null>(null);
  const [togglingId, setTogglingId] = useState<number | null>(null);

  const { mutate: deleteCombo, isPending: isDeletingCombo } = useDeleteComboMutation();
  const { mutate: deleteProduct, isPending: isDeletingProduct } = useDeleteProductMutation();
  const updateComboActiveMutation = useUpdateComboActiveMutation();
  const updateProductActiveMutation = useUpdateProductActiveMutation();

  const handleOpenEditModal = (item: ICombo) => {
    setSelectedCombo(item);
    setEditComboModal(true);
  };

  const handleClickIconDelete = (item: ICombo) => {
    setSelectedCombo(item);
    setOpenDeletePopup(true);
  };

  const handleConfirmDelete = () => {
    if (!selectedCombo) return;

    if (selectedCombo.type === "COMBO") {
      deleteCombo(selectedCombo.id, {
        onSuccess: async () => {
          setOpenDeletePopup(false);
          setSelectedCombo(null);
          await Promise.resolve(refetchCombo());
          notify.success("Xóa combo thành công");
        },
        onError: (error: any) => {
          notify.error(error?.message || "Xóa combo thất bại");
        },
      });
    } else {
      deleteProduct(selectedCombo.id, {
        onSuccess: async () => {
          setOpenDeletePopup(false);
          setSelectedCombo(null);
          await Promise.resolve(refetchCombo());
          notify.success("Xóa sản phẩm thành công");
        },
        onError: (error: any) => {
          notify.error(error?.message || "Xóa sản phẩm thất bại");
        },
      });
    }
  };

  const handleToggleStatus = useCallback(
    (item: ICombo) => {
      const isActive = isRecordActive(item.isActive);
      const nextIsActive = !isActive;
      setTogglingId(item.id);

      const mutation =
        item.type === "COMBO"
          ? updateComboActiveMutation
          : updateProductActiveMutation;

      mutation.mutate(
        { id: item.id, nextIsActive },
        {
          onSuccess: async () => {
            await Promise.resolve(refetchCombo());
            notify.success(
              nextIsActive
                ? `Đã bật mở bán "${item.name}"`
                : `Đã ngưng mở bán "${item.name}"`,
            );
          },
          onError: (error: any) => {
            notify.error(error?.message || "Cập nhật trạng thái thất bại");
          },
          onSettled: () => {
            setTogglingId(null);
          },
        },
      );
    },
    [refetchCombo, updateComboActiveMutation, updateProductActiveMutation],
  );

  const tableData = useMemo(() => combo || [], [combo]);

  const columns = useMemo<AppDataTableColumn<ICombo>[]>(
    () => [
      {
        id: "product",
        header: "Sản phẩm",
        render: (item) => {
          const imageUrl = item.imageUrl ? resolveMediaUrl(item.imageUrl) : "";
          return (
            <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
              <Box
                sx={{
                  width: 48,
                  height: 48,
                  backgroundImage: imageUrl ? `url(${imageUrl})` : "none",
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                  borderRadius: "4px",
                  bgcolor: "background.default",
                  border: "1px solid",
                  borderColor: "divider",
                  flexShrink: 0,
                }}
              />
              <Box>
                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                  {item.name}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Mã #{item.id}
                </Typography>
              </Box>
            </Box>
          );
        },
      },
      {
        id: "description",
        header: "Thành phần / Mô tả",
        cellSx: { maxWidth: 240 },
        render: (item) =>
          item.type === "COMBO" && item.itemList?.length ? (
            <Box
              sx={{
                p: 1,
                borderRadius: "4px",
                border: "1px solid",
                borderColor: "divider",
                bgcolor: "background.default",
              }}
            >
              <Typography
                variant="caption"
                sx={{ fontWeight: 700, color: "primary.main", display: "block", mb: 0.5 }}
              >
                Combo gồm:
              </Typography>
              {item.itemList.map((cItem, i) => (
                <Typography key={i} variant="caption" display="block" color="text.secondary">
                  • {cItem.quantity}x {cItem.productName}
                </Typography>
              ))}
            </Box>
          ) : (
            <Typography variant="caption" color="text.secondary">
              {item.description || "Sản phẩm lẻ"}
            </Typography>
          ),
      },
      {
        id: "type",
        header: "Loại",
        render: (item) => {
          const isCombo = item.type === "COMBO";
          return (
            <AppStatusBadge
              status={isCombo ? "info" : "neutral"}
              label={isCombo ? "Combo" : "Món lẻ"}
            />
          );
        },
      },
      {
        id: "price",
        header: "Giá bán",
        render: (item) => (
          <Typography variant="body2" sx={{ fontWeight: 700, color: "primary.main" }}>
            {Number(item.price).toLocaleString("vi-VN")}đ
          </Typography>
        ),
      },
      {
        id: "status",
        header: "Trạng thái",
        render: (item) => {
          const isActive = isRecordActive(item.isActive);
          return (
            <AppStatusBadge
              status={isActive ? "success" : "neutral"}
              label={isActive ? "Đang bán" : "Tạm ngưng"}
            />
          );
        },
      },
      {
        id: "actions",
        header: "Thao tác",
        align: "right",
        render: (item) => {
          const isActive = isRecordActive(item.isActive);
          return (
            <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 0.5 }}>
              <AppIconButton
                title="Chỉnh sửa"
                color="primary"
                onClick={() => handleOpenEditModal(item)}
              >
                <Pencil size={16} />
              </AppIconButton>
              <AppIconButton
                title={isActive ? "Tạm ngưng mở bán" : "Kích hoạt mở bán"}
                color={isActive ? "success" : "error"}
                onClick={() => handleToggleStatus(item)}
                disabled={togglingId === item.id}
              >
                {isActive ? <ToggleRight size={16} /> : <ToggleLeft size={16} />}
              </AppIconButton>
              <AppIconButton
                title="Xóa"
                color="error"
                onClick={() => handleClickIconDelete(item)}
              >
                <Trash2 size={16} />
              </AppIconButton>
            </Box>
          );
        },
      },
    ],
    [handleToggleStatus, togglingId],
  );

  return (
    <>
      <AppDataTable
        columns={columns}
        rows={tableData}
        rowKey={(item) => item.id}
        emptyMessage="Chưa có sản phẩm nào."
        minWidth={800}
      />

      {selectedCombo && openEditComboModal && (
        <EditComboModal
          open={openEditComboModal}
          onClose={() => {
            setEditComboModal(false);
            setSelectedCombo(null);
          }}
          refetchCombo={() => {
            refetchCombo();
          }}
          combo={selectedCombo}
          type={selectedCombo.type === "SINGLE" ? "single" : "combo"}
          comboItem={selectedCombo.itemList || []}
        />
      )}

      <AppConfirmDialog
        open={openDeletePopup}
        onClose={() => setOpenDeletePopup(false)}
        onConfirm={handleConfirmDelete}
        title="Xác nhận xóa món / combo"
        message={`Bạn có chắc chắn muốn xóa "${selectedCombo?.name}"? Thao tác không thể hoàn tác.`}
        severity="danger"
        loading={isDeletingCombo || isDeletingProduct}
      />
    </>
  );
}

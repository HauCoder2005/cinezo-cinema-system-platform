"use client";

import React, { useMemo, useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Link from "next/link";
import { Pencil, Trash2 } from "lucide-react";
import dayjs from "dayjs";
import { IBanner, useDeleteBannerMutation } from "@/types/data/home";
import { useAuth } from "@/contexts/AuthContext";
import { resolveMediaUrl } from "@/utils/media";
import AppDataTable, { type AppDataTableColumn } from "@/components/common/AppDataTable";
import AppIconButton from "@/components/common/AppIconButton";
import AppConfirmDialog from "@/components/common/AppConfirmDialog";
import { notify } from "@/lib/notifications";

interface BannerTableProps {
  banner: IBanner[];
  refetchBanner: () => void;
  loading?: boolean;
  error?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
}

export default function BannerTable({
  banner,
  refetchBanner,
  loading = false,
  error = false,
  emptyTitle,
  emptyDescription,
}: BannerTableProps) {
  const { isAdmin } = useAuth();
  const [openDeletePopup, setOpenDeletePopup] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const { mutate: deleteBanner, isPending } = useDeleteBannerMutation();

  const handleClickIconDelete = (id: number) => {
    setSelectedId(id);
    setOpenDeletePopup(true);
  };

  const handleConfirmDelete = () => {
    if (selectedId) {
      deleteBanner(selectedId, {
        onSuccess: () => {
          setOpenDeletePopup(false);
          setSelectedId(null);
          refetchBanner();
          notify.success("Xoá Banner thành công");
        },
        onError: (err: any) => {
          notify.error(err.message || "Không thể xóa banner");
        },
      });
    }
  };

  const columns = useMemo<AppDataTableColumn<IBanner>[]>(
    () => [
      {
        id: "image",
        header: "Hình Ảnh",
        render: (item) => (
          <Box
            sx={{
              width: 96,
              height: 48,
              borderRadius: "2px",
              backgroundImage: `url(${resolveMediaUrl(item.imageUrl)})`,
              backgroundSize: "cover",
              backgroundPosition: "center",
              border: "1px solid",
              borderColor: "divider",
              bgcolor: "background.default",
            }}
          />
        ),
      },
      {
        id: "title",
        header: "Tiêu Đề",
        render: (item) => (
          <Typography variant="body2" sx={{ fontWeight: 700 }}>
            {item.title}
          </Typography>
        ),
      },
      {
        id: "linkUrl",
        header: "Liên Kết",
        render: (item) => (
          <Typography variant="caption" color="primary.main">
            {item.linkUrl || "--"}
          </Typography>
        ),
      },
      {
        id: "createdAt",
        header: "Ngày Tạo",
        render: (item) =>
          item.createdAt ? dayjs(item.createdAt).format("DD/MM/YYYY") : "--",
      },
      {
        id: "actions",
        header: "Thao Tác",
        align: "right",
        render: (item) => (
          <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 0.5 }}>
            <Link href={`/admin/banners/${item.id}`}>
              <AppIconButton title="Chỉnh sửa" color="primary">
                <Pencil size={16} />
              </AppIconButton>
            </Link>
            {isAdmin && (
              <AppIconButton
                title="Xóa"
                color="error"
                onClick={() => handleClickIconDelete(item.id)}
              >
                <Trash2 size={16} />
              </AppIconButton>
            )}
          </Box>
        ),
      },
    ],
    [isAdmin],
  );

  return (
    <>
      <AppDataTable
        columns={columns}
        rows={banner}
        rowKey={(item) => item.id}
        loading={loading}
        loadingMessage="Đang tải danh sách banner..."
        error={error}
        errorTitle="Không thể tải danh sách banner"
        errorMessage="Vui lòng kiểm tra kết nối hoặc thử tải lại dữ liệu."
        onRetry={refetchBanner}
        emptyTitle={emptyTitle}
        emptyDescription={emptyDescription}
        emptyMessage="Chưa có banner nào."
        minWidth={650}
      />

      <AppConfirmDialog
        open={openDeletePopup}
        onClose={() => setOpenDeletePopup(false)}
        onConfirm={handleConfirmDelete}
        title="Xác nhận xóa banner"
        message="Bạn có chắc chắn muốn xóa banner này khỏi trang chủ? Thao tác không thể hoàn tác."
        severity="danger"
        loading={isPending}
      />
    </>
  );
}
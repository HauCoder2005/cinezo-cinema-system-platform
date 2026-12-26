"use client";

import React, { useMemo, useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { Pencil } from "lucide-react";
import dayjs from "dayjs";
import { IPost } from "@/types/data/post/type";
import { isRecordActive } from "@/utils/format";
import { resolveMediaUrl } from "@/utils/media";
import PostFormModal from "./modal/PostFormModal";
import AppDataTable, { type AppDataTableColumn } from "@/components/common/AppDataTable";
import AppStatusBadge from "@/components/common/AppStatusBadge";
import AppIconButton from "@/components/common/AppIconButton";

interface PostTableProp {
  post: IPost[];
  refetchPost: () => void;
}

export default function PostTable({ post, refetchPost }: PostTableProp) {
  const [openEditPostModal, setEditPostModal] = useState(false);
  const [selectedPost, setSelectedPost] = useState<IPost | null>(null);

  const handleClickIconEdit = (p: IPost) => {
    setSelectedPost(p);
    setEditPostModal(true);
  };

  const columns = useMemo<AppDataTableColumn<IPost>[]>(
    () => [
      {
        id: "cover",
        header: "Ảnh bìa",
        render: (item) => {
          const coverSrc = item.coverUrl ? resolveMediaUrl(item.coverUrl) : "";
          return (
            <Box
              sx={{
                width: 56,
                height: 38,
                backgroundImage: coverSrc ? `url(${coverSrc})` : "none",
                backgroundSize: "cover",
                backgroundPosition: "center",
                borderRadius: "4px",
                bgcolor: "background.default",
                border: "1px solid",
                borderColor: "divider",
              }}
            />
          );
        },
      },
      {
        id: "title",
        header: "Tiêu đề",
        render: (item) => (
          <>
            <Typography variant="body2" sx={{ fontWeight: 700 }}>
              {item.title}
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
              {item.excerpt ? `${item.excerpt.slice(0, 60)}...` : "--"}
            </Typography>
          </>
        ),
      },
      {
        id: "category",
        header: "Danh mục",
        render: (item) => (
          <Typography variant="caption" sx={{ fontWeight: 700, color: "primary.main" }}>
            {item.category || "TIN TỨC"}
          </Typography>
        ),
      },
      {
        id: "status",
        header: "Trạng thái",
        render: (item) => {
          const isPublished = isRecordActive(item.published);
          return (
            <AppStatusBadge
              status={isPublished ? "success" : "neutral"}
              label={isPublished ? "Đã xuất bản" : "Bản nháp"}
            />
          );
        },
      },
      {
        id: "publishedAt",
        header: "Ngày xuất bản",
        render: (item) =>
          item.publishedAt ? dayjs(item.publishedAt).format("DD/MM/YYYY") : "--",
      },
      {
        id: "actions",
        header: "Thao tác",
        align: "right",
        render: (item) => (
          <AppIconButton
            title="Chỉnh sửa"
            color="primary"
            onClick={() => handleClickIconEdit(item)}
          >
            <Pencil size={16} />
          </AppIconButton>
        ),
      },
    ],
    [],
  );

  return (
    <>
      <AppDataTable
        columns={columns}
        rows={post}
        rowKey={(item) => item.id}
        emptyMessage="Chưa có bài viết nào."
        minWidth={700}
      />

      {selectedPost && openEditPostModal && (
        <PostFormModal
          mode="edit"
          open={openEditPostModal}
          onClose={() => {
            setEditPostModal(false);
            setSelectedPost(null);
          }}
          refetchPost={refetchPost}
          post={selectedPost}
        />
      )}
    </>
  );
}
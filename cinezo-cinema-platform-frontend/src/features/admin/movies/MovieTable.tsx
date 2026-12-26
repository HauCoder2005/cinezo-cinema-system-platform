/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useMemo, useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Link from "next/link";
import { Pencil, Trash2, Eye } from "lucide-react";
import dayjs from "dayjs";
import { IMovie, useDeleteMovieMutation } from "@/types/data/movie";
import AppDataTable, { type AppDataTableColumn } from "@/components/common/AppDataTable";
import AppStatusBadge from "@/components/common/AppStatusBadge";
import AppIconButton from "@/components/common/AppIconButton";
import AppConfirmDialog from "@/components/common/AppConfirmDialog";
import { notify } from "@/lib/notifications";
import { resolveMediaUrl } from "@/utils/media";

interface MovieTableProps {
  movies: IMovie[];
  refetchMovies: () => void;
}

function renderStatusBadge(status: string) {
  switch (status) {
    case "NOW_SHOWING":
      return <AppStatusBadge status="success" label="Đang chiếu" />;
    case "COMING_SOON":
      return <AppStatusBadge status="warning" label="Sắp chiếu" />;
    case "ENDED":
      return <AppStatusBadge status="info" label="Ngừng chiếu" />;
    default:
      return <AppStatusBadge status="info" label={status} />;
  }
}

export default function MovieTable({ movies, refetchMovies }: MovieTableProps) {
  const [openDeletePopup, setOpenDeletePopup] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const { mutate: deleteMovie, isPending } = useDeleteMovieMutation();

  const handleClickIconDelete = (id: number) => {
    setSelectedId(id);
    setOpenDeletePopup(true);
  };

  const handleConfirmDelete = () => {
    if (selectedId) {
      deleteMovie(selectedId, {
        onSuccess: () => {
          setOpenDeletePopup(false);
          setSelectedId(null);
          refetchMovies();
          notify.success("Xoá phim thành công");
        },
        onError: (error: any) => {
          notify.error(error.message || "Không thể xoá phim");
        },
      });
    }
  };

  const columns = useMemo<AppDataTableColumn<IMovie>[]>(
    () => [
      {
        id: "poster",
        header: "Poster",
        render: (movie) => (
          <Box
            sx={{
              width: 48,
              height: 64,
              borderRadius: "4px",
              overflow: "hidden",
              border: "1px solid",
              borderColor: "divider",
              bgcolor: "background.default",
            }}
          >
            <img
              src={resolveMediaUrl(movie.posterUrl, "/poster/poster.jpg")}
              alt={movie.title}
              loading="lazy"
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          </Box>
        ),
      },
      {
        id: "title",
        header: "Tên Phim",
        render: (movie) => (
          <Typography variant="body2" sx={{ fontWeight: 700 }}>
            {movie.title}
          </Typography>
        ),
      },
      {
        id: "genre",
        header: "Thể Loại",
        render: (movie) => movie.genre || "N/A",
      },
      {
        id: "duration",
        header: "Thời Lượng",
        render: (movie) => `${movie.durationMinutes} phút`,
      },
      {
        id: "releaseDate",
        header: "Ngày Khởi Chiếu",
        render: (movie) =>
          movie.releaseDate ? dayjs(movie.releaseDate).format("DD/MM/YYYY") : "--",
      },
      {
        id: "status",
        header: "Trạng Thái",
        render: (movie) => renderStatusBadge(movie.status),
      },
      {
        id: "actions",
        header: "Thao Tác",
        align: "right",
        render: (movie) => (
          <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 0.5 }}>
            <Link href={`/admin/movies/${movie.id}`}>
              <AppIconButton title="Xem chi tiết">
                <Eye size={16} />
              </AppIconButton>
            </Link>
            <Link href={`/admin/movies/${movie.id}`}>
              <AppIconButton title="Chỉnh sửa" color="primary">
                <Pencil size={16} />
              </AppIconButton>
            </Link>
            <AppIconButton
              title="Xóa"
              color="error"
              onClick={() => handleClickIconDelete(movie.id)}
            >
              <Trash2 size={16} />
            </AppIconButton>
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
        rows={movies}
        rowKey={(movie) => movie.id}
        emptyMessage="Chưa có phim nào trong danh sách."
        minWidth={650}
      />

      <AppConfirmDialog
        open={openDeletePopup}
        onClose={() => setOpenDeletePopup(false)}
        onConfirm={handleConfirmDelete}
        title="Xác nhận xóa phim"
        message="Bạn có chắc chắn muốn xóa bộ phim này khỏi hệ thống? Thao tác này không thể hoàn tác."
        severity="danger"
        loading={isPending}
      />
    </>
  );
}

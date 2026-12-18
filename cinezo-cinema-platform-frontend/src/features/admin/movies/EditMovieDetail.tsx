/* eslint-disable react-hooks/incompatible-library */
/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Box from "@mui/material/Box";
import Grid from "@mui/material/Grid";
import Typography from "@mui/material/Typography";
import {
  ArrowLeft,
  FileText,
  Film,
  Image as ImageIcon,
  Link2,
  Play,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";
import dayjs from "dayjs";

import {
  Movie,
  MovieFormData,
  MovieGenreList,
  useUpdateMovieMutation,
} from "@/types/data/movie";
import { useNotification } from "@/hooks/useNotification";
import { resolveMediaUrl } from "@/utils/media";
import AppPageHeader from "@/components/common/AppPageHeader";
import AppButton from "@/components/common/AppButton";
import AppInput from "@/components/common/AppInput";
import AppSelect from "@/components/common/AppSelect";
import AppIconButton from "@/components/common/AppIconButton";
import { AdminSection, AdminSectionBlock } from "@/components/common/AdminSection";

interface EditMovieDetailProps {
  movieId: string;
}

const STATUS_OPTIONS = [
  { value: "NOW_SHOWING", label: "Đang chiếu" },
  { value: "COMING_SOON", label: "Sắp chiếu" },
  { value: "ENDED", label: "Ngừng chiếu" },
];

export default function EditMovieDetail({ movieId }: EditMovieDetailProps) {
  const id = movieId;
  const { data: movieData, refetch: refetchMovie } = useQuery({
    ...Movie.getMoviesDetail(Number(id)),
  });
  const n = useNotification();
  const { mutate: updateMovie, isPending: isUpdating } = useUpdateMovieMutation();
  const [previews, setPreviews] = useState<{
    poster: string | null;
    banner: string | null;
  }>({
    poster: null,
    banner: null,
  });

  const getYouTubeEmbedUrl = (url: string | undefined): string | null => {
    if (!url) return null;
    const patterns = [
      /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&\n?#]+)/,
      /youtube\.com\/watch\?.*v=([^&\n?#]+)/,
    ];
    for (const pattern of patterns) {
      const match = url.match(pattern);
      if (match && match[1]) {
        return `https://www.youtube.com/embed/${match[1]}`;
      }
    }
    if (url.includes("youtube.com/embed/")) {
      return url;
    }
    return null;
  };

  const method = useForm<MovieFormData>({
    defaultValues: {
      title: "",
      director: "",
      durationMinutes: 0,
      cast: "",
      genre: "",
      language: "",
      format: "",
      status: "COMING_SOON",
      releaseDate: "",
      endDate: "",
      trailerUrl: "",
      shortDescription: "",
      description: "",
      posterFile: null,
      bannerFile: null,
      posterUrl: "",
      bannerUrl: "",
    },
    mode: "onChange",
  });

  useEffect(() => {
    if (!movieData?.data) return;
    method.reset({
      title: movieData.data.title,
      director: movieData.data.director,
      durationMinutes: movieData.data.durationMinutes,
      cast: movieData.data.cast,
      genre: movieData.data.genre,
      language: movieData.data.language,
      format: movieData.data.format,
      status: movieData.data.status,
      shortDescription: movieData.data.shortDescription,
      releaseDate: movieData.data.releaseDate
        ? dayjs(movieData.data.releaseDate).format("YYYY-MM-DD")
        : "",
      endDate: movieData.data.endDate
        ? dayjs(movieData.data.endDate).format("YYYY-MM-DD")
        : "",
      posterFile: null,
      bannerFile: null,
      posterUrl: movieData.data.posterUrl || "",
      bannerUrl: movieData.data.bannerUrl || "",
      trailerUrl: movieData.data.trailerUrl,
      description: movieData.data.description,
    });
  }, [id, method, movieData]);

  const onSubmit = (data: MovieFormData) => {
    const formData = new FormData();
    Object.entries(data).forEach(([key, value]) => {
      if (key === "posterFile" && value instanceof FileList && value.length > 0) {
        formData.append("posterFile", value[0]);
      } else if (
        key === "bannerFile" &&
        value instanceof FileList &&
        value.length > 0
      ) {
        formData.append("bannerFile", value[0]);
      } else if (value !== undefined && value !== null) {
        if (typeof value === "object") {
          formData.append(key, JSON.stringify(value));
        } else {
          formData.append(key, String(value));
        }
      }
    });
    formData.delete("posterUrl");
    formData.delete("bannerUrl");

    updateMovie(
      { id: Number(id), payload: formData },
      {
        onSuccess: () => {
          n.success("Cập nhật phim thành công");
          refetchMovie();
        },
        onError: (error) => {
          n.error(error.message);
        },
      }
    );
  };

  const trailerUrl = method.watch("trailerUrl") || movieData?.data.trailerUrl;
  const embedUrl = getYouTubeEmbedUrl(trailerUrl);

  const handleFileChange = (
    e: React.ChangeEvent<HTMLInputElement>,
    fieldName: "posterFile" | "bannerFile"
  ) => {
    const file = e.target.files;
    if (file && file[0]) {
      const url = URL.createObjectURL(file[0]);
      setPreviews((prev) => ({
        ...prev,
        [fieldName === "posterFile" ? "poster" : "banner"]: url,
      }));
      method.setValue(fieldName, file);
    }
  };

  const removeImage = (
    e: React.MouseEvent<HTMLButtonElement>,
    fieldName: "posterFile" | "bannerFile"
  ) => {
    e.preventDefault();
    e.stopPropagation();
    setPreviews((prev) => ({
      ...prev,
      [fieldName === "posterFile" ? "poster" : "banner"]: null,
    }));
    (method.setValue as any)(fieldName, null);
  };

  useEffect(() => {
    return () => {
      if (previews.poster) URL.revokeObjectURL(previews.poster);
      if (previews.banner) URL.revokeObjectURL(previews.banner);
    };
  }, [previews]);

  const genreOptions = MovieGenreList.map((item) => ({
    value: item.value,
    label: item.label,
  }));

  return (
    <Box
      component="form"
      onSubmit={method.handleSubmit(onSubmit)}
      sx={{ pb: 5, width: "100%" }}
    >
      <AppPageHeader
        title={movieData?.data.title || "Chỉnh sửa chi tiết phim"}
        subtitle="Cập nhật thông tin nội dung, lịch khởi chiếu, poster, banner và đường dẫn trailer."
        breadcrumbs={[
          { label: "Quản lý phim", href: "/admin/movies" },
          { label: "Chỉnh sửa chi tiết" },
        ]}
        actions={
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1.25 }}>
            <AppButton
              component={Link}
              href="/admin/movies"
              variantType="outline"
              startIcon={<ArrowLeft size={16} />}
            >
              Quay lại
            </AppButton>
            <AppButton
              type="button"
              variantType="ghost"
              onClick={() => method.reset()}
              disabled={isUpdating}
            >
              Hoàn tác
            </AppButton>
            <AppButton type="submit" variantType="primary" loading={isUpdating}>
              Lưu thay đổi
            </AppButton>
          </Box>
        }
      />

      <Grid container spacing={3} alignItems="start">
        {/* LEFT: DETAILS FORM */}
        <Grid size={{ xs: 12, xl: 8 }}>
          <AdminSection>
            <AdminSectionBlock sx={{ py: 1.75 }}>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1.25 }}>
                <Box
                  sx={{
                    width: 34,
                    height: 34,
                    borderRadius: "6px",
                    bgcolor: "var(--cz-accent-soft)",
                    color: "primary.main",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <FileText size={17} />
                </Box>
                <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                  Thông tin chi tiết
                </Typography>
              </Box>
            </AdminSectionBlock>

            <AdminSectionBlock noBorder>
              <Grid container spacing={2.5}>
                <Grid size={{ xs: 12 }}>
                  <AppInput
                    size="small"
                    label="Tên phim chính thức"
                    InputLabelProps={{ shrink: true }}
                    {...method.register("title")}
                  />
                </Grid>

                <Grid size={{ xs: 12, sm: 6 }}>
                  <AppInput
                    size="small"
                    label="Đạo diễn"
                    InputLabelProps={{ shrink: true }}
                    {...method.register("director")}
                  />
                </Grid>

                <Grid size={{ xs: 12, sm: 6 }}>
                  <AppInput
                    size="small"
                    label="Thời lượng (phút)"
                    type="number"
                    InputLabelProps={{ shrink: true }}
                    {...method.register("durationMinutes")}
                  />
                </Grid>

                <Grid size={{ xs: 12 }}>
                  <AppInput
                    size="small"
                    label="Dàn diễn viên"
                    InputLabelProps={{ shrink: true }}
                    {...method.register("cast")}
                  />
                </Grid>

                <Grid size={{ xs: 12, sm: 6 }}>
                  <Controller
                    name="genre"
                    control={method.control}
                    render={({ field }) => (
                      <AppSelect
                        size="small"
                        label="Thể loại"
                        placeholder="Chọn thể loại"
                        options={genreOptions}
                        value={field.value ?? ""}
                        onChange={field.onChange}
                      />
                    )}
                  />
                </Grid>

                <Grid size={{ xs: 12, sm: 6 }}>
                  <Controller
                    name="status"
                    control={method.control}
                    render={({ field }) => (
                      <AppSelect
                        size="small"
                        label="Trạng thái phát hành"
                        options={STATUS_OPTIONS}
                        value={field.value ?? "COMING_SOON"}
                        onChange={field.onChange}
                      />
                    )}
                  />
                </Grid>

                <Grid size={{ xs: 12, sm: 6 }}>
                  <AppInput
                    size="small"
                    label="Ngày khởi chiếu"
                    type="date"
                    InputLabelProps={{ shrink: true }}
                    {...method.register("releaseDate")}
                  />
                </Grid>

                <Grid size={{ xs: 12, sm: 6 }}>
                  <AppInput
                    size="small"
                    label="Ngày kết thúc (dự kiến)"
                    type="date"
                    InputLabelProps={{ shrink: true }}
                    {...method.register("endDate")}
                  />
                </Grid>

                <Grid size={{ xs: 12 }}>
                  <AppInput
                    size="small"
                    label="Nội dung tóm tắt"
                    multiline
                    rows={4}
                    InputLabelProps={{ shrink: true }}
                    {...method.register("shortDescription")}
                  />
                </Grid>

                <Grid size={{ xs: 12 }}>
                  <AppInput
                    size="small"
                    label="Nội dung chi tiết"
                    multiline
                    rows={5}
                    InputLabelProps={{ shrink: true }}
                    {...method.register("description")}
                  />
                </Grid>
              </Grid>
            </AdminSectionBlock>
          </AdminSection>
        </Grid>

        {/* RIGHT: MEDIA */}
        <Grid size={{ xs: 12, xl: 4 }}>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
            {/* Poster */}
            <AdminSection>
              <AdminSectionBlock sx={{ py: 1.5 }}>
                <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                  <ImageIcon size={17} color="var(--cz-accent)" />
                  <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                    Poster phim
                  </Typography>
                </Box>
              </AdminSectionBlock>
              <AdminSectionBlock noBorder>
                <Box
                  sx={{
                    position: "relative",
                    aspectRatio: "2 / 3",
                    width: "100%",
                    maxWidth: 260,
                    mx: "auto",
                    borderRadius: "8px",
                    overflow: "hidden",
                    border: "1px dashed",
                    borderColor: "divider",
                    bgcolor: "background.default",
                  }}
                >
                  {previews.poster ? (
                    <>
                      <img
                        alt="Xem trước poster"
                        src={previews.poster}
                        style={{ width: "100%", height: "100%", objectFit: "cover" }}
                      />
                      <Box sx={{ position: "absolute", top: 8, right: 8 }}>
                        <AppIconButton
                          type="button"
                          title="Xóa ảnh mới chọn"
                          color="error"
                          onClick={(e) => removeImage(e, "posterFile")}
                          sx={{ bgcolor: "background.paper", border: "1px solid", borderColor: "divider" }}
                        >
                          <Trash2 size={16} />
                        </AppIconButton>
                      </Box>
                    </>
                  ) : (
                    <Box
                      component="label"
                      sx={{
                        display: "block",
                        width: "100%",
                        height: "100%",
                        cursor: "pointer",
                        position: "relative",
                        "&:hover .poster-overlay": { opacity: 1 },
                      }}
                    >
                      <img
                        alt="Poster phim"
                        src={resolveMediaUrl(movieData?.data.posterUrl, "/poster/poster.jpg")}
                        style={{ width: "100%", height: "100%", objectFit: "cover" }}
                      />
                      <Box
                        className="poster-overlay"
                        sx={{
                          position: "absolute",
                          inset: 0,
                          bgcolor: "rgba(0,0,0,0.55)",
                          color: "#fff",
                          opacity: 0,
                          transition: "opacity 200ms ease",
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: 0.75,
                        }}
                      >
                        <UploadCloud size={26} />
                        <Typography variant="caption" sx={{ fontWeight: 700 }}>
                          Tải poster mới
                        </Typography>
                      </Box>
                      <input
                        type="file"
                        accept="image/*"
                        hidden
                        onChange={(e) => handleFileChange(e, "posterFile")}
                      />
                    </Box>
                  )}
                </Box>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ display: "block", textAlign: "center", mt: 1.5 }}
                >
                  Định dạng 2:3 (1000x1500px), JPG/PNG
                </Typography>
              </AdminSectionBlock>
            </AdminSection>

            {/* Banner */}
            <AdminSection>
              <AdminSectionBlock sx={{ py: 1.5 }}>
                <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                  <Film size={17} color="var(--cz-accent)" />
                  <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                    Banner ngang
                  </Typography>
                </Box>
              </AdminSectionBlock>
              <AdminSectionBlock noBorder>
                <Box
                  sx={{
                    position: "relative",
                    aspectRatio: "16 / 9",
                    width: "100%",
                    borderRadius: "8px",
                    overflow: "hidden",
                    border: "1px dashed",
                    borderColor: "divider",
                    bgcolor: "background.default",
                  }}
                >
                  {previews.banner ? (
                    <>
                      <img
                        alt="Xem trước banner"
                        src={previews.banner}
                        style={{ width: "100%", height: "100%", objectFit: "cover" }}
                      />
                      <Box sx={{ position: "absolute", top: 8, right: 8 }}>
                        <AppIconButton
                          type="button"
                          title="Xóa ảnh mới chọn"
                          color="error"
                          onClick={(e) => removeImage(e, "bannerFile")}
                          sx={{ bgcolor: "background.paper", border: "1px solid", borderColor: "divider" }}
                        >
                          <Trash2 size={16} />
                        </AppIconButton>
                      </Box>
                    </>
                  ) : (
                    <Box
                      component="label"
                      sx={{
                        display: "block",
                        width: "100%",
                        height: "100%",
                        cursor: "pointer",
                        position: "relative",
                        "&:hover .banner-overlay": { opacity: 1 },
                      }}
                    >
                      <img
                        alt="Banner phim"
                        src={resolveMediaUrl(movieData?.data.bannerUrl, "/poster/poster.jpg")}
                        style={{ width: "100%", height: "100%", objectFit: "cover" }}
                      />
                      <Box
                        className="banner-overlay"
                        sx={{
                          position: "absolute",
                          inset: 0,
                          bgcolor: "rgba(0,0,0,0.55)",
                          color: "#fff",
                          opacity: 0,
                          transition: "opacity 200ms ease",
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: 0.75,
                        }}
                      >
                        <UploadCloud size={26} />
                        <Typography variant="caption" sx={{ fontWeight: 700 }}>
                          Tải banner mới
                        </Typography>
                      </Box>
                      <input
                        type="file"
                        accept="image/*"
                        hidden
                        onChange={(e) => handleFileChange(e, "bannerFile")}
                      />
                    </Box>
                  )}
                </Box>
              </AdminSectionBlock>
            </AdminSection>

            {/* Trailer */}
            <AdminSection>
              <AdminSectionBlock sx={{ py: 1.5 }}>
                <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                  <Play size={17} color="var(--cz-accent)" />
                  <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                    Link Trailer
                  </Typography>
                </Box>
              </AdminSectionBlock>
              <AdminSectionBlock noBorder>
                <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
                  <AppInput
                    size="small"
                    label="URL YouTube"
                    placeholder="https://www.youtube.com/watch?v=..."
                    startAdornment={<Link2 size={15} />}
                    InputLabelProps={{ shrink: true }}
                    {...method.register("trailerUrl")}
                  />

                  <Box
                    sx={{
                      aspectRatio: "16 / 9",
                      width: "100%",
                      borderRadius: "8px",
                      border: "1px solid",
                      borderColor: "divider",
                      bgcolor: "background.default",
                      overflow: "hidden",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {embedUrl ? (
                      <iframe
                        src={embedUrl}
                        style={{ width: "100%", height: "100%", border: 0 }}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                        title="Movie Trailer"
                      />
                    ) : (
                      <Box sx={{ textAlign: "center", color: "text.secondary" }}>
                        <Play size={28} />
                        <Typography variant="caption" sx={{ display: "block", mt: 0.75 }}>
                          {trailerUrl ? "URL YouTube không hợp lệ" : "Chưa có trailer"}
                        </Typography>
                      </Box>
                    )}
                  </Box>
                </Box>
              </AdminSectionBlock>
            </AdminSection>
          </Box>
        </Grid>
      </Grid>
    </Box>
  );
}

/* eslint-disable @next/next/no-img-element */
"use client";

import React, { ChangeEvent, MouseEvent, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Box from "@mui/material/Box";
import Grid from "@mui/material/Grid";
import Typography from "@mui/material/Typography";
import { Trash2, UploadCloud } from "lucide-react";
import { yupResolver } from "@hookform/resolvers/yup";
import { Controller, Resolver, SubmitHandler, useForm } from "react-hook-form";

import AppDialog from "@/components/common/AppDialog";
import AppButton from "@/components/common/AppButton";
import AppInput from "@/components/common/AppInput";
import AppSelect from "@/components/common/AppSelect";
import AppIconButton from "@/components/common/AppIconButton";
import { AdminSection, AdminSectionBlock } from "@/components/common/AdminSection";
import { useNotification } from "@/hooks/useNotification";
import { useThemeMode } from "@/providers/AppThemeProvider";
import { createPostSchema } from "@/types/data/post/schema/post";
import {
  Category,
  IPost,
  PostFormValues,
  useUpdatePostMutation,
} from "@/types/data/post";

const MDEditor = dynamic(() => import("@uiw/react-md-editor"), {
  ssr: false,
});

const FORM_ID = "edit-post-form";
const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

function toDateTimeLocal(value?: string | null): string {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value.slice(0, 16);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export default function EditPostModal({
  open,
  onClose,
  refetchPost,
  post,
}: {
  open: boolean;
  onClose: () => void;
  refetchPost: () => void;
  post: IPost;
}) {
  const n = useNotification();
  const { mode } = useThemeMode();
  const urlImage = process.env.NEXT_PUBLIC_IMAGE_URL || "";

  const [uploadedPreview, setUploadedPreview] = useState<string | null>(null);
  const [imageCleared, setImageCleared] = useState(false);

  const postResolver = yupResolver(createPostSchema()) as Resolver<PostFormValues>;

  const {
    register,
    control,
    handleSubmit,
    reset,
    resetField,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<PostFormValues>({
    defaultValues: {
      title: post?.title ?? "",
      slug: post?.slug ?? "",
      excerpt: post?.excerpt ?? "",
      content: post?.content ?? "",
      category: post?.category ?? "",
      cover_url: post?.coverUrl ?? "",
      coverUrl: post?.coverUrl ?? "",
      is_published: post?.published === true || post?.published === 1 ? 1 : 0,
      published_at: toDateTimeLocal(post?.publishedAt),
    },
    mode: "onChange",
    resolver: postResolver,
  });

  const { mutate: updatePost, isPending: isUpdating } = useUpdatePostMutation();
  const isSaving = isSubmitting || isUpdating;

  useEffect(() => {
    if (!open || !post) return;
    reset({
      title: post.title ?? "",
      slug: post.slug ?? "",
      excerpt: post.excerpt ?? "",
      content: post.content ?? "",
      category: post.category ?? "",
      cover_url: post.coverUrl ?? "",
      coverUrl: post.coverUrl ?? "",
      is_published: post.published === true || post.published === 1 ? 1 : 0,
      published_at: toDateTimeLocal(post.publishedAt),
    });
  }, [open, post, reset]);

  useEffect(() => {
    return () => {
      if (uploadedPreview) {
        URL.revokeObjectURL(uploadedPreview);
      }
    };
  }, [uploadedPreview]);

  const existingPreview =
    !imageCleared && post?.coverUrl
      ? post.coverUrl.startsWith("http")
        ? post.coverUrl
        : `${urlImage}${post.coverUrl}`
      : null;
  const bannerPreview = uploadedPreview ?? existingPreview;

  const handleBannerFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
      n.error("Ảnh banner chỉ hỗ trợ định dạng JPEG, PNG hoặc WEBP.");
      event.target.value = "";
      resetField("bannerFile");
      return;
    }

    if (file.size > MAX_IMAGE_SIZE) {
      n.error("Ảnh banner không được vượt quá 5 MB.");
      event.target.value = "";
      resetField("bannerFile");
      return;
    }

    if (uploadedPreview) {
      URL.revokeObjectURL(uploadedPreview);
    }

    setUploadedPreview(URL.createObjectURL(file));
    setImageCleared(false);
  };

  const removeBannerImage = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();

    if (uploadedPreview) {
      URL.revokeObjectURL(uploadedPreview);
    }

    setUploadedPreview(null);
    setImageCleared(true);
    resetField("bannerFile");
    setValue("coverUrl", "");
    setValue("cover_url", "");
  };

  const onSubmit: SubmitHandler<PostFormValues> = (data) => {
    const formData = new FormData();
    formData.append("title", data.title.trim());
    formData.append("slug", data.slug.trim());
    formData.append("excerpt", data.excerpt.trim());
    formData.append("content", data.content);
    formData.append("category", data.category);
    formData.append("coverUrl", data.coverUrl || data.cover_url || "");
    formData.append("published", data.is_published === 1 ? "true" : "false");

    if (data.published_at) {
      formData.append("publishedAt", data.published_at);
    }

    if (data.bannerFile && data.bannerFile.length > 0) {
      formData.append("bannerFile", data.bannerFile[0]);
    }

    updatePost(
      { id: post.id, payload: formData },
      {
        onSuccess: async () => {
          n.success("Cập nhật bài viết thành công!");
          onClose();
          await Promise.resolve(refetchPost());
        },
        onError: (err) => {
          n.error(err.message || "Cập nhật bài viết thất bại.");
        },
      }
    );
  };

  const standardCategories = [
    { value: Category.HOME, label: "Trang chủ" },
    { value: Category.MOVIE_DETAIL, label: "Chi tiết phim" },
    { value: Category.PROMO, label: "Khuyến mãi" },
    { value: "NEWS", label: "Tin tức" },
    { value: "DISCOUNT", label: "Ưu đãi" },
  ];
  const categoryOptions =
    post?.category && !standardCategories.some((c) => c.value === post.category)
      ? [{ value: post.category, label: post.category }, ...standardCategories]
      : standardCategories;

  const statusOptions = [
    { value: 0, label: "Bản nháp" },
    { value: 1, label: "Xuất bản" },
  ];

  const actions = (
    <>
      <AppButton variantType="ghost" onClick={onClose} disabled={isSaving}>
        Hủy
      </AppButton>
      <AppButton
        type="submit"
        form={FORM_ID}
        variantType="primary"
        loading={isSaving}
      >
        Lưu thay đổi
      </AppButton>
    </>
  );

  return (
    <AppDialog
      open={open}
      onClose={isSaving ? undefined : onClose}
      title="Chỉnh sửa bài viết"
      subtitle={post?.title ? `Cập nhật nội dung cho "${post.title}"` : undefined}
      actions={actions}
      maxWidth={false}
      PaperProps={{
        sx: {
          width: "min(96vw, 1380px)",
          maxWidth: "none",
        },
      }}
    >
      <Box component="form" id={FORM_ID} onSubmit={handleSubmit(onSubmit)}>
        <Grid container spacing={2.5} alignItems="stretch">
          <Grid size={{ xs: 12, lg: 5 }}>
            <AdminSection sx={{ height: "100%" }}>
              <AdminSectionBlock noBorder>
                <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
                  <AppInput
                    size="small"
                    label="Tiêu đề *"
                    placeholder="Nhập tiêu đề bài viết"
                    InputLabelProps={{ shrink: true }}
                    error={!!errors.title}
                    helperText={errors.title?.message as string}
                    {...register("title")}
                  />

                  <AppInput
                    size="small"
                    label="Slug *"
                    placeholder="vi-du-slug-bai-viet"
                    InputLabelProps={{ shrink: true }}
                    error={!!errors.slug}
                    helperText={errors.slug?.message as string}
                    {...register("slug")}
                  />

                  <AppInput
                    size="small"
                    label="Mô tả ngắn *"
                    placeholder="Nhập nội dung tóm tắt bài viết"
                    multiline
                    rows={3}
                    InputLabelProps={{ shrink: true }}
                    error={!!errors.excerpt}
                    helperText={errors.excerpt?.message as string}
                    {...register("excerpt")}
                  />

                  <Grid container spacing={2}>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      <Controller
                        name="category"
                        control={control}
                        render={({ field }) => (
                          <AppSelect
                            size="small"
                            label="Danh mục *"
                            options={categoryOptions}
                            value={field.value ?? ""}
                            onChange={field.onChange}
                            error={!!errors.category}
                            helperText={errors.category?.message as string}
                          />
                        )}
                      />
                    </Grid>

                    <Grid size={{ xs: 12, sm: 6 }}>
                      <Controller
                        name="is_published"
                        control={control}
                        render={({ field }) => (
                          <AppSelect
                            size="small"
                            label="Trạng thái"
                            options={statusOptions}
                            value={field.value ?? 0}
                            onChange={(e) => field.onChange(Number(e.target.value))}
                          />
                        )}
                      />
                    </Grid>
                  </Grid>

                  <AppInput
                    size="small"
                    label="Thời gian xuất bản"
                    type="datetime-local"
                    InputLabelProps={{ shrink: true }}
                    error={!!errors.published_at}
                    helperText={errors.published_at?.message as string}
                    {...register("published_at")}
                  />

                  <Box>
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{ fontWeight: 700, mb: 1, display: "block" }}
                    >
                      Ảnh bìa bài viết
                    </Typography>
                    <Box
                      sx={{
                        height: 190,
                        borderRadius: "8px",
                        border: "1px dashed",
                        borderColor: "divider",
                        bgcolor: "background.default",
                        overflow: "hidden",
                        position: "relative",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      {bannerPreview ? (
                        <>
                          <img
                            src={bannerPreview}
                            alt="Xem trước ảnh bìa bài viết"
                            style={{ width: "100%", height: "100%", objectFit: "cover" }}
                          />
                          <Box sx={{ position: "absolute", top: 8, right: 8 }}>
                            <AppIconButton
                              title="Xóa ảnh bìa"
                              color="error"
                              onClick={removeBannerImage}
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
                            width: "100%",
                            height: "100%",
                            display: "flex",
                            flexDirection: "column",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: 0.75,
                            cursor: "pointer",
                            p: 2,
                            textAlign: "center",
                          }}
                        >
                          <UploadCloud size={26} color="var(--cz-accent)" />
                          <Typography variant="body2" sx={{ fontWeight: 700 }}>
                            Tải ảnh bìa lên
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            JPEG, PNG hoặc WEBP, tối đa 5 MB
                          </Typography>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            hidden
                            {...register("bannerFile", {
                              onChange: handleBannerFileChange,
                            })}
                          />
                        </Box>
                      )}
                    </Box>
                  </Box>
                </Box>
              </AdminSectionBlock>
            </AdminSection>
          </Grid>

          <Grid size={{ xs: 12, lg: 7 }}>
            <AdminSection sx={{ height: "100%" }}>
              <AdminSectionBlock sx={{ py: 1.5, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                  Nội dung bài viết *
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Hỗ trợ Markdown
                </Typography>
              </AdminSectionBlock>
              <AdminSectionBlock noBorder>
                <Controller
                  name="content"
                  control={control}
                  render={({ field }) => (
                    <Box
                      data-color-mode={mode}
                      sx={{
                        overflow: "hidden",
                        borderRadius: "6px",
                        border: "1px solid",
                        borderColor: errors.content ? "error.main" : "divider",
                      }}
                    >
                      <MDEditor
                        value={field.value ?? ""}
                        onChange={(value) => field.onChange(value ?? "")}
                        onBlur={field.onBlur}
                        preview="live"
                        height={540}
                        visibleDragbar={false}
                        textareaProps={{
                          name: field.name,
                          placeholder: "Nhập nội dung bài viết bằng Markdown...",
                          "aria-label": "Nội dung bài viết bằng Markdown",
                        }}
                      />
                    </Box>
                  )}
                />
                {errors.content?.message && (
                  <Typography variant="caption" color="error.main" sx={{ mt: 0.75, display: "block" }}>
                    {String(errors.content.message)}
                  </Typography>
                )}
              </AdminSectionBlock>
            </AdminSection>
          </Grid>
        </Grid>
      </Box>
    </AppDialog>
  );
}

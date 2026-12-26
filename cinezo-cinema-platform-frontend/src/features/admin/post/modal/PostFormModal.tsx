"use client";

import React, { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Box from "@mui/material/Box";
import Grid from "@mui/material/Grid";
import Typography from "@mui/material/Typography";
import { yupResolver } from "@hookform/resolvers/yup";
import { Controller, Resolver, SubmitHandler, useForm } from "react-hook-form";

import AppDialog from "@/components/common/AppDialog";
import AppButton from "@/components/common/AppButton";
import AppInput from "@/components/common/AppInput";
import AppSelect from "@/components/common/AppSelect";
import AppImageUploader from "@/components/common/AppImageUploader";
import { AdminSection, AdminSectionBlock } from "@/components/common/AdminSection";
import { useNotification } from "@/hooks/useNotification";
import { useThemeMode } from "@/providers/AppThemeProvider";
import { isRecordActive } from "@/utils/format";
import { createPostSchema } from "@/types/data/post/schema/post";
import {
  Category,
  initialPostData,
  IPost,
  PostFormValues,
  useCreatePostMutation,
  useUpdatePostMutation,
} from "@/types/data/post";

const MDEditor = dynamic(() => import("@uiw/react-md-editor"), {
  ssr: false,
});

const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const postResolver = yupResolver(createPostSchema()) as Resolver<PostFormValues>;

const STANDARD_CATEGORIES = [
  { value: Category.HOME, label: "Trang chủ" },
  { value: Category.MOVIE_DETAIL, label: "Chi tiết phim" },
  { value: Category.PROMO, label: "Khuyến mãi" },
  { value: "NEWS", label: "Tin tức" },
  { value: "DISCOUNT", label: "Ưu đãi" },
];

const STATUS_OPTIONS = [
  { value: 0, label: "Bản nháp" },
  { value: 1, label: "Xuất bản" },
];

function toDateTimeLocal(value?: string | null): string {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value.slice(0, 16);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}`;
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message) return message;
  }
  return fallback;
}

export interface PostFormModalProps {
  mode: "create" | "edit";
  open: boolean;
  onClose: () => void;
  refetchPost: () => Promise<unknown> | void;
  post?: IPost | null;
}

export default function PostFormModal({
  mode,
  open,
  onClose,
  refetchPost,
  post,
}: PostFormModalProps) {
  const isEdit = mode === "edit";
  const formId = isEdit ? "edit-post-form" : "add-post-form";
  const notification = useNotification();
  const { mode: themeMode } = useThemeMode();

  const ownerKey = isEdit ? `edit-${post?.id ?? "none"}` : "create";
  const [imageState, setImageState] = useState<{
    ownerKey: string;
    file: File | null;
    uploadedPreview: string | null;
    cleared: boolean;
  }>({ ownerKey, file: null, uploadedPreview: null, cleared: false });

  const activeImageState =
    imageState.ownerKey === ownerKey
      ? imageState
      : { ownerKey, file: null, uploadedPreview: null, cleared: false };

  const { mutate: createPost, isPending: isCreating } = useCreatePostMutation();
  const { mutate: updatePost, isPending: isUpdating } = useUpdatePostMutation();

  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<PostFormValues>({
    defaultValues:
      isEdit && post
        ? {
            title: post.title ?? "",
            slug: post.slug ?? "",
            excerpt: post.excerpt ?? "",
            content: post.content ?? "",
            category: post.category ?? "",
            cover_url: post.coverUrl ?? "",
            coverUrl: post.coverUrl ?? "",
            is_published: isRecordActive(post.published) ? 1 : 0,
            published_at: toDateTimeLocal(post.publishedAt),
          }
        : initialPostData,
    mode: "onChange",
    resolver: postResolver,
  });

  const isSaving = isSubmitting || isCreating || isUpdating;

  useEffect(() => {
    if (!open) return;
    if (isEdit && post) {
      reset({
        title: post.title ?? "",
        slug: post.slug ?? "",
        excerpt: post.excerpt ?? "",
        content: post.content ?? "",
        category: post.category ?? "",
        cover_url: post.coverUrl ?? "",
        coverUrl: post.coverUrl ?? "",
        is_published: isRecordActive(post.published) ? 1 : 0,
        published_at: toDateTimeLocal(post.publishedAt),
      });
    } else {
      reset(initialPostData);
    }
  }, [open, isEdit, post, reset]);

  useEffect(() => {
    const url = imageState.uploadedPreview;
    return () => {
      if (url?.startsWith("blob:")) {
        URL.revokeObjectURL(url);
      }
    };
  }, [imageState.uploadedPreview]);

  const postCategory = post?.category;
  const categoryOptions = useMemo(() => {
    if (
      postCategory &&
      !STANDARD_CATEGORIES.some((c) => c.value === postCategory)
    ) {
      return [{ value: postCategory, label: postCategory }, ...STANDARD_CATEGORIES];
    }
    return STANDARD_CATEGORIES;
  }, [postCategory]);

  const bannerPreview =
    activeImageState.uploadedPreview ??
    (!activeImageState.cleared && isEdit ? post?.coverUrl ?? null : null);

  const handleClose = () => {
    if (isSaving) return;
    setImageState({ ownerKey, file: null, uploadedPreview: null, cleared: false });
    reset(initialPostData);
    onClose();
  };

  const handleFileSelect = (file: File) => {
    setImageState({
      ownerKey,
      file,
      uploadedPreview: URL.createObjectURL(file),
      cleared: false,
    });
  };

  const handleRemoveImage = () => {
    setImageState({ ownerKey, file: null, uploadedPreview: null, cleared: true });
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
    if (activeImageState.file) {
      formData.append("bannerFile", activeImageState.file);
    }

    if (isEdit) {
      if (!post) return;
      updatePost(
        { id: post.id, payload: formData },
        {
          onSuccess: async () => {
            notification.success("Cập nhật bài viết thành công!");
            handleClose();
            await Promise.resolve(refetchPost());
          },
          onError: (err) => {
            notification.error(
              getErrorMessage(err, "Cập nhật bài viết thất bại."),
            );
          },
        },
      );
      return;
    }

    createPost(formData, {
      onSuccess: async () => {
        notification.success("Thêm bài viết thành công.");
        handleClose();
        await Promise.resolve(refetchPost());
      },
      onError: (error) => {
        notification.error(
          getErrorMessage(error, "Không thể thêm bài viết. Vui lòng thử lại."),
        );
      },
    });
  };

  const actions = (
    <>
      <AppButton variantType="ghost" onClick={handleClose} disabled={isSaving}>
        Hủy
      </AppButton>
      <AppButton
        type="submit"
        form={formId}
        variantType="primary"
        loading={isSaving}
      >
        {isEdit ? "Lưu thay đổi" : "Thêm bài viết"}
      </AppButton>
    </>
  );

  return (
    <AppDialog
      open={open}
      onClose={isSaving ? undefined : handleClose}
      title={isEdit ? "Chỉnh sửa bài viết" : "Thêm bài viết mới"}
      subtitle={
        isEdit
          ? post?.title
            ? `Cập nhật nội dung cho "${post.title}"`
            : undefined
          : "Soạn nội dung bài viết, ảnh bìa và cấu hình xuất bản."
      }
      actions={actions}
      maxWidth={false}
      slotProps={{
        paper: {
          sx: {
            width: "min(96vw, 1380px)",
            maxWidth: "none",
          },
        },
      }}
    >
      <Box component="form" id={formId} onSubmit={handleSubmit(onSubmit)}>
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
                            placeholder="Chọn danh mục"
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
                            options={STATUS_OPTIONS}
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

                  <AppImageUploader
                    label="Ảnh bìa bài viết"
                    uploadText="Tải ảnh bìa lên"
                    hint="JPEG, PNG hoặc WEBP, tối đa 5 MB"
                    previewUrl={bannerPreview}
                    alt="Xem trước ảnh bìa bài viết"
                    height={190}
                    accept="image/jpeg,image/png,image/webp"
                    acceptedMimeTypes={ACCEPTED_IMAGE_TYPES}
                    maxSizeMB={5}
                    onFileSelect={handleFileSelect}
                    onRemove={handleRemoveImage}
                    onError={(msg) => notification.error(msg)}
                  />
                </Box>
              </AdminSectionBlock>
            </AdminSection>
          </Grid>

          <Grid size={{ xs: 12, lg: 7 }}>
            <AdminSection sx={{ height: "100%" }}>
              <AdminSectionBlock
                sx={{
                  py: 1.5,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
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
                      data-color-mode={themeMode}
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
                  <Typography
                    variant="caption"
                    color="error.main"
                    sx={{ mt: 0.75, display: "block" }}
                  >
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

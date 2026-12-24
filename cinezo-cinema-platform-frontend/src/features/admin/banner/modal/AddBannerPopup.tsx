"use client";

import React, { useEffect, useState } from "react";
import Box from "@mui/material/Box";
import { Controller, useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { createBannerSchema } from "@/types/data/home/schema/banner";
import { initialBannerData, useCreateBannerMutation } from "@/types/data/home/banner";
import { notify } from "@/lib/notifications";
import { buildMultipartFormData } from "@/utils/form-data";
import AppDialog from "@/components/common/AppDialog";
import AppButton from "@/components/common/AppButton";
import AppInput from "@/components/common/AppInput";
import AppSelect from "@/components/common/AppSelect";
import AppImageUploader from "@/components/common/AppImageUploader";

const BANNER_POSITION_OPTIONS = [
  { value: "HOME", label: "Trang chủ (HOME)" },
  { value: "MOVIE_DETAIL", label: "Chi tiết phim (MOVIE_DETAIL)" },
  { value: "PROMO", label: "Khuyến mãi (PROMO)" },
];

const bannerResolver = yupResolver(createBannerSchema());

interface AddBannerModalProps {
  open: boolean;
  onClose: () => void;
  refetchBanner: () => void;
}

export default function AddBannerModal({
  open,
  onClose,
  refetchBanner,
}: AddBannerModalProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewBanner, setPreviewBanner] = useState<string | null>(null);

  const methods = useForm<any>({
    defaultValues: initialBannerData,
    mode: "onChange",
    resolver: bannerResolver,
  });

  const { mutate: createBanner, isPending } = useCreateBannerMutation();

  useEffect(() => {
    return () => {
      if (previewBanner?.startsWith("blob:")) {
        URL.revokeObjectURL(previewBanner);
      }
    };
  }, [previewBanner]);

  const onSubmit = async (data: any) => {
    if (!selectedFile) {
      notify.error("Vui lòng chọn hình ảnh banner trước khi tải lên.");
      return;
    }
    const formData = buildMultipartFormData(data, {
      fileFields: ["bannerFile"],
      omitFields: ["bannerUrl", "imageUrl", "is_active", "bannerFile"],
    });
    formData.append("bannerFile", selectedFile);
    formData.set("isActive", String(data.isActive ?? data.is_active ?? true));

    createBanner(formData, {
      onSuccess: () => {
        onClose();
        notify.success("Thêm banner mới thành công");
        methods.reset();
        setSelectedFile(null);
        setPreviewBanner(null);
        refetchBanner();
      },
      onError: (error: any) => {
        notify.error(error?.message || "Thêm banner thất bại");
      },
    });
  };

  const handleFileSelect = (file: File, fileList: FileList) => {
    setSelectedFile(file);
    setPreviewBanner(URL.createObjectURL(file));
    methods.setValue("bannerFile", fileList);
  };

  const removeImage = () => {
    setSelectedFile(null);
    setPreviewBanner(null);
    methods.setValue("bannerFile", null);
  };

  const actions = (
    <>
      <AppButton variantType="ghost" onClick={onClose} disabled={isPending}>
        Hủy
      </AppButton>
      <AppButton
        variantType="primary"
        onClick={methods.handleSubmit(onSubmit)}
        loading={isPending}
      >
        Thêm Banner
      </AppButton>
    </>
  );

  return (
    <AppDialog
      open={open}
      onClose={onClose}
      title="THÊM BANNER MỚI"
      subtitle="Cấu hình tiêu đề, liên kết điều hướng và tải lên hình ảnh banner tỉ lệ 16:9"
      actions={actions}
      maxWidth="sm"
    >
      <Box
        component="form"
        onSubmit={methods.handleSubmit(onSubmit)}
        sx={{ display: "flex", flexDirection: "column", gap: 2, pt: 1 }}
      >
        <AppInput
          label="Tiêu Đề Banner"
          placeholder="Ví dụ: Siêu Phim Bom Tấn Chiếu Rạp Mùa Hè 2026"
          {...methods.register("title")}
          error={!!methods.formState.errors.title}
          helperText={methods.formState.errors.title?.message as string}
        />

        <AppInput
          label="Đường Dẫn Liên Kết (Link URL)"
          placeholder="Ví dụ: /movies/12 hoặc https://cinema-booking.com/promo"
          {...methods.register("linkUrl")}
          error={!!methods.formState.errors.linkUrl}
          helperText={methods.formState.errors.linkUrl?.message as string}
        />

        <Controller
          name="position"
          control={methods.control}
          render={({ field }) => (
            <AppSelect
              label="Vị Trí Hiển Thị"
              options={BANNER_POSITION_OPTIONS}
              value={field.value || "HOME"}
              onChange={field.onChange}
              error={!!methods.formState.errors.position}
              helperText={methods.formState.errors.position?.message as string}
            />
          )}
        />

        <AppImageUploader
          label="Hình Ảnh Banner (Tỉ lệ khuyến nghị 16:9)"
          uploadText="Tải ảnh banner 16:9 lên"
          hint="PNG, JPG, WEBP tối đa 5MB"
          previewUrl={previewBanner}
          alt="Banner preview"
          height={160}
          maxSizeMB={5}
          onFileSelect={handleFileSelect}
          onRemove={removeImage}
          onError={(msg) => notify.error(msg)}
          error={methods.formState.errors.bannerFile?.message as string | undefined}
        />
      </Box>
    </AppDialog>
  );
}
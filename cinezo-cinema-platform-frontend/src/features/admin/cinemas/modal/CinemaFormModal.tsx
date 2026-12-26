"use client";

import React, { useEffect, useState } from "react";
import Box from "@mui/material/Box";
import Grid from "@mui/material/Grid";
import { useForm } from "react-hook-form";
import {
  ICinema,
  useCreateCinemaMutation,
  useUpdateCinemaMutation,
} from "@/types/data/cinema";
import { notify } from "@/lib/notifications";
import AppDialog from "@/components/common/AppDialog";
import AppButton from "@/components/common/AppButton";
import AppInput from "@/components/common/AppInput";
import AppImageUploader from "@/components/common/AppImageUploader";
import { AdminSection, AdminSectionBlock } from "@/components/common/AdminSection";

interface CinemaFormValues {
  name: string;
  address: string;
  phone: string;
  description: string;
}

export interface CinemaFormModalProps {
  mode: "create" | "edit";
  open: boolean;
  onClose: () => void;
  cinema?: ICinema | null;
  refetchCinemas: () => void;
}

export default function CinemaFormModal({
  mode,
  open,
  onClose,
  cinema,
  refetchCinemas,
}: CinemaFormModalProps) {
  const isEdit = mode === "edit";
  const ownerKey = isEdit ? `edit-${cinema?.id ?? "none"}` : "create";
  const [imageState, setImageState] = useState<{
    ownerKey: string;
    file: File | null;
    blobPreview: string | null;
    cleared: boolean;
  }>({ ownerKey, file: null, blobPreview: null, cleared: false });

  const activeImageState =
    imageState.ownerKey === ownerKey
      ? imageState
      : { ownerKey, file: null, blobPreview: null, cleared: false };

  const methods = useForm<CinemaFormValues>({
    defaultValues: {
      name: "",
      address: "",
      phone: "",
      description: "",
    },
    mode: "onChange",
  });

  const { mutate: createCinema, isPending: isCreating } = useCreateCinemaMutation();
  const { mutate: updateCinema, isPending: isUpdating } = useUpdateCinemaMutation();
  const isPending = isCreating || isUpdating;

  useEffect(() => {
    if (!open) return;
    if (isEdit && cinema) {
      methods.reset({
        name: cinema.name || "",
        address: cinema.address || "",
        phone: cinema.phone || "",
        description: cinema.description || "",
      });
    } else {
      methods.reset({
        name: "",
        address: "",
        phone: "",
        description: "",
      });
    }
  }, [open, isEdit, cinema, methods]);

  useEffect(() => {
    const url = imageState.blobPreview;
    return () => {
      if (url?.startsWith("blob:")) {
        URL.revokeObjectURL(url);
      }
    };
  }, [imageState.blobPreview]);

  const handleClose = () => {
    if (isPending) return;
    setImageState({ ownerKey, file: null, blobPreview: null, cleared: false });
    methods.reset();
    onClose();
  };

  const handleFileSelect = (file: File) => {
    setImageState({
      ownerKey,
      file,
      blobPreview: URL.createObjectURL(file),
      cleared: false,
    });
  };

  const handleRemoveImage = () => {
    setImageState({ ownerKey, file: null, blobPreview: null, cleared: true });
  };

  const onSubmit = (data: CinemaFormValues) => {
    const formData = new FormData();
    formData.append("name", data.name.trim());
    formData.append("address", data.address.trim());
    formData.append("phone", data.phone.trim());
    formData.append("description", data.description.trim());

    if (activeImageState.file) {
      formData.append("imageUrl", activeImageState.file);
    }

    if (isEdit) {
      if (!cinema) return;
      updateCinema(
        { id: cinema.id, payload: formData },
        {
          onSuccess: () => {
            notify.success("Cập nhật thông tin rạp chiếu thành công");
            refetchCinemas();
            handleClose();
          },
          onError: (error: any) => {
            notify.error(error?.message || "Cập nhật thất bại");
          },
        },
      );
      return;
    }

    createCinema(formData, {
      onSuccess: () => {
        notify.success("Thêm rạp chiếu mới thành công");
        refetchCinemas();
        handleClose();
      },
      onError: (error: any) => {
        notify.error(error?.message || "Thêm rạp chiếu thất bại");
      },
    });
  };

  const previewUrl =
    activeImageState.blobPreview ??
    (!activeImageState.cleared && isEdit ? cinema?.imageUrl ?? null : null);

  const actions = (
    <>
      <AppButton variantType="ghost" onClick={handleClose} disabled={isPending}>
        Hủy
      </AppButton>
      <AppButton
        variantType="primary"
        onClick={methods.handleSubmit(onSubmit)}
        loading={isPending}
      >
        {isEdit ? "Lưu thay đổi" : "Thêm Rạp Mới"}
      </AppButton>
    </>
  );

  return (
    <AppDialog
      open={open}
      onClose={handleClose}
      title={isEdit ? "Chỉnh sửa rạp chiếu" : "Thêm rạp chiếu mới"}
      subtitle={
        isEdit
          ? `Cập nhật thông tin rạp "${cinema?.name || ""}"`
          : "Nhập thông tin chi tiết địa điểm rạp và hình ảnh đại diện"
      }
      actions={actions}
      maxWidth="md"
    >
      <Box component="form" onSubmit={methods.handleSubmit(onSubmit)}>
        <AdminSection>
          <AdminSectionBlock noBorder>
            <Grid container spacing={2.5}>
              <Grid size={{ xs: 12, md: 7 }}>
                <Grid container spacing={2}>
                  <Grid size={{ xs: 12 }}>
                    <AppInput
                      size="small"
                      label="Tên rạp chiếu"
                      placeholder="Ví dụ: Cinezo Quốc Thanh"
                      InputLabelProps={{ shrink: true }}
                      {...methods.register("name", {
                        required: "Vui lòng nhập tên rạp chiếu",
                      })}
                      error={!!methods.formState.errors.name}
                      helperText={methods.formState.errors.name?.message}
                    />
                  </Grid>
                  <Grid size={{ xs: 12 }}>
                    <AppInput
                      size="small"
                      label="Số điện thoại liên hệ"
                      placeholder="Ví dụ: 0901234567"
                      InputLabelProps={{ shrink: true }}
                      {...methods.register("phone")}
                    />
                  </Grid>
                  <Grid size={{ xs: 12 }}>
                    <AppInput
                      size="small"
                      label="Địa chỉ chi tiết"
                      placeholder="Ví dụ: 271 Nguyễn Trãi, Quận 1, TP.HCM"
                      InputLabelProps={{ shrink: true }}
                      {...methods.register("address", {
                        required: "Vui lòng nhập địa chỉ rạp chiếu",
                      })}
                      error={!!methods.formState.errors.address}
                      helperText={methods.formState.errors.address?.message}
                    />
                  </Grid>
                  <Grid size={{ xs: 12 }}>
                    <AppInput
                      size="small"
                      label="Mô tả rạp chiếu"
                      placeholder="Giới thiệu về rạp chiếu, tiện ích, số phòng chiếu..."
                      multiline
                      rows={3}
                      InputLabelProps={{ shrink: true }}
                      {...methods.register("description")}
                    />
                  </Grid>
                </Grid>
              </Grid>

              <Grid size={{ xs: 12, md: 5 }}>
                <AppImageUploader
                  label="Hình ảnh rạp chiếu"
                  uploadText="Tải ảnh rạp lên"
                  hint="PNG, JPG hoặc WEBP"
                  previewUrl={previewUrl}
                  alt="Hình ảnh rạp chiếu"
                  height={232}
                  onFileSelect={handleFileSelect}
                  onRemove={handleRemoveImage}
                />
              </Grid>
            </Grid>
          </AdminSectionBlock>
        </AdminSection>
      </Box>
    </AppDialog>
  );
}

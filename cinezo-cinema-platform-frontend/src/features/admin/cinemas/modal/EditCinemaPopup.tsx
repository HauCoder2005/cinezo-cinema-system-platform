/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useEffect, useState } from "react";
import Box from "@mui/material/Box";
import Grid from "@mui/material/Grid";
import Typography from "@mui/material/Typography";
import CloudUploadIcon from "@mui/icons-material/CloudUploadOutlined";
import { useForm } from "react-hook-form";
import { ICinema, useUpdateCinemaMutation } from "@/types/data/cinema";
import { notify } from "@/lib/notifications";
import AppDialog from "@/components/common/AppDialog";
import AppButton from "@/components/common/AppButton";
import AppInput from "@/components/common/AppInput";
import AppIconButton from "@/components/common/AppIconButton";
import { AdminSection, AdminSectionBlock } from "@/components/common/AdminSection";

interface EditCinemaModalProps {
  open: boolean;
  onClose: () => void;
  cinema: ICinema | null;
  refetchCinemas: () => void;
}

export default function EditCinemaModal({
  open,
  onClose,
  cinema,
  refetchCinemas,
}: EditCinemaModalProps) {
  const [uploadedPreview, setUploadedPreview] = useState<{
    cinemaId: number | null;
    url: string;
  } | null>(null);

  const methods = useForm<any>({
    defaultValues: {
      name: "",
      address: "",
      phone: "",
      description: "",
      imageFile: null,
    },
    mode: "onChange",
  });

  const { mutate: updateCinema, isPending } = useUpdateCinemaMutation();

  useEffect(() => {
    if (cinema && open) {
      methods.reset({
        name: cinema.name || "",
        address: cinema.address || "",
        phone: cinema.phone || "",
        description: cinema.description || "",
      });
    }
  }, [cinema, open, methods]);

  const previewImage =
    uploadedPreview && uploadedPreview.cinemaId === (cinema?.id ?? null)
      ? uploadedPreview.url
      : cinema?.imageUrl
        ? `${process.env.NEXT_PUBLIC_IMAGE_URL}${cinema.imageUrl}`
        : null;

  const onSubmit = async (data: Partial<ICinema> & { imageFile?: FileList | null }) => {
    if (!cinema) return;

    const formData = new FormData();
    formData.append("name", data.name || "");
    formData.append("address", data.address || "");
    formData.append("phone", data.phone || "");
    formData.append("description", data.description || "");

    if (data.imageFile instanceof FileList && data.imageFile.length > 0) {
      formData.append("imageFile", data.imageFile[0]);
    }

    updateCinema(
      { id: cinema.id, payload: formData },
      {
        onSuccess: () => {
          setUploadedPreview(null);
          onClose();
          notify.success("Cập nhật thông tin rạp chiếu thành công");
          refetchCinemas();
        },
        onError: (error: any) => {
          notify.error(error?.message || "Cập nhật thất bại");
        },
      }
    );
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      setUploadedPreview({ cinemaId: cinema?.id ?? null, url });
    }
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
        Lưu thay đổi
      </AppButton>
    </>
  );

  return (
    <AppDialog
      open={open}
      onClose={onClose}
      title="Chỉnh sửa rạp chiếu"
      subtitle={`Cập nhật thông tin rạp "${cinema?.name || ""}"`}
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
                      InputLabelProps={{ shrink: true }}
                      {...methods.register("name")}
                      error={!!methods.formState.errors.name}
                      helperText={methods.formState.errors.name?.message as string}
                    />
                  </Grid>
                  <Grid size={{ xs: 12 }}>
                    <AppInput
                      size="small"
                      label="Số điện thoại liên hệ"
                      InputLabelProps={{ shrink: true }}
                      {...methods.register("phone")}
                    />
                  </Grid>
                  <Grid size={{ xs: 12 }}>
                    <AppInput
                      size="small"
                      label="Địa chỉ chi tiết"
                      InputLabelProps={{ shrink: true }}
                      {...methods.register("address")}
                      error={!!methods.formState.errors.address}
                      helperText={methods.formState.errors.address?.message as string}
                    />
                  </Grid>
                  <Grid size={{ xs: 12 }}>
                    <AppInput
                      size="small"
                      label="Mô tả rạp chiếu"
                      multiline
                      rows={3}
                      InputLabelProps={{ shrink: true }}
                      {...methods.register("description")}
                    />
                  </Grid>
                </Grid>
              </Grid>

              <Grid size={{ xs: 12, md: 5 }}>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ fontWeight: 700, mb: 1, display: "block" }}
                >
                  Hình ảnh rạp chiếu
                </Typography>
                <Box
                  sx={{
                    height: 240,
                    borderRadius: "8px",
                    border: "1px dashed",
                    borderColor: "divider",
                    bgcolor: "background.default",
                    position: "relative",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    overflow: "hidden",
                  }}
                >
                  {previewImage ? (
                    <Box sx={{ width: "100%", height: "100%", position: "relative" }}>
                      <img
                        src={previewImage}
                        alt="Hình ảnh rạp"
                        style={{ width: "100%", height: "100%", objectFit: "cover" }}
                      />
                      <Box sx={{ position: "absolute", top: 8, right: 8 }}>
                        <AppIconButton
                          title="Thay đổi ảnh"
                          color="primary"
                          component="label"
                          sx={{ bgcolor: "background.paper", border: "1px solid", borderColor: "divider" }}
                        >
                          <CloudUploadIcon fontSize="small" />
                          <input
                            type="file"
                            accept="image/*"
                            hidden
                            {...methods.register("imageFile", { onChange: handleFileChange })}
                          />
                        </AppIconButton>
                      </Box>
                    </Box>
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
                        cursor: "pointer",
                      }}
                    >
                      <CloudUploadIcon color="primary" />
                      <Typography variant="caption" sx={{ fontWeight: 700, mt: 0.5 }}>
                        Tải ảnh rạp lên
                      </Typography>
                      <input
                        type="file"
                        accept="image/*"
                        hidden
                        {...methods.register("imageFile", { onChange: handleFileChange })}
                      />
                    </Box>
                  )}
                </Box>
              </Grid>
            </Grid>
          </AdminSectionBlock>
        </AdminSection>
      </Box>
    </AppDialog>
  );
}

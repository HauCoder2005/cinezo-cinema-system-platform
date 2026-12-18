/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import Box from "@mui/material/Box";
import Grid from "@mui/material/Grid";
import Typography from "@mui/material/Typography";
import {
  ArrowLeft,
  FileText,
  Image as ImageIcon,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";

import { useNotification } from "@/hooks/useNotification";
import {
  Banner,
  BannerFormData,
  useUpdateBannerMutation,
} from "@/types/data/home";
import AppPageHeader from "@/components/common/AppPageHeader";
import AppButton from "@/components/common/AppButton";
import AppInput from "@/components/common/AppInput";
import AppSelect from "@/components/common/AppSelect";
import AppIconButton from "@/components/common/AppIconButton";
import { AdminSection, AdminSectionBlock } from "@/components/common/AdminSection";

const POSITION_OPTIONS = [
  { value: "HOME", label: "Trang chủ (HOME)" },
  { value: "MOVIE_DETAIL", label: "Chi tiết phim (MOVIE_DETAIL)" },
  { value: "PROMO", label: "Khuyến mãi (PROMO)" },
];

export default function EditBanner() {
  const { id } = useParams();
  const router = useRouter();
  const n = useNotification();

  const { data: bannerData } = useQuery({
    ...Banner.getBannerDetail(Number(id)),
  });

  const { mutate: updateBanner, isPending: isUpdating } =
    useUpdateBannerMutation();

  const [uploadedPreview, setUploadedPreview] = useState<string | null>(null);
  const [imageCleared, setImageCleared] = useState(false);

  const method = useForm<BannerFormData>({
    defaultValues: {
      title: "",
      imageUrl: "",
      linkUrl: "",
      is_active: false,
      position: "HOME",
      bannerFile: null,
    },
    mode: "onChange",
  });

  useEffect(() => {
    if (bannerData?.data) {
      method.reset({
        title: bannerData.data.title,
        imageUrl: bannerData.data.imageUrl,
        linkUrl: bannerData.data.linkUrl,
        is_active: bannerData.data.isActive,
        position: bannerData.data.position,
      });
    }
  }, [id, method, bannerData]);

  const onSubmit = (data: BannerFormData) => {
    const formData = new FormData();
    Object.entries(data).forEach(([key, value]) => {
      if (key === "bannerFile" && value instanceof FileList && value.length > 0) {
        formData.append("bannerFile", value[0]);
      } else if (value !== undefined && value !== null) {
        if (typeof value === "object") {
          formData.append(key, JSON.stringify(value));
        } else {
          formData.append(key, String(value));
        }
      }
    });
    formData.delete("bannerUrl");

    updateBanner(
      { id: Number(id), payload: formData },
      {
        onSuccess: () => {
          n.success("Cập nhật Banner thành công");
          router.push("/admin/banners");
        },
        onError: (error) => {
          n.error(error.message);
        },
      }
    );
  };

  const urlImage = (process.env.NEXT_PUBLIC_IMAGE_URL || "") + "/media";

  const handleFileChange = (
    e: React.ChangeEvent<HTMLInputElement>,
    fieldName: "bannerFile"
  ) => {
    const file = e.target.files;
    if (file && file[0]) {
      const url = URL.createObjectURL(file[0]);
      setUploadedPreview(url);
      setImageCleared(false);
      method.setValue(fieldName, file);
    }
  };

  const removeImage = (
    e: React.MouseEvent<HTMLButtonElement>,
    fieldName: "bannerFile"
  ) => {
    e.preventDefault();
    e.stopPropagation();
    setUploadedPreview(null);
    setImageCleared(true);
    (method.setValue as any)(fieldName, null);
  };

  const rawBanner =
    uploadedPreview ?? (imageCleared ? null : bannerData?.data?.imageUrl ?? null);

  const getImageSrc = () => {
    if (!rawBanner) return "";
    if (rawBanner.startsWith("blob:") || rawBanner.startsWith("http")) {
      return rawBanner;
    }
    return `${urlImage}/${rawBanner}`;
  };

  useEffect(() => {
    return () => {
      if (uploadedPreview?.startsWith("blob:")) {
        URL.revokeObjectURL(uploadedPreview);
      }
    };
  }, [uploadedPreview]);

  return (
    <Box
      component="form"
      onSubmit={method.handleSubmit(onSubmit)}
      sx={{ pb: 5, width: "100%" }}
    >
      <AppPageHeader
        title={bannerData?.data.title || "Chỉnh sửa banner"}
        subtitle="Cập nhật tiêu đề, đường dẫn liên kết, vị trí hiển thị và hình ảnh banner."
        breadcrumbs={[
          { label: "Quản lý banner", href: "/admin/banners" },
          { label: "Chỉnh sửa chi tiết" },
        ]}
        actions={
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1.25 }}>
            <AppButton
              component={Link}
              href="/admin/banners"
              variantType="outline"
              startIcon={<ArrowLeft size={16} />}
            >
              Quay lại
            </AppButton>
            <AppButton type="submit" variantType="primary" loading={isUpdating}>
              Lưu thay đổi
            </AppButton>
          </Box>
        }
      />

      <Grid container spacing={3} alignItems="start">
        <Grid size={{ xs: 12, xl: 7 }}>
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
                  Thông tin banner
                </Typography>
              </Box>
            </AdminSectionBlock>

            <AdminSectionBlock noBorder>
              <Grid container spacing={2.5}>
                <Grid size={{ xs: 12 }}>
                  <AppInput
                    size="small"
                    label="Tiêu đề banner"
                    placeholder="Nhập tiêu đề banner"
                    InputLabelProps={{ shrink: true }}
                    {...method.register("title")}
                  />
                </Grid>

                <Grid size={{ xs: 12 }}>
                  <AppInput
                    size="small"
                    label="Đường dẫn liên kết (URL)"
                    placeholder="https://..."
                    InputLabelProps={{ shrink: true }}
                    {...method.register("linkUrl")}
                  />
                </Grid>

                <Grid size={{ xs: 12 }}>
                  <Controller
                    name="position"
                    control={method.control}
                    render={({ field }) => (
                      <AppSelect
                        size="small"
                        label="Vị trí hiển thị"
                        options={POSITION_OPTIONS}
                        value={field.value ?? "HOME"}
                        onChange={field.onChange}
                      />
                    )}
                  />
                  <input type="hidden" {...method.register("imageUrl")} />
                </Grid>
              </Grid>
            </AdminSectionBlock>
          </AdminSection>
        </Grid>

        <Grid size={{ xs: 12, xl: 5 }}>
          <AdminSection>
            <AdminSectionBlock sx={{ py: 1.75 }}>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <ImageIcon size={17} color="var(--cz-accent)" />
                <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                  Hình ảnh banner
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
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {rawBanner ? (
                  <>
                    <img
                      alt="Xem trước banner"
                      src={getImageSrc()}
                      style={{ width: "100%", height: "100%", objectFit: "cover" }}
                    />
                    <Box sx={{ position: "absolute", top: 8, right: 8 }}>
                      <AppIconButton
                        type="button"
                        title="Xóa ảnh"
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
                      width: "100%",
                      height: "100%",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 0.75,
                      cursor: "pointer",
                      p: 3,
                      textAlign: "center",
                    }}
                  >
                    <UploadCloud size={28} color="var(--cz-accent)" />
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
                      Tải ảnh banner lên
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Khuyến nghị tỷ lệ ngang 16:9 (JPG, PNG, WEBP)
                    </Typography>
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
        </Grid>
      </Grid>
    </Box>
  );
}

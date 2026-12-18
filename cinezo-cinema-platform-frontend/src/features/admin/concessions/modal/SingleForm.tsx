/* eslint-disable @next/next/no-img-element */
"use client";

import type { ChangeEvent, MouseEvent } from "react";
import React, { useEffect, useState } from "react";
import Box from "@mui/material/Box";
import Grid from "@mui/material/Grid";
import Typography from "@mui/material/Typography";
import { FileText, Package, Trash2, UploadCloud } from "lucide-react";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";

import {
  ICombo,
  IProductData,
  useCreateProductMutation,
  useEditProductMutation,
} from "@/types/data/concession";
import { createVoucherSchema } from "@/types/data/voucher/schema/voucher";
import { notify } from "@/lib/notifications";
import { AdminSection, AdminSectionBlock } from "@/components/common/AdminSection";
import AppInput from "@/components/common/AppInput";
import AppButton from "@/components/common/AppButton";
import AppIconButton from "@/components/common/AppIconButton";

export default function SingleForm({
  onClose,
  refetchCombo,
  type,
  combo,
  formId,
  hideFooter = false,
  onPendingChange,
}: {
  onClose: () => void;
  refetchCombo: () => void;
  type: "create" | "edit";
  combo?: ICombo;
  formId?: string;
  hideFooter?: boolean;
  onPendingChange?: (_pending: boolean) => void;
}) {
  const urlImage = process.env.NEXT_PUBLIC_IMAGE_URL || "";
  const methods = useForm<any>({
    defaultValues: combo,
    mode: "onChange",
    resolver: yupResolver(createVoucherSchema()),
  });

  const { mutate: createCombo, isPending: isCreating } = useCreateProductMutation();
  const { mutate: editProduct, isPending: isEditing } = useEditProductMutation();
  const isPending = isCreating || isEditing;

  useEffect(() => {
    onPendingChange?.(isPending);
  }, [isPending, onPendingChange]);

  const [uploadedPreview, setUploadedPreview] = useState<string | null>(null);
  const [imageCleared, setImageCleared] = useState(false);

  useEffect(() => {
    if (type === "edit" && combo) {
      methods.reset(combo);
    }
  }, [type, combo, methods]);

  const existingPreview =
    type === "edit" && combo?.imageUrl && !imageCleared
      ? combo.imageUrl.startsWith("http")
        ? combo.imageUrl
        : `${urlImage}${combo.imageUrl}`
      : null;
  const bannerPreview = uploadedPreview ?? existingPreview;

  const onSubmit = async (data: IProductData) => {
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

    formData.delete("bannerUrl");

    if (type === "create") {
      createCombo(formData, {
        onSuccess: () => {
          onClose();
          notify.success("Tạo sản phẩm thành công", {
            description: "Sản phẩm mới đã được thêm vào danh sách F&B.",
          });
          methods.reset();
          refetchCombo();
        },
        onError: (error) => {
          notify.error("Tạo sản phẩm thất bại", {
            description:
              error.message || "Đã có lỗi xảy ra. Vui lòng thử lại.",
          });
        },
      });
    } else {
      editProduct(
        { id: Number(combo?.id), payload: formData },
        {
          onSuccess: () => {
            onClose();
            notify.success("Cập nhật sản phẩm thành công", {
              description: "Thông tin sản phẩm đã được cập nhật.",
            });
            methods.reset();
            refetchCombo();
          },
          onError: (error) => {
            notify.error("Cập nhật sản phẩm thất bại", {
              description:
                error.message || "Đã có lỗi xảy ra. Vui lòng thử lại.",
            });
          },
        }
      );
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      setUploadedPreview(url);
      setImageCleared(false);
    }
  };

  const removeImage = (e: MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setUploadedPreview(null);
    setImageCleared(true);
    methods.setValue("bannerFile", null as any);
  };

  return (
    <Box
      component="form"
      id={formId}
      onSubmit={methods.handleSubmit(onSubmit)}
      sx={{ display: "flex", flexDirection: "column", gap: 2.5 }}
    >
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
              <Package size={17} />
            </Box>
            <Box>
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                Thông tin cơ bản
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Nhập tên món, giá bán, số lượng tồn kho và hình ảnh đại diện.
              </Typography>
            </Box>
          </Box>
        </AdminSectionBlock>

        <AdminSectionBlock noBorder>
          <Grid container spacing={2.5} alignItems="stretch">
            <Grid size={{ xs: 12, lg: 8 }}>
              <Grid container spacing={2}>
                <Grid size={{ xs: 12 }}>
                  <AppInput
                    size="small"
                    label="Tên sản phẩm"
                    placeholder="Ví dụ: Bắp rang bơ Caramel (L)"
                    InputLabelProps={{ shrink: true }}
                    required
                    {...methods.register("name")}
                  />
                </Grid>

                <Grid size={{ xs: 12, sm: 6 }}>
                  <AppInput
                    size="small"
                    label="Giá bán"
                    type="number"
                    endAdornment={
                      <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                        VNĐ
                      </Typography>
                    }
                    InputLabelProps={{ shrink: true }}
                    required
                    {...methods.register("price")}
                  />
                </Grid>

                <Grid size={{ xs: 12, sm: 6 }}>
                  <AppInput
                    size="small"
                    label="Số lượng kho"
                    type="number"
                    placeholder="Số lượng nhập kho"
                    InputLabelProps={{ shrink: true }}
                    required
                    {...methods.register("stock")}
                  />
                </Grid>

                <Grid size={{ xs: 12 }}>
                  <Box
                    sx={{
                      p: 1.75,
                      borderRadius: "6px",
                      border: "1px solid",
                      borderColor: "divider",
                      bgcolor: "background.default",
                    }}
                  >
                    <Typography variant="caption" sx={{ fontWeight: 700, color: "primary.main", display: "block" }}>
                      Gợi ý quản lý
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Nên đặt tên ngắn gọn, ghi rõ dung tích/kích cỡ để nhân viên quầy chọn nhanh khi bán vé POS.
                    </Typography>
                  </Box>
                </Grid>
              </Grid>
            </Grid>

            <Grid size={{ xs: 12, lg: 4 }}>
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ fontWeight: 700, mb: 1, display: "block" }}
              >
                Ảnh sản phẩm
              </Typography>

              <Box
                sx={{
                  height: 196,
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
                      alt="Xem trước sản phẩm"
                      style={{ width: "100%", height: "100%", objectFit: "cover" }}
                    />
                    <Box sx={{ position: "absolute", top: 8, right: 8 }}>
                      <AppIconButton
                        title="Xóa ảnh"
                        color="error"
                        onClick={removeImage}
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
                      Tải ảnh sản phẩm
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      JPEG, PNG, WEBP
                    </Typography>
                    <input
                      type="file"
                      accept="image/*"
                      hidden
                      {...methods.register("bannerFile", {
                        onChange: handleFileChange,
                      })}
                    />
                  </Box>
                )}
              </Box>
            </Grid>
          </Grid>
        </AdminSectionBlock>
      </AdminSection>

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
            <Box>
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                Mô tả sản phẩm
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Mô tả ngắn về hương vị, kích cỡ để hiển thị trên màn hình đặt vé và POS.
              </Typography>
            </Box>
          </Box>
        </AdminSectionBlock>

        <AdminSectionBlock noBorder>
          <AppInput
            label="Nội dung mô tả"
            placeholder="Nhập mô tả ngắn về sản phẩm..."
            multiline
            rows={4}
            InputLabelProps={{ shrink: true }}
            required
            {...methods.register("description")}
          />
        </AdminSectionBlock>
      </AdminSection>

      {!hideFooter && (
        <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 1.5, pt: 1 }}>
          <AppButton variantType="ghost" onClick={onClose} disabled={isPending}>
            Hủy
          </AppButton>
          <AppButton type="submit" variantType="primary" loading={isPending}>
            {type === "create" ? "Lưu món mới" : "Lưu thay đổi"}
          </AppButton>
        </Box>
      )}
    </Box>
  );
}

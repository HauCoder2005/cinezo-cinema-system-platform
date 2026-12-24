/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useEffect, useState } from "react";
import Box from "@mui/material/Box";
import Grid from "@mui/material/Grid";
import Typography from "@mui/material/Typography";
import { FileText, Package } from "lucide-react";
import { useForm } from "react-hook-form";

import {
  ICombo,
  IProductData,
  useCreateProductMutation,
  useEditProductMutation,
} from "@/types/data/concession";
import { notify } from "@/lib/notifications";
import { buildMultipartFormData } from "@/utils/form-data";
import { AdminSection, AdminSectionBlock } from "@/components/common/AdminSection";
import AppInput from "@/components/common/AppInput";
import AppButton from "@/components/common/AppButton";
import AppImageUploader from "@/components/common/AppImageUploader";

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
  const methods = useForm<any>({
    defaultValues: combo,
    mode: "onChange",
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
    type === "edit" && combo?.imageUrl && !imageCleared ? combo.imageUrl : null;
  const bannerPreview = uploadedPreview ?? existingPreview;

  useEffect(() => {
    return () => {
      if (uploadedPreview?.startsWith("blob:")) {
        URL.revokeObjectURL(uploadedPreview);
      }
    };
  }, [uploadedPreview]);

  const onSubmit = async (data: IProductData) => {
    const formData = buildMultipartFormData(data as unknown as Record<string, unknown>, {
      fileFields: ["bannerFile", "posterFile"],
      omitFields: ["bannerUrl", "imageUrl", "itemList", "type", "isActive"],
    });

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

  const handleFileSelect = (file: File, fileList: FileList) => {
    setUploadedPreview(URL.createObjectURL(file));
    setImageCleared(false);
    methods.setValue("bannerFile", fileList);
  };

  const removeImage = () => {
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
              <AppImageUploader
                label="Ảnh sản phẩm"
                uploadText="Tải ảnh sản phẩm"
                hint="JPEG, PNG, WEBP"
                previewUrl={bannerPreview}
                alt="Xem trước sản phẩm"
                height={196}
                onFileSelect={handleFileSelect}
                onRemove={removeImage}
              />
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

"use client";

import React, { useEffect } from "react";
import Box from "@mui/material/Box";
import Grid from "@mui/material/Grid";
import { Controller, useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";

import { useNotification } from "@/hooks/useNotification";
import { createVoucherSchema } from "@/types/data/voucher/schema/voucher";
import {
  initialVoucherData,
  IVoucher,
  useCreateVoucherMutation,
  useUpdateVoucherMutation,
  VoucherFormData,
} from "@/types/data/voucher";
import AppDialog from "@/components/common/AppDialog";
import AppButton from "@/components/common/AppButton";
import AppInput from "@/components/common/AppInput";
import AppSelect from "@/components/common/AppSelect";
import { AdminSection, AdminSectionBlock } from "@/components/common/AdminSection";

const DISCOUNT_TYPE_OPTIONS = [
  { value: "PERCENT", label: "Phần trăm (%)" },
  { value: "AMOUNT", label: "Số tiền cố định (VNĐ)" },
];

const voucherResolver = yupResolver(createVoucherSchema());

export interface VoucherFormModalProps {
  mode: "create" | "edit";
  open: boolean;
  onClose: () => void;
  refetchVoucher: () => void;
  voucher?: IVoucher | null;
}

function normalizeDiscountType(raw?: string | null): string {
  if (!raw) return "PERCENT";
  return raw === "PERCENTAGE" ? "PERCENT" : raw;
}

export default function VoucherFormModal({
  mode,
  open,
  onClose,
  refetchVoucher,
  voucher,
}: VoucherFormModalProps) {
  const isEdit = mode === "edit";
  const formId = isEdit ? "edit-voucher-form" : "add-voucher-form";
  const n = useNotification();

  const methods = useForm<any>({
    defaultValues:
      isEdit && voucher
        ? {
            code: voucher.code,
            description: voucher.description,
            discount_type: normalizeDiscountType(voucher.discountType),
            discount_value: voucher.discountValue,
            min_order_amount: voucher.minOrderAmount,
            start_at: voucher.startAt?.slice(0, 10),
            end_at: voucher.endAt?.slice(0, 10),
            usage_limit: voucher.usageLimit,
          }
        : initialVoucherData,
    mode: "onChange",
    resolver: voucherResolver,
  });

  useEffect(() => {
    if (!open) return;
    if (isEdit && voucher) {
      methods.reset({
        code: voucher.code,
        description: voucher.description,
        discount_type: normalizeDiscountType(voucher.discountType),
        discount_value: voucher.discountValue,
        min_order_amount: voucher.minOrderAmount,
        start_at: voucher.startAt?.slice(0, 10),
        end_at: voucher.endAt?.slice(0, 10),
        usage_limit: voucher.usageLimit,
      });
    } else {
      methods.reset(initialVoucherData);
    }
  }, [open, isEdit, voucher, methods]);

  const discountType = methods.watch("discount_type");
  const { mutate: createVoucher, isPending: isCreating } = useCreateVoucherMutation();
  const { mutate: updateVoucher, isPending: isUpdating } = useUpdateVoucherMutation();
  const isPending = isCreating || isUpdating;

  const onSubmit = (data: VoucherFormData) => {
    const formData = new FormData();
    Object.entries(data).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        formData.append(
          key,
          typeof value === "object" ? JSON.stringify(value) : String(value),
        );
      }
    });

    if (isEdit) {
      if (!voucher) return;
      updateVoucher(
        { id: voucher.id, payload: formData },
        {
          onSuccess: () => {
            onClose();
            n.success("Đã cập nhật mã giảm giá.");
            methods.reset();
            refetchVoucher();
          },
          onError: (error) => {
            n.error(error.message);
          },
        },
      );
      return;
    }

    createVoucher(formData, {
      onSuccess: () => {
        onClose();
        n.success("Đã tạo mã giảm giá.");
        methods.reset();
        refetchVoucher();
      },
      onError: (error) => {
        n.error(error.message);
      },
    });
  };

  const actions = (
    <>
      <AppButton variantType="ghost" onClick={onClose} disabled={isPending}>
        Hủy
      </AppButton>
      <AppButton
        type="submit"
        form={formId}
        variantType="primary"
        loading={isPending}
      >
        {isEdit ? "Lưu thay đổi" : "Thêm mã giảm giá"}
      </AppButton>
    </>
  );

  return (
    <AppDialog
      open={open}
      onClose={isPending ? undefined : onClose}
      title={isEdit ? "Chỉnh sửa mã giảm giá" : "Thêm mã giảm giá mới"}
      subtitle={
        isEdit
          ? voucher?.code
            ? `Cập nhật cấu hình cho mã "${voucher.code}"`
            : undefined
          : "Thiết lập mã khuyến mãi, mức giảm và thời gian áp dụng."
      }
      actions={actions}
      maxWidth="md"
    >
      <Box
        component="form"
        method="post"
        id={formId}
        onSubmit={methods.handleSubmit(onSubmit)}
      >
        <AdminSection>
          <AdminSectionBlock noBorder>
            <Grid container spacing={2.5}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <AppInput
                  size="small"
                  label="Mã giảm giá"
                  placeholder="Ví dụ: CINEZO50"
                  InputLabelProps={{ shrink: true }}
                  error={!!methods.formState.errors.code}
                  helperText={methods.formState.errors.code?.message as string}
                  {...methods.register("code")}
                />
              </Grid>

              <Grid size={{ xs: 12, sm: 6 }}>
                <Controller
                  name="discount_type"
                  control={methods.control}
                  render={({ field }) => (
                    <AppSelect
                      size="small"
                      label="Loại giảm giá"
                      options={DISCOUNT_TYPE_OPTIONS}
                      value={field.value ?? "PERCENT"}
                      onChange={field.onChange}
                    />
                  )}
                />
              </Grid>

              <Grid size={{ xs: 12, sm: 4 }}>
                <AppInput
                  size="small"
                  label={
                    discountType === "PERCENT"
                      ? "Giá trị giảm (%)"
                      : "Giá trị giảm (VNĐ)"
                  }
                  type="number"
                  inputProps={{
                    min: 0,
                    max: discountType === "PERCENT" ? 100 : undefined,
                  }}
                  placeholder={discountType === "PERCENT" ? "10" : "20000"}
                  InputLabelProps={{ shrink: true }}
                  error={!!methods.formState.errors.discount_value}
                  helperText={methods.formState.errors.discount_value?.message as string}
                  {...methods.register("discount_value", {
                    valueAsNumber: true,
                    validate: (value) =>
                      discountType !== "PERCENT" ||
                      value <= 100 ||
                      "Mức giảm theo phần trăm không được vượt quá 100%",
                  })}
                />
              </Grid>

              <Grid size={{ xs: 12, sm: 4 }}>
                <AppInput
                  size="small"
                  label="Đơn tối thiểu (VNĐ)"
                  type="number"
                  inputProps={{ min: 1 }}
                  placeholder="100000"
                  InputLabelProps={{ shrink: true }}
                  {...methods.register("min_order_amount")}
                />
              </Grid>

              <Grid size={{ xs: 12, sm: 4 }}>
                <AppInput
                  size="small"
                  label="Giới hạn lượt dùng"
                  type="number"
                  inputProps={{ min: 1 }}
                  placeholder="100"
                  InputLabelProps={{ shrink: true }}
                  {...methods.register("usage_limit")}
                />
              </Grid>

              <Grid size={{ xs: 12, sm: 6 }}>
                <AppInput
                  size="small"
                  label="Ngày bắt đầu"
                  type="date"
                  InputLabelProps={{ shrink: true }}
                  {...methods.register("start_at")}
                />
              </Grid>

              <Grid size={{ xs: 12, sm: 6 }}>
                <AppInput
                  size="small"
                  label="Ngày kết thúc"
                  type="date"
                  InputLabelProps={{ shrink: true }}
                  {...methods.register("end_at")}
                />
              </Grid>
            </Grid>
          </AdminSectionBlock>
        </AdminSection>
      </Box>
    </AppDialog>
  );
}

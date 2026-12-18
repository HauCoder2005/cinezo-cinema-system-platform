"use client";

import React from "react";
import Box from "@mui/material/Box";
import Grid from "@mui/material/Grid";
import { Controller, useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";

import { useNotification } from "@/hooks/useNotification";
import { createVoucherSchema } from "@/types/data/voucher/schema/voucher";
import {
  initialVoucherData,
  useCreateVoucherMutation,
  VoucherFormData,
} from "@/types/data/voucher";
import AppDialog from "@/components/common/AppDialog";
import AppButton from "@/components/common/AppButton";
import AppInput from "@/components/common/AppInput";
import AppSelect from "@/components/common/AppSelect";
import { AdminSection, AdminSectionBlock } from "@/components/common/AdminSection";

const FORM_ID = "add-voucher-form";

const DISCOUNT_TYPE_OPTIONS = [
  { value: "PERCENT", label: "Phần trăm (%)" },
  { value: "AMOUNT", label: "Số tiền cố định (VNĐ)" },
];

export default function AddVoucherModal({
  open,
  onClose,
  refetchVoucher,
}: {
  open: boolean;
  onClose: () => void;
  refetchVoucher: () => void;
}) {
  const n = useNotification();
  const methods = useForm<any>({
    defaultValues: initialVoucherData,
    mode: "onChange",
    resolver: yupResolver(createVoucherSchema()),
  });

  const discountType = methods.watch("discount_type");
  const { mutate: createVoucher, isPending } = useCreateVoucherMutation();

  const onSubmit = async (data: VoucherFormData) => {
    const formData = new FormData();
    Object.entries(data).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        if (typeof value === "object") {
          formData.append(key, JSON.stringify(value));
        } else {
          formData.append(key, String(value));
        }
      }
    });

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
        form={FORM_ID}
        variantType="primary"
        loading={isPending}
      >
        Thêm mã giảm giá
      </AppButton>
    </>
  );

  return (
    <AppDialog
      open={open}
      onClose={isPending ? undefined : onClose}
      title="Thêm mã giảm giá mới"
      subtitle="Thiết lập mã khuyến mãi, mức giảm và thời gian áp dụng."
      actions={actions}
      maxWidth="md"
    >
      <Box
        component="form"
        method="post"
        id={FORM_ID}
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
                  defaultValue={1}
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
                  defaultValue={1}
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

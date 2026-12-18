"use client";

import React, { useEffect } from "react";
import Grid from "@mui/material/Grid";
import { useForm } from "react-hook-form";

import AppDialog from "@/components/common/AppDialog";
import AppButton from "@/components/common/AppButton";
import AppInput from "@/components/common/AppInput";
import { AdminSection, AdminSectionBlock } from "@/components/common/AdminSection";
import type { CreateWorkShiftPayload } from "@/types/data/staff/type";

interface CreateWorkShiftDialogProps {
  open: boolean;
  onClose: () => void;
  mode?: "create" | "edit";
  initialValues?: Partial<CreateWorkShiftPayload> | null;
  onSubmit: (_payload: CreateWorkShiftPayload) => void;
  submitting?: boolean;
}

export default function CreateWorkShiftDialog({
  open,
  onClose,
  mode = "create",
  initialValues = null,
  onSubmit,
  submitting = false,
}: CreateWorkShiftDialogProps) {
  const methods = useForm<CreateWorkShiftPayload>({
    defaultValues: {
      name: "",
      startTime: "",
      endTime: "",
    },
    mode: "onChange",
  });

  useEffect(() => {
    if (!open) return;

    methods.reset({
      name: initialValues?.name ?? "",
      startTime: initialValues?.startTime ?? "",
      endTime: initialValues?.endTime ?? "",
    });
  }, [initialValues, methods, open]);

  useEffect(() => {
    if (!open) {
      methods.reset({
        name: "",
        startTime: "",
        endTime: "",
      });
    }
  }, [methods, open]);

  const submitForm = (values: CreateWorkShiftPayload) => {
    onSubmit(values);
  };

  const actions = (
    <>
      <AppButton variantType="ghost" onClick={onClose} disabled={submitting}>
        Hủy
      </AppButton>
      <AppButton
        variantType="primary"
        onClick={methods.handleSubmit(submitForm)}
        loading={submitting}
      >
        {mode === "edit" ? "Lưu thay đổi" : "Thêm ca"}
      </AppButton>
    </>
  );

  return (
    <AppDialog
      open={open}
      onClose={submitting ? undefined : onClose}
      title={mode === "edit" ? "Chỉnh sửa ca làm mẫu" : "Thêm ca làm mẫu"}
      subtitle={
        mode === "edit"
          ? "Cập nhật tên ca và khung giờ làm việc chuẩn."
          : "Tạo khung giờ ca làm mới để sử dụng trong lịch phân ca."
      }
      actions={actions}
      maxWidth="md"
    >
      <AdminSection>
        <AdminSectionBlock noBorder>
          <Grid container spacing={2.5}>
            {mode === "edit" ? (
              <Grid size={{ xs: 12 }}>
                <div className="rounded-lg border border-[var(--cz-warning)]/40 bg-[var(--cz-warning-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--cz-warning)]">
                  Thay đổi sẽ áp dụng cho các lịch đang sử dụng ca mẫu này.
                </div>
              </Grid>
            ) : null}

            <Grid size={{ xs: 12 }}>
              <AppInput
                size="small"
                label="Tên ca"
                placeholder="Ví dụ: Ca sáng"
                InputLabelProps={{ shrink: true }}
                {...methods.register("name", {
                  required: "Tên ca không được để trống",
                })}
                error={Boolean(methods.formState.errors.name)}
                helperText={methods.formState.errors.name?.message || " "}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <AppInput
                size="small"
                label="Giờ bắt đầu"
                type="time"
                InputLabelProps={{ shrink: true }}
                {...methods.register("startTime", {
                  required: "Giờ bắt đầu không được để trống",
                })}
                error={Boolean(methods.formState.errors.startTime)}
                helperText={methods.formState.errors.startTime?.message || " "}
                inputProps={{ step: 60 }}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <AppInput
                size="small"
                label="Giờ kết thúc"
                type="time"
                InputLabelProps={{ shrink: true }}
                {...methods.register("endTime", {
                  required: "Giờ kết thúc không được để trống",
                  validate: (value) =>
                    value !== methods.getValues("startTime") ||
                    "Giờ bắt đầu và kết thúc không được trùng nhau",
                })}
                error={Boolean(methods.formState.errors.endTime)}
                helperText={methods.formState.errors.endTime?.message || " "}
                inputProps={{ step: 60 }}
              />
            </Grid>
          </Grid>
        </AdminSectionBlock>
      </AdminSection>
    </AppDialog>
  );
}

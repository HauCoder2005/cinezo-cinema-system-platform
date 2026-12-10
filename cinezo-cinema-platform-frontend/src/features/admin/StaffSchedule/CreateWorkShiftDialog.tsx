"use client";

import React, { useEffect } from "react";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
} from "@mui/material";
import { useForm } from "react-hook-form";

import type { CreateWorkShiftPayload } from "@/types/data/staff/type";

import { staffScheduleRoboto } from "./staffScheduleTheme";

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

  return (
    <Dialog
      open={open}
      onClose={submitting ? undefined : onClose}
      fullWidth
      maxWidth="sm"
      PaperProps={{
        className: `${staffScheduleRoboto.className}`,
        sx: {
          borderRadius: "8px",
          bgcolor: "background.paper",
          border: "1px solid",
          borderColor: "divider",
        },
      }}
    >
      <DialogTitle className="border-b border-[var(--cz-border)] text-[20px] font-bold text-[var(--cz-text)]">
        {mode === "edit" ? "Sửa ca mẫu" : "Thêm ca mẫu"}
      </DialogTitle>

      <DialogContent className="space-y-5 bg-[var(--cz-window)] pt-5">
        {mode === "edit" ? (
          <div className="rounded-[6px] border border-[var(--cz-warning)]/40 bg-[var(--cz-warning-soft)] px-3 py-3 text-sm text-[var(--cz-warning)]">
            Áp dụng cho lịch đang dùng ca này.
          </div>
        ) : null}

        <div>
          <div className="mb-2 text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--cz-text-muted)]">
            Tên ca
          </div>
          <TextField
            fullWidth
            size="small"
            placeholder="Ví dụ: Morning"
            {...methods.register("name", {
              required: "Tên ca không được để trống",
            })}
            error={Boolean(methods.formState.errors.name)}
            helperText={methods.formState.errors.name?.message || " "}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <div className="mb-2 text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--cz-text-muted)]">
              Giờ bắt đầu
            </div>
            <TextField
              fullWidth
              size="small"
              type="time"
              {...methods.register("startTime", {
                required: "Giờ bắt đầu không được để trống",
              })}
              error={Boolean(methods.formState.errors.startTime)}
              helperText={methods.formState.errors.startTime?.message || " "}
              inputProps={{ step: 60 }}
            />
          </div>

          <div>
            <div className="mb-2 text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--cz-text-muted)]">
              Giờ kết thúc
            </div>
            <TextField
              fullWidth
              size="small"
              type="time"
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
          </div>
        </div>
      </DialogContent>

      <DialogActions className="border-t border-[var(--cz-border)] px-6 py-4">
        <Button
          onClick={onClose}
          disabled={submitting}
          variant="outlined"
          sx={{
            borderRadius: "6px",
            borderColor: "divider",
            color: "text.primary",
            textTransform: "none",
            fontWeight: 700,
          }}
        >
          Hủy
        </Button>
        <Button
          onClick={methods.handleSubmit(submitForm)}
          disabled={submitting}
          variant="contained"
          color="primary"
          sx={{
            borderRadius: "6px",
            textTransform: "none",
            fontWeight: 700,
          }}
        >
          {submitting ? "Đang lưu" : mode === "edit" ? "Lưu thay đổi" : "Thêm ca"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

/* eslint-disable @next/next/no-img-element */
"use client";
import React, { useEffect, useMemo, useState } from "react";
import {
  Box,
  Grid,
  Autocomplete,
  Typography,
  Stack,
} from "@mui/material";
import { Building2, BadgeCheck, ChevronLeft } from "lucide-react";
import { useForm, Controller } from "react-hook-form";
import { useQuery } from "@tanstack/react-query";

import AppDialog from "@/components/common/AppDialog";
import AppButton from "@/components/common/AppButton";
import AppInput from "@/components/common/AppInput";
import AppSelect from "@/components/common/AppSelect";
import { AdminSection, AdminSectionBlock } from "@/components/common/AdminSection";
import { useNotification } from "@/hooks/useNotification";
import { useAuth } from "@/contexts/AuthContext";
import { useGetCinemaForAdminQuery } from "@/types/data/cinema/cinema";
import { useUpdateStaffMutation } from "../user";
import type { EditStaffFormValues, EditStaffPopupProps } from "./edit-staff-popup.types";
import { resolveMediaUrl } from "@/utils/media";

type PopupStep = "selection" | "form" | "restricted";
type RoleType = EditStaffFormValues["roleType"];

const STAFF_POSITION_OPTIONS = [
  { value: "TICKET_SELLER", label: "Bán vé (TICKET_SELLER)" },
  { value: "TICKET_CHECKER", label: "Soát vé (TICKET_CHECKER)" },
  { value: "CLEANER", label: "Vệ sinh (CLEANER)" },
  { value: "SECURITY", label: "An ninh (SECURITY)" },
  { value: "TECHNICIAN", label: "Kỹ thuật (TECHNICIAN)" },
] as const;

const STAFF_POSITIONS = STAFF_POSITION_OPTIONS.map((p) => p.value);

export default function EditStaffPopup({
  open,
  staff,
  onClose,
  onSuccess,
}: EditStaffPopupProps) {
  const n = useNotification();
  const { user, isAdmin } = useAuth();
  const { mutate, isPending } = useUpdateStaffMutation();

  const { data: cinemaData } = useQuery(useGetCinemaForAdminQuery(1, 100));
  const cinemas = cinemaData?.data || [];

  const {
    register,
    handleSubmit,
    watch,
    control,
    setValue,
    reset,
    formState: { errors },
  } = useForm<EditStaffFormValues>();

  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [step, setStep] = useState<PopupStep>("selection");

  const roleType = watch("roleType");
  const effectiveRoleType: RoleType = roleType === "MANAGER" ? "MANAGER" : "STAFF";

  const currentUserRole = String(
    (user as any)?.role || (user as any)?.position || "",
  ).toUpperCase();
  const isManagerAccount = !isAdmin || currentUserRole === "MANAGER";
  const isTargetManager =
    String((staff as any)?.role || staff?.position || "").toUpperCase() ===
    "MANAGER";
  const targetRoleType: RoleType = isTargetManager ? "MANAGER" : "STAFF";

  const currentCinemaName = useMemo(() => {
    if (!staff?.cinemaId) return "Chọn rạp phụ trách";
    const matchedCinema = cinemas.find(
      (cinema: any) => String(cinema.id) === String(staff.cinemaId),
    );
    return matchedCinema?.name || "Chọn rạp phụ trách";
  }, [cinemas, staff?.cinemaId]);

  useEffect(() => {
    if (!open || !staff) return;

    const resolvedPosition = isTargetManager ? undefined : staff.position || "";

    reset({
      fullName: staff.fullName,
      email: staff.email,
      phone: staff.phone,
      roleType: targetRoleType,
      position: resolvedPosition,
      cinemaId: staff.cinemaId ? String(staff.cinemaId) : "",
      password: "",
    });

    const avatarUrl = staff.avatarUrl
      ? resolveMediaUrl(staff.avatarUrl)
      : null;

    setAvatarPreview(avatarUrl);
    setValue("roleType", targetRoleType);

    if (isAdmin) {
      setStep("selection");
      return;
    }

    if (isManagerAccount && isTargetManager) {
      setStep("restricted");
      return;
    }

    setStep("form");
  }, [
    open,
    staff,
    reset,
    setValue,
    isAdmin,
    isManagerAccount,
    isTargetManager,
    targetRoleType,
  ]);

  const handleChooseRole = (nextRoleType: RoleType) => {
    setValue("roleType", nextRoleType, {
      shouldDirty: true,
      shouldValidate: true,
    });

    if (nextRoleType === "MANAGER") {
      setValue("position", undefined, {
        shouldDirty: true,
        shouldValidate: true,
      });
    } else {
      const nextPosition =
        staff?.position && STAFF_POSITIONS.includes(staff.position as any)
          ? staff.position
          : "";
      setValue("position", nextPosition, {
        shouldDirty: true,
        shouldValidate: true,
      });
    }

    setStep("form");
  };

  const onSubmit = (data: EditStaffFormValues) => {
    const nextRoleType: RoleType =
      data.roleType === "MANAGER" ? "MANAGER" : "STAFF";

    if (nextRoleType === "STAFF" && !data.position) {
      n.error("Vui lòng chọn chức vụ cho nhân viên");
      return;
    }

    if (isAdmin && !data.cinemaId) {
      n.error("Vui lòng chọn rạp phụ trách");
      return;
    }

    if (!isAdmin && isTargetManager) {
      n.error("Quản lý chỉ được phép cập nhật tài khoản nhân viên");
      return;
    }

    const payload = {
      fullName: data.fullName,
      email: data.email,
      phone: data.phone,
      password: data.password || undefined,
      roleId: nextRoleType === "MANAGER" ? 2 : 3,
      position:
        nextRoleType === "MANAGER"
          ? "MANAGER"
          : data.position || staff.position,
      cinemaId: isAdmin ? data.cinemaId : (user as any)?.cinemaId,
    };

    const formData = new FormData();
    formData.append(
      "data",
      new Blob([JSON.stringify(payload)], {
        type: "application/json",
      }),
    );

    if (data.avatar) {
      formData.append("avatar", data.avatar);
    } else if (staff.avatarUrl) {
      formData.append("avatarUrl", staff.avatarUrl);
    }
    mutate(
      { id: Number(staff.id), payload: formData },
      {
        onSuccess: () => {
          n.success("Cập nhật thành công");
          onSuccess();
          onClose();
        },
        onError: (err: any) => {
          n.error(err?.message || "Có lỗi xảy ra");
        },
      },
    );
  };

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setValue("avatar", file);
      setAvatarPreview(URL.createObjectURL(file));
    }
  };

  const renderManagerCard = (disabled = false) => (
    <Box
      onClick={disabled ? undefined : () => handleChooseRole("MANAGER")}
      sx={{
        flex: 1,
        cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.45 : 1,
        borderRadius: "8px",
        border: "1px solid",
        borderColor: "divider",
        bgcolor: "background.default",
        p: 2.25,
        transition: "all 0.16s ease",
        "&:hover": disabled
          ? {}
          : {
              borderColor: "primary.main",
              bgcolor: "action.hover",
            },
      }}
    >
      <Stack direction="row" spacing={1.75} alignItems="flex-start">
        <Box
          sx={{
            width: 44,
            height: 44,
            borderRadius: "6px",
            bgcolor: "var(--cz-accent-soft)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "var(--cz-accent)",
            flexShrink: 0,
          }}
        >
          <Building2 size={22} />
        </Box>

        <Box>
          <Typography sx={{ fontSize: 16, fontWeight: 800, color: "text.primary" }}>
            Quản lý rạp
          </Typography>
          <Typography
            sx={{
              mt: 0.5,
              fontSize: 13,
              color: "text.secondary",
              lineHeight: 1.55,
            }}
          >
            Gán tài khoản này thành quản lý của rạp đã chọn.
          </Typography>

          <Stack
            direction="row"
            spacing={0.75}
            alignItems="center"
            sx={{ mt: 1.5, color: "text.secondary" }}
          >
            <Building2 size={15} />
            <Typography sx={{ fontSize: 12.5, fontWeight: 700 }}>
              {currentCinemaName}
            </Typography>
          </Stack>
        </Box>
      </Stack>
    </Box>
  );

  const renderStaffCard = (disabled = false) => (
    <Box
      onClick={disabled ? undefined : () => handleChooseRole("STAFF")}
      sx={{
        flex: 1,
        cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.45 : 1,
        borderRadius: "8px",
        border: "1px solid",
        borderColor: "divider",
        bgcolor: "background.default",
        p: 2.25,
        transition: "all 0.16s ease",
        "&:hover": disabled
          ? {}
          : {
              borderColor: "primary.main",
              bgcolor: "action.hover",
            },
      }}
    >
      <Stack direction="row" spacing={1.75} alignItems="flex-start">
        <Box
          sx={{
            width: 44,
            height: 44,
            borderRadius: "6px",
            bgcolor: "var(--cz-info-soft)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "var(--cz-info)",
            flexShrink: 0,
          }}
        >
          <BadgeCheck size={22} />
        </Box>

        <Box>
          <Typography sx={{ fontSize: 16, fontWeight: 800, color: "text.primary" }}>
            Nhân viên
          </Typography>
          <Typography
            sx={{
              mt: 0.5,
              fontSize: 13,
              color: "text.secondary",
              lineHeight: 1.55,
            }}
          >
            Gán tài khoản này thành nhân viên và chọn chức vụ phù hợp.
          </Typography>

          <Stack
            direction="row"
            spacing={1.5}
            alignItems="center"
            flexWrap="wrap"
            sx={{ mt: 1.5, color: "text.secondary" }}
          >
            <Stack direction="row" spacing={0.75} alignItems="center">
              <Building2 size={15} />
              <Typography sx={{ fontSize: 12.5, fontWeight: 700 }}>
                Chọn rạp
              </Typography>
            </Stack>
            <Stack direction="row" spacing={0.75} alignItems="center">
              <BadgeCheck size={15} />
              <Typography sx={{ fontSize: 12.5, fontWeight: 700 }}>
                Chọn chức vụ
              </Typography>
            </Stack>
          </Stack>
        </Box>
      </Stack>
    </Box>
  );

  const dialogTitle =
    step === "selection" && isAdmin
      ? "Chọn vai trò nhân sự"
      : step === "restricted"
        ? "Không đủ quyền cập nhật"
        : effectiveRoleType === "MANAGER"
          ? "Cập nhật tài khoản quản lý"
          : "Cập nhật tài khoản nhân viên";

  const dialogSubtitle =
    step === "selection" && isAdmin
      ? "Chọn vai trò muốn áp dụng khi cập nhật tài khoản này."
      : step === "restricted"
        ? "Tài khoản quản lý chỉ được phép cập nhật tài khoản nhân viên."
        : staff?.fullName
          ? `Chỉnh sửa thông tin tài khoản "${staff.fullName}"`
          : "Chỉnh sửa thông tin và lưu lại thay đổi.";

  const dialogActions =
    step === "restricted" ? (
      <AppButton variantType="primary" onClick={onClose}>
        Đóng
      </AppButton>
    ) : step === "selection" && isAdmin ? (
      <AppButton variantType="ghost" onClick={onClose}>
        Hủy
      </AppButton>
    ) : (
      <>
        {isAdmin && (
          <AppButton
            size="small"
            variantType="outline"
            onClick={() => setStep("selection")}
            disabled={isPending}
            startIcon={<ChevronLeft size={14} />}
            sx={{ mr: "auto" }}
          >
            Đổi vai trò
          </AppButton>
        )}
        <AppButton variantType="ghost" onClick={onClose} disabled={isPending}>
          Hủy
        </AppButton>
        <AppButton
          type="submit"
          form="edit-staff-form"
          variantType="primary"
          loading={isPending}
        >
          Lưu thay đổi
        </AppButton>
      </>
    );

  return (
    <AppDialog
      open={open}
      onClose={isPending ? undefined : onClose}
      title={dialogTitle}
      subtitle={dialogSubtitle}
      actions={dialogActions}
      maxWidth={step === "restricted" ? "xs" : "md"}
    >
      {step === "selection" && isAdmin && (
        <Box>
          <Typography
            sx={{
              mb: 1.75,
              fontSize: 12,
              fontWeight: 700,
              textTransform: "uppercase",
              letterSpacing: "0.08em",
              color: "text.secondary",
            }}
          >
            Loại nhân sự
          </Typography>

          <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
            {renderManagerCard(false)}
            {renderStaffCard(false)}
          </Stack>
        </Box>
      )}

      {step === "restricted" && (
        <Typography sx={{ fontSize: 14, lineHeight: 1.6, color: "text.secondary" }}>
          Tài khoản quản lý chỉ được phép cập nhật tài khoản nhân viên. Bạn không thể
          mở biểu mẫu chỉnh sửa cho quản lý khác.
        </Typography>
      )}

      {step === "form" && (
        <Box component="form" id="edit-staff-form" onSubmit={handleSubmit(onSubmit)}>
          <AdminSection>
            <AdminSectionBlock noBorder>
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <AppInput
                    size="small"
                    label="Họ và tên"
                    InputLabelProps={{ shrink: true }}
                    error={!!errors.fullName}
                    helperText={errors.fullName?.message}
                    {...register("fullName", { required: "Họ tên là bắt buộc" })}
                  />
                </Grid>

                <Grid size={{ xs: 12, sm: 6 }}>
                  <AppInput
                    size="small"
                    label="Email"
                    InputLabelProps={{ shrink: true }}
                    InputProps={{ readOnly: true }}
                    {...register("email")}
                  />
                </Grid>

                <Grid size={{ xs: 12, sm: 6 }}>
                  <AppInput
                    size="small"
                    label="Số điện thoại"
                    InputLabelProps={{ shrink: true }}
                    error={!!errors.phone}
                    helperText={errors.phone?.message}
                    {...register("phone", { required: "Số điện thoại là bắt buộc" })}
                  />
                </Grid>

                <Grid size={{ xs: 12, sm: 6 }}>
                  <AppInput
                    size="small"
                    label="Mật khẩu mới (không bắt buộc)"
                    type="password"
                    InputLabelProps={{ shrink: true }}
                    {...register("password")}
                  />
                </Grid>

                {isAdmin && (
                  <Grid size={{ xs: 12, sm: effectiveRoleType === "STAFF" ? 6 : 12 }}>
                    <Controller
                      name="cinemaId"
                      control={control}
                      render={({ field }) => (
                        <Autocomplete
                          options={cinemas}
                          getOptionLabel={(option: any) => option?.name || ""}
                          value={
                            cinemas.find(
                              (cinema: any) =>
                                String(cinema.id) === String(field.value || ""),
                            ) || null
                          }
                          onChange={(_, value: any) =>
                            field.onChange(value?.id ? String(value.id) : "")
                          }
                          renderInput={(params) => (
                            <AppInput
                              {...params}
                              size="small"
                              label="Rạp phụ trách"
                              InputLabelProps={{ ...params.InputLabelProps, shrink: true }}
                            />
                          )}
                        />
                      )}
                    />
                  </Grid>
                )}

                {effectiveRoleType === "STAFF" && (
                  <Grid size={{ xs: 12, sm: isAdmin ? 6 : 12 }}>
                    <Controller
                      name="position"
                      control={control}
                      render={({ field }) => (
                        <AppSelect
                          size="small"
                          label="Chức vụ"
                          placeholder="-- Chọn chức vụ --"
                          options={[...STAFF_POSITION_OPTIONS]}
                          value={field.value ?? ""}
                          onChange={field.onChange}
                        />
                      )}
                    />
                  </Grid>
                )}

                <Grid size={{ xs: 12 }}>
                  <Box
                    sx={{
                      p: 2,
                      borderRadius: "8px",
                      bgcolor: "background.default",
                      border: "1px dashed",
                      borderColor: "divider",
                    }}
                  >
                    <Stack
                      direction={{ xs: "column", sm: "row" }}
                      spacing={2}
                      alignItems={{ xs: "flex-start", sm: "center" }}
                      justifyContent="space-between"
                    >
                      <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
                        {avatarPreview && (
                          <img
                            src={avatarPreview}
                            alt="Xem trước ảnh đại diện"
                            style={{
                              width: 56,
                              height: 56,
                              objectFit: "cover",
                              borderRadius: 8,
                              border: "1px solid var(--cz-border)",
                            }}
                          />
                        )}
                        <Box>
                          <Typography
                            sx={{ fontSize: 14, fontWeight: 700, color: "text.primary" }}
                          >
                            Ảnh đại diện
                          </Typography>
                          <Typography sx={{ mt: 0.25, fontSize: 12.5, color: "text.secondary" }}>
                            Có thể giữ nguyên ảnh cũ hoặc tải ảnh mới để thay thế.
                          </Typography>
                        </Box>
                      </Box>

                      <AppButton
                        variantType="outline"
                        component="label"
                        size="small"
                      >
                        Chọn ảnh mới
                        <input
                          type="file"
                          hidden
                          accept="image/*"
                          onChange={handleAvatarChange}
                        />
                      </AppButton>
                    </Stack>
                  </Box>
                </Grid>
              </Grid>
            </AdminSectionBlock>
          </AdminSection>
        </Box>
      )}
    </AppDialog>
  );
}

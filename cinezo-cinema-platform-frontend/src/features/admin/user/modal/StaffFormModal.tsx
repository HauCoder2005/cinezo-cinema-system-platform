"use client";

import React, { useEffect, useMemo, useState } from "react";
import Box from "@mui/material/Box";
import Grid from "@mui/material/Grid";
import Autocomplete from "@mui/material/Autocomplete";
import Typography from "@mui/material/Typography";
import Stack from "@mui/material/Stack";
import { BadgeCheck, Briefcase, Building2, ChevronLeft, ShieldCheck } from "lucide-react";
import { useForm, Controller } from "react-hook-form";
import { useQuery } from "@tanstack/react-query";

import AppDialog from "@/components/common/AppDialog";
import AppButton from "@/components/common/AppButton";
import AppInput from "@/components/common/AppInput";
import AppSelect from "@/components/common/AppSelect";
import AppImageUploader from "@/components/common/AppImageUploader";
import { AdminSection, AdminSectionBlock } from "@/components/common/AdminSection";
import { useNotification } from "@/hooks/useNotification";
import { useAuth } from "@/contexts/AuthContext";
import { useGetCinemaForAdminQuery } from "@/types/data/cinema/cinema";
import { useCreateStaffMutation, useUpdateStaffMutation } from "../user";
import type { IStaff } from "../type";

type PopupStep = "selection" | "form" | "restricted";
type RoleType = "MANAGER" | "STAFF";

interface StaffFormValues {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  roleType?: RoleType;
  position?: string;
  cinemaId: string;
  avatar?: File;
}

const STAFF_POSITION_OPTIONS = [
  { value: "TICKET_SELLER", label: "Bán vé (TICKET_SELLER)" },
  { value: "TICKET_CHECKER", label: "Soát vé (TICKET_CHECKER)" },
  { value: "CLEANER", label: "Vệ sinh (CLEANER)" },
  { value: "SECURITY", label: "An ninh (SECURITY)" },
  { value: "TECHNICIAN", label: "Kỹ thuật (TECHNICIAN)" },
];

const STAFF_POSITION_VALUES = STAFF_POSITION_OPTIONS.map((p) => p.value);

function StaffRoleSelector({
  mode,
  currentCinemaName,
  onSelect,
}: {
  mode: "create" | "edit";
  currentCinemaName: string;
  onSelect: (role: RoleType) => void;
}) {
  const cards: Array<{
    role: RoleType;
    title: string;
    description: string;
    icon: React.ReactNode;
    iconBg: string;
    iconColor: string;
    tags: Array<{ icon: React.ReactNode; label: string }>;
  }> = [
    {
      role: "MANAGER",
      title: mode === "create" ? "Thêm quản lý" : "Quản lý rạp",
      description:
        mode === "create"
          ? "Tạo tài khoản quản lý cho một rạp cụ thể. Chỉ cần chọn rạp phụ trách."
          : "Gán tài khoản này thành quản lý của rạp đã chọn.",
      icon: mode === "create" ? <ShieldCheck size={22} /> : <Building2 size={22} />,
      iconBg: "var(--cz-accent-soft)",
      iconColor: "var(--cz-accent)",
      tags: [{ icon: <Building2 size={15} />, label: currentCinemaName }],
    },
    {
      role: "STAFF",
      title: mode === "create" ? "Thêm nhân viên" : "Nhân viên",
      description:
        mode === "create"
          ? "Tạo tài khoản nhân viên vận hành, gắn rạp làm việc và vị trí chức vụ."
          : "Gán tài khoản này thành nhân viên và chọn chức vụ phù hợp.",
      icon: <BadgeCheck size={22} />,
      iconBg: "var(--cz-info-soft)",
      iconColor: "var(--cz-info)",
      tags: [
        { icon: <Building2 size={15} />, label: "Chọn rạp" },
        { icon: <Briefcase size={15} />, label: "Chọn chức vụ" },
      ],
    },
  ];

  return (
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
        {cards.map((card) => (
          <Box
            key={card.role}
            role="button"
            tabIndex={0}
            onClick={() => onSelect(card.role)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelect(card.role);
              }
            }}
            sx={{
              flex: 1,
              cursor: "pointer",
              borderRadius: "8px",
              border: "1px solid",
              borderColor: "divider",
              bgcolor: "background.default",
              p: 2.25,
              transition: "border-color 0.16s ease, background-color 0.16s ease",
              "&:hover": {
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
                  bgcolor: card.iconBg,
                  color: card.iconColor,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                {card.icon}
              </Box>
              <Box>
                <Typography sx={{ fontSize: 16, fontWeight: 800, color: "text.primary" }}>
                  {card.title}
                </Typography>
                <Typography
                  sx={{
                    mt: 0.5,
                    fontSize: 13,
                    color: "text.secondary",
                    lineHeight: 1.55,
                  }}
                >
                  {card.description}
                </Typography>
                <Stack
                  direction="row"
                  spacing={1.5}
                  alignItems="center"
                  flexWrap="wrap"
                  sx={{ mt: 1.5, color: "text.secondary" }}
                >
                  {card.tags.map((tag, idx) => (
                    <Stack key={idx} direction="row" spacing={0.75} alignItems="center">
                      {tag.icon}
                      <Typography sx={{ fontSize: 12.5, fontWeight: 700 }}>
                        {tag.label}
                      </Typography>
                    </Stack>
                  ))}
                </Stack>
              </Box>
            </Stack>
          </Box>
        ))}
      </Stack>
    </Box>
  );
}

export interface StaffFormModalProps {
  mode: "create" | "edit";
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  staff?: IStaff | null;
}

export default function StaffFormModal({
  mode,
  open,
  onClose,
  onSuccess,
  staff,
}: StaffFormModalProps) {
  const isEdit = mode === "edit";
  const formId = isEdit ? "edit-staff-form" : "add-staff-form";
  const n = useNotification();
  const { user, isAdmin } = useAuth();

  const { mutate: createStaff, isPending: isCreating } = useCreateStaffMutation();
  const { mutate: updateStaff, isPending: isUpdating } = useUpdateStaffMutation();
  const isPending = isCreating || isUpdating;

  const { data: cinemaData } = useQuery(useGetCinemaForAdminQuery(1, 1000));
  const cinemas = useMemo(() => cinemaData?.data || [], [cinemaData?.data]);

  const canManageRoles = useMemo(() => {
    const currentRole = String((user as any)?.role || "").toUpperCase();
    return Boolean(isAdmin) || currentRole === "ADMIN";
  }, [isAdmin, user]);

  const isTargetManager =
    String((staff as any)?.role || staff?.position || "").toUpperCase() === "MANAGER";
  const targetRoleType: RoleType = isTargetManager ? "MANAGER" : "STAFF";

  const currentCinemaName = useMemo(() => {
    if (!staff?.cinemaId) return "Chọn rạp phụ trách";
    const matched = cinemas.find((c: any) => String(c.id) === String(staff.cinemaId));
    return matched?.name || "Chọn rạp phụ trách";
  }, [cinemas, staff?.cinemaId]);

  const {
    register,
    handleSubmit,
    watch,
    control,
    setValue,
    reset,
    formState: { errors },
  } = useForm<StaffFormValues>({
    defaultValues: {
      fullName: "",
      email: "",
      phone: "",
      password: "",
      roleType: canManageRoles ? undefined : "STAFF",
      position: "",
      cinemaId: "",
    },
  });

  const [blobPreview, setBlobPreview] = useState<string | null>(null);
  const [avatarCleared, setAvatarCleared] = useState(false);
  const [step, setStep] = useState<PopupStep>(canManageRoles ? "selection" : "form");

  const roleType = watch("roleType");
  const effectiveRoleType: RoleType = roleType === "MANAGER" ? "MANAGER" : "STAFF";

  useEffect(() => {
    if (!open) return;

    setBlobPreview(null);
    setAvatarCleared(false);

    if (isEdit && staff) {
      reset({
        fullName: staff.fullName || "",
        email: staff.email || "",
        phone: staff.phone || "",
        password: "",
        roleType: targetRoleType,
        position: isTargetManager ? "" : staff.position || "",
        cinemaId: staff.cinemaId ? String(staff.cinemaId) : "",
        avatar: undefined,
      });
      if (canManageRoles) {
        setStep("selection");
      } else if (isTargetManager) {
        setStep("restricted");
      } else {
        setStep("form");
      }
      return;
    }

    reset({
      fullName: "",
      email: "",
      phone: "",
      password: "",
      roleType: canManageRoles ? undefined : "STAFF",
      position: "",
      cinemaId: "",
      avatar: undefined,
    });
    setStep(canManageRoles ? "selection" : "form");
  }, [open, isEdit, staff, canManageRoles, isTargetManager, targetRoleType, reset]);

  useEffect(() => {
    return () => {
      if (blobPreview?.startsWith("blob:")) {
        URL.revokeObjectURL(blobPreview);
      }
    };
  }, [blobPreview]);

  const handleChooseRole = (nextRole: RoleType) => {
    setValue("roleType", nextRole, { shouldDirty: true, shouldValidate: true });
    if (nextRole === "MANAGER") {
      setValue("position", "");
    } else if (isEdit && staff?.position && STAFF_POSITION_VALUES.includes(staff.position)) {
      setValue("position", staff.position);
    }
    setStep("form");
  };

  const handleAvatarSelect = (file: File) => {
    setValue("avatar", file);
    setBlobPreview(URL.createObjectURL(file));
    setAvatarCleared(false);
  };

  const handleAvatarRemove = () => {
    setValue("avatar", undefined);
    setBlobPreview(null);
    setAvatarCleared(true);
  };

  const onSubmit = (data: StaffFormValues) => {
    const nextRoleType: RoleType =
      data.roleType === "MANAGER" ? "MANAGER" : "STAFF";

    if (canManageRoles && !data.roleType) {
      n.error("Vui lòng chọn loại nhân sự");
      return;
    }
    if (nextRoleType === "STAFF" && !data.position) {
      n.error("Vui lòng chọn chức vụ cho nhân viên");
      return;
    }
    if (canManageRoles && !data.cinemaId) {
      n.error("Vui lòng chọn rạp phụ trách");
      return;
    }
    if (isEdit && !canManageRoles && isTargetManager) {
      n.error("Quản lý chỉ được phép cập nhật tài khoản nhân viên");
      return;
    }

    const formData = new FormData();
    if (isEdit) {
      if (!staff) return;
      const payload = {
        fullName: data.fullName.trim(),
        phone: data.phone.trim(),
        password: data.password || undefined,
        roleId: nextRoleType === "MANAGER" ? 2 : 3,
        position:
          nextRoleType === "MANAGER"
            ? "MANAGER"
            : data.position || staff.position,
        cinemaId: canManageRoles ? data.cinemaId : (user as any)?.cinemaId,
      };
      formData.append(
        "data",
        new Blob([JSON.stringify(payload)], { type: "application/json" }),
      );
      if (data.avatar) {
        formData.append("avatar", data.avatar);
      }
      updateStaff(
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
      return;
    }

    const payload = {
      fullName: data.fullName.trim(),
      email: data.email.trim(),
      phone: data.phone.trim(),
      password: data.password,
      roleId: nextRoleType === "MANAGER" ? 2 : 3,
      position: nextRoleType === "MANAGER" ? "MANAGER" : data.position,
      cinemaId: canManageRoles ? data.cinemaId : (user as any)?.cinemaId,
    };
    formData.append(
      "data",
      new Blob([JSON.stringify(payload)], { type: "application/json" }),
    );
    if (data.avatar) {
      formData.append("avatar", data.avatar);
    }

    createStaff(formData, {
      onSuccess: () => {
        n.success(
          nextRoleType === "MANAGER"
            ? "Tạo quản lý thành công"
            : "Tạo nhân viên thành công",
        );
        onSuccess();
        onClose();
      },
      onError: (err: any) => {
        n.error(err?.message || "Có lỗi xảy ra");
      },
    });
  };

  const avatarPreview =
    blobPreview ?? (!avatarCleared && isEdit ? staff?.avatarUrl ?? null : null);

  const dialogTitle =
    step === "selection" && canManageRoles
      ? isEdit
        ? "Chọn vai trò nhân sự"
        : "Chọn loại nhân sự"
      : step === "restricted"
        ? "Không đủ quyền cập nhật"
        : isEdit
          ? effectiveRoleType === "MANAGER"
            ? "Cập nhật tài khoản quản lý"
            : "Cập nhật tài khoản nhân viên"
          : effectiveRoleType === "MANAGER"
            ? "Thêm quản lý"
            : "Thêm nhân viên";

  const dialogSubtitle =
    step === "selection" && canManageRoles
      ? isEdit
        ? "Chọn vai trò muốn áp dụng khi cập nhật tài khoản này."
        : "Chọn thêm quản lý hoặc nhân viên, sau đó mở đúng biểu mẫu tương ứng."
      : step === "restricted"
        ? "Tài khoản quản lý chỉ được phép cập nhật tài khoản nhân viên."
        : isEdit && staff?.fullName
          ? `Chỉnh sửa thông tin tài khoản "${staff.fullName}"`
          : "Nhập đầy đủ thông tin rồi bấm lưu để hoàn tất.";

  const dialogActions =
    step === "restricted" ? (
      <AppButton variantType="primary" onClick={onClose}>
        Đóng
      </AppButton>
    ) : step === "selection" && canManageRoles ? (
      <AppButton variantType="ghost" onClick={onClose}>
        Hủy
      </AppButton>
    ) : (
      <>
        {canManageRoles && (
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
          form={formId}
          variantType="primary"
          loading={isPending}
        >
          {isEdit
            ? "Lưu thay đổi"
            : effectiveRoleType === "MANAGER"
              ? "Tạo quản lý"
              : "Tạo nhân viên"}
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
      {step === "selection" && canManageRoles && (
        <StaffRoleSelector
          mode={mode}
          currentCinemaName={currentCinemaName}
          onSelect={handleChooseRole}
        />
      )}

      {step === "restricted" && (
        <Typography sx={{ fontSize: 14, lineHeight: 1.6, color: "text.secondary" }}>
          Tài khoản quản lý chỉ được phép cập nhật tài khoản nhân viên. Bạn không thể
          mở biểu mẫu chỉnh sửa cho quản lý khác.
        </Typography>
      )}

      {step === "form" && (
        <Box component="form" id={formId} onSubmit={handleSubmit(onSubmit)}>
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
                    type="email"
                    InputLabelProps={{ shrink: true }}
                    InputProps={isEdit ? { readOnly: true } : undefined}
                    disabled={isEdit}
                    error={!!errors.email}
                    helperText={errors.email?.message}
                    {...register(
                      "email",
                      isEdit ? {} : { required: "Email là bắt buộc" },
                    )}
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
                    label={isEdit ? "Mật khẩu mới (không bắt buộc)" : "Mật khẩu"}
                    type="password"
                    InputLabelProps={{ shrink: true }}
                    error={!!errors.password}
                    helperText={errors.password?.message}
                    {...register(
                      "password",
                      isEdit ? {} : { required: "Mật khẩu là bắt buộc" },
                    )}
                  />
                </Grid>

                {canManageRoles && (
                  <Grid size={{ xs: 12, sm: effectiveRoleType === "STAFF" ? 6 : 12 }}>
                    <Controller
                      name="cinemaId"
                      control={control}
                      render={({ field }) => (
                        <Autocomplete
                          options={cinemas}
                          getOptionLabel={(option: any) => option?.name || ""}
                          isOptionEqualToValue={(option: any, value: any) =>
                            String(option.id) === String(value.id)
                          }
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
                              InputLabelProps={{
                                ...params.InputLabelProps,
                                shrink: true,
                              }}
                            />
                          )}
                        />
                      )}
                    />
                  </Grid>
                )}

                {effectiveRoleType === "STAFF" && (
                  <Grid size={{ xs: 12, sm: canManageRoles ? 6 : 12 }}>
                    <Controller
                      name="position"
                      control={control}
                      render={({ field }) => (
                        <AppSelect
                          size="small"
                          label="Chức vụ"
                          placeholder="-- Chọn chức vụ --"
                          options={STAFF_POSITION_OPTIONS}
                          value={field.value ?? ""}
                          onChange={field.onChange}
                        />
                      )}
                    />
                  </Grid>
                )}

                <Grid size={{ xs: 12 }}>
                  <AppImageUploader
                    variant="compact"
                    label="Ảnh đại diện"
                    uploadText="Chọn avatar"
                    replaceButtonText="Chọn ảnh mới"
                    hint={
                      isEdit
                        ? "Có thể giữ nguyên ảnh cũ hoặc tải ảnh mới để thay thế."
                        : "PNG, JPG hoặc WEBP"
                    }
                    previewUrl={avatarPreview}
                    alt="Xem trước ảnh đại diện"
                    onFileSelect={handleAvatarSelect}
                    onRemove={handleAvatarRemove}
                  />
                </Grid>
              </Grid>
            </AdminSectionBlock>
          </AdminSection>
        </Box>
      )}
    </AppDialog>
  );
}

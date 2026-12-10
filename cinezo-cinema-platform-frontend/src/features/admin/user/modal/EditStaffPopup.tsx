"use client";
import React, { useEffect, useMemo, useState } from "react";
import {
  Modal,
  Fade,
  Box,
  TextField,
  Autocomplete,
  Button,
  Typography,
  Stack,
  Divider,
  MenuItem,
} from "@mui/material";
import { Building2, BadgeCheck, ChevronLeft, Pencil } from "lucide-react";
import { useForm, Controller } from "react-hook-form";
import { useQuery } from "@tanstack/react-query";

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
  const { mutate } = useUpdateStaffMutation();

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
    console.log("FINAL PAYLOAD:", payload);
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
            Manager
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
            Staff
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

  const renderSelectRoleView = () => (
    <Box
      sx={{
        width: "min(92vw, 680px)",
        bgcolor: "background.paper",
        color: "text.primary",
        borderRadius: "8px",
        boxShadow: "var(--cz-shadow-popover)",
        overflow: "hidden",
        border: "1px solid",
        borderColor: "divider",
      }}
    >
      <Box sx={{ px: { xs: 2.5, md: 3 }, py: 2.25, bgcolor: "background.default" }}>
        <Typography
          sx={{
            fontSize: 22,
            fontWeight: 800,
            color: "text.primary",
            lineHeight: 1.2,
          }}
        >
          Chọn loại nhân sự
        </Typography>
        <Typography
          sx={{
            mt: 0.5,
            fontSize: 13.5,
            color: "text.secondary",
          }}
        >
          Chọn role muốn áp dụng khi cập nhật tài khoản này.
        </Typography>
      </Box>

      <Divider />

      <Box sx={{ px: { xs: 2.5, md: 3 }, py: 3 }}>
        <Typography
          sx={{
            mb: 1.75,
            fontSize: 12.5,
            fontWeight: 800,
            textTransform: "uppercase",
            letterSpacing: "0.08em",
            color: "text.secondary",
          }}
        >
          Loại nhân sự
        </Typography>

        <Stack direction={{ xs: "column", md: "row" }} spacing={2}>
          {renderManagerCard(false)}
          {renderStaffCard(false)}
        </Stack>
      </Box>
    </Box>
  );

  const renderRestrictedView = () => (
    <Box
      sx={{
        width: "min(92vw, 480px)",
        bgcolor: "background.paper",
        color: "text.primary",
        borderRadius: "8px",
        boxShadow: "var(--cz-shadow-popover)",
        overflow: "hidden",
        border: "1px solid",
        borderColor: "divider",
        p: 3,
      }}
    >
      <Typography sx={{ fontSize: 20, fontWeight: 800, color: "text.primary" }}>
        Không đủ quyền cập nhật
      </Typography>
      <Typography
        sx={{ mt: 1, fontSize: 14, lineHeight: 1.6, color: "text.secondary" }}
      >
        Tài khoản quản lý chỉ được phép cập nhật tài khoản nhân viên. Bạn không
        thể mở biểu mẫu chỉnh sửa cho quản lý khác.
      </Typography>

      <Stack direction="row" justifyContent="flex-end" sx={{ mt: 2.5 }}>
        <Button
          variant="contained"
          color="primary"
          onClick={onClose}
          sx={{
            borderRadius: "6px",
            px: 2.5,
            py: 0.9,
            fontWeight: 700,
            textTransform: "none",
          }}
        >
          Đóng
        </Button>
      </Stack>
    </Box>
  );

  const renderFormView = () => (
    <Box
      sx={{
        width: "min(92vw, 680px)",
        maxHeight: "92vh",
        overflowY: "auto",
        bgcolor: "background.paper",
        color: "text.primary",
        borderRadius: "8px",
        boxShadow: "var(--cz-shadow-popover)",
        overflowX: "hidden",
        border: "1px solid",
        borderColor: "divider",
      }}
    >
      <Box
        sx={{
          px: { xs: 2.5, md: 3 },
          py: 2.25,
          bgcolor: "background.default",
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
          gap: 2,
        }}
      >
        <Box>
          <Stack direction="row" spacing={1.25} alignItems="center">
            {isAdmin && (
              <Button
                size="small"
                variant="outlined"
                onClick={() => setStep("selection")}
                startIcon={<ChevronLeft size={14} />}
                sx={{
                  borderRadius: "6px",
                  textTransform: "none",
                  fontWeight: 700,
                }}
              >
                Đổi role
              </Button>
            )}
          </Stack>

          <Typography
            sx={{
              mt: isAdmin ? 1.5 : 0,
              fontSize: 22,
              fontWeight: 800,
              color: "text.primary",
              lineHeight: 1.2,
            }}
          >
            {effectiveRoleType === "MANAGER"
              ? "Cập nhật tài khoản quản lý"
              : "Cập nhật tài khoản nhân viên"}
          </Typography>
          <Typography
            sx={{
              mt: 0.5,
              fontSize: 13.5,
              color: "text.secondary",
            }}
          >
            Chỉnh sửa thông tin và lưu lại với role đang chọn.
          </Typography>
        </Box>

        <Box
          sx={{
            minWidth: 40,
            height: 40,
            borderRadius: "6px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            bgcolor:
              effectiveRoleType === "MANAGER"
                ? "var(--cz-accent-soft)"
                : "var(--cz-info-soft)",
            color:
              effectiveRoleType === "MANAGER"
                ? "var(--cz-accent)"
                : "var(--cz-info)",
          }}
        >
          <Pencil size={18} />
        </Box>
      </Box>

      <Divider />

      <Box sx={{ px: { xs: 3, md: 4 }, py: 3.5 }}>
        <form onSubmit={handleSubmit(onSubmit)}>
          <Stack spacing={2.25}>
            <TextField
              {...register("fullName", { required: "Họ tên là bắt buộc" })}
              label="Họ và tên"
              error={!!errors.fullName}
              helperText={errors.fullName?.message}
              fullWidth
            />

            <TextField
              {...register("email")}
              label="Email"
              fullWidth
              InputProps={{
                readOnly: true,
              }}
            />

            <TextField
              {...register("phone", { required: "Số điện thoại là bắt buộc" })}
              label="Số điện thoại"
              error={!!errors.phone}
              helperText={errors.phone?.message}
              fullWidth
            />

            <TextField
              {...register("password")}
              label="Mật khẩu mới (không bắt buộc)"
              type="password"
              fullWidth
            />

            {isAdmin && (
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
                      <TextField {...params} label="Rạp phụ trách" fullWidth />
                    )}
                  />
                )}
              />
            )}

            {effectiveRoleType === "STAFF" && (
              <Controller
                name="position"
                control={control}
                render={({ field }) => (
                  <TextField select label="Chức vụ" {...field} fullWidth>
                    <MenuItem value="">-- Chọn chức vụ --</MenuItem>
                    {STAFF_POSITION_OPTIONS.map((position) => (
                      <MenuItem key={position.value} value={position.value}>
                        {position.label}
                      </MenuItem>
                    ))}
                  </TextField>
                )}
              />
            )}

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

                <Button
                  variant="outlined"
                  component="label"
                  sx={{
                    borderRadius: "6px",
                    px: 2,
                    py: 0.85,
                    fontWeight: 700,
                    textTransform: "none",
                  }}
                >
                  Chọn ảnh mới
                  <input
                    type="file"
                    hidden
                    accept="image/*"
                    onChange={handleAvatarChange}
                  />
                </Button>
              </Stack>

              {avatarPreview && (
                <Box mt={2}>
                  <img
                    src={avatarPreview}
                    alt="preview"
                    style={{
                      width: 84,
                      height: 84,
                      objectFit: "cover",
                      borderRadius: 8,
                      border: "1px solid var(--cz-border)",
                    }}
                  />
                </Box>
              )}
            </Box>

            <Stack
              direction={{ xs: "column-reverse", sm: "row" }}
              spacing={1.5}
              justifyContent="flex-end"
            >
              <Button
                type="button"
                variant="outlined"
                onClick={onClose}
                sx={{
                  borderRadius: "6px",
                  px: 2.5,
                  py: 0.9,
                  fontWeight: 700,
                  textTransform: "none",
                }}
              >
                Hủy
              </Button>

              <Button
                type="submit"
                variant="contained"
                color="primary"
                sx={{
                  borderRadius: "6px",
                  px: 2.75,
                  py: 0.9,
                  fontWeight: 700,
                  textTransform: "none",
                  boxShadow: "none",
                }}
              >
                Cập nhật
              </Button>
            </Stack>
          </Stack>
        </form>
      </Box>
    </Box>
  );

  return (
    <Modal open={open} onClose={onClose} closeAfterTransition>
      <Fade in={open}>
        <Box
          sx={{
            position: "fixed",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            p: 2,
            bgcolor: "rgba(15, 23, 42, 0.35)",
            backdropFilter: "blur(8px)",
          }}
        >
          {step === "selection" && isAdmin && renderSelectRoleView()}
          {step === "restricted" && renderRestrictedView()}
          {step === "form" && renderFormView()}
        </Box>
      </Fade>
    </Modal>
  );
}

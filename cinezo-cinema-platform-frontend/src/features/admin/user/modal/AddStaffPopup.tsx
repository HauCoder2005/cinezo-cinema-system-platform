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
  MenuItem,
  InputAdornment,
} from "@mui/material";
import { useForm, Controller } from "react-hook-form";
import { ShieldCheck, BadgeCheck, Building2, Briefcase, ArrowLeft, User, Mail, Phone, Lock, Plus } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useNotification } from "@/hooks/useNotification";
import { useCreateStaffMutation } from "../user";
import { useAuth } from "@/contexts/AuthContext";
import { useGetCinemaForAdminQuery } from "@/types/data/cinema/cinema";
import type { AddStaffFormValues, AddStaffPopupProps } from "./add-staff-popup.types";

const STAFF_POSITIONS = [
  { value: "TICKET_SELLER", label: "Bán vé (TICKET_SELLER)" },
  { value: "TICKET_CHECKER", label: "Soát vé (TICKET_CHECKER)" },
  { value: "CLEANER", label: "Vệ sinh (CLEANER)" },
  { value: "SECURITY", label: "An ninh (SECURITY)" },
  { value: "TECHNICIAN", label: "Kỹ thuật (TECHNICIAN)" },
] as const;

export default function AddStaffPopup({
  open,
  onClose,
  onSuccess,
}: AddStaffPopupProps) {
  const n = useNotification();
  const { user, isAdmin } = useAuth();
  const { mutate } = useCreateStaffMutation();

  const { data: cinemaData } = useQuery(useGetCinemaForAdminQuery(1, 1000));
  const cinemas = cinemaData?.data || [];
  const canChooseRoleType = useMemo(() => {
    const currentRole = String((user as any)?.role || "").toUpperCase();
    return Boolean(isAdmin) || currentRole === "ADMIN";
  }, [isAdmin, user]);

  const {
    register,
    handleSubmit,
    watch,
    control,
    setValue,
    reset,
    formState: { errors },
  } = useForm<AddStaffFormValues>({
    defaultValues: {
      roleType: canChooseRoleType ? undefined : "STAFF",
      position: "",
      cinemaId: "",
    },
  });

  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const roleType = watch("roleType");

  const popupTitle = useMemo(() => {
    if (!canChooseRoleType) return "Thêm nhân viên";
    if (!roleType) return "Chọn loại nhân sự";
    if (roleType === "MANAGER") return "Thêm quản lý";
    return "Thêm nhân viên";
  }, [canChooseRoleType, roleType]);

  useEffect(() => {
    if (!open) return;

    reset({
      fullName: "",
      email: "",
      phone: "",
      password: "",
      roleType: canChooseRoleType ? undefined : "STAFF",
      position: "",
      cinemaId: "",
      avatar: undefined,
    });
    setAvatarPreview(null);
  }, [open, canChooseRoleType, reset]);

  useEffect(() => {
    if (roleType === "MANAGER") {
      setValue("position", "");
    }
  }, [roleType, setValue]);

  const handleSelectRoleType = (value: "MANAGER" | "STAFF") => {
    setValue("roleType", value, { shouldValidate: true, shouldDirty: true });
    if (value === "MANAGER") {
      setValue("position", "");
    }
  };

  const handleBackToOptions = () => {
    reset({
      fullName: "",
      email: "",
      phone: "",
      password: "",
      roleType: undefined,
      position: "",
      cinemaId: "",
      avatar: undefined,
    });
    setAvatarPreview(null);
  };

  const handleClose = () => {
    onClose();
  };

  const onSubmit = (data: AddStaffFormValues) => {
    if (canChooseRoleType && !data.roleType) {
      n.error("Vui lòng chọn loại nhân sự");
      return;
    }

    if (data.roleType === "STAFF" && !data.position) {
      n.error("Vui lòng chọn vị trí cho nhân viên");
      return;
    }

    if (canChooseRoleType && !data.cinemaId) {
      n.error("Vui lòng chọn rạp");
      return;
    }

    const payload = {
      fullName: data.fullName,
      email: data.email,
      phone: data.phone,
      password: data.password,
      roleId: data.roleType === "MANAGER" ? 2 : 3,
      position: data.roleType === "MANAGER" ? "MANAGER" : data.position,
      cinemaId: canChooseRoleType ? data.cinemaId : (user as any)?.cinemaId,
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
    }

    mutate(formData, {
      onSuccess: () => {
        n.success(
          data.roleType === "MANAGER"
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

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setValue("avatar", file);
      setAvatarPreview(URL.createObjectURL(file));
    }
  };

  const shouldShowOptions = canChooseRoleType && !roleType;
  const shouldShowForm = !canChooseRoleType || roleType === "MANAGER" || roleType === "STAFF";

  const commonFieldSx = {
    "& .MuiOutlinedInput-root": {
      borderRadius: "6px",
      fontWeight: 600,
      bgcolor: "background.default",
    },
    "& .MuiInputLabel-root": {
      fontWeight: 600,
    },
  };

  return (
    <Modal open={open} onClose={handleClose} closeAfterTransition>
      <Fade in={open}>
        <Box
          sx={{
            position: "absolute",
            top: "50%",
            left: "50%",
            transform: "translate(-50%, -50%)",
            width: { xs: "calc(100vw - 24px)", sm: 680 },
            maxWidth: "calc(100vw - 24px)",
            maxHeight: "calc(100vh - 32px)",
            overflowY: "auto",
            bgcolor: "background.paper",
            color: "text.primary",
            borderRadius: "8px",
            boxShadow: "var(--cz-shadow-popover)",
            border: "1px solid",
            borderColor: "divider",
            p: 0,
          }}
        >
          <Box
            sx={{
              px: { xs: 2.25, sm: 3 },
              py: 2.25,
              borderBottom: "1px solid",
              borderColor: "divider",
              bgcolor: "background.default",
            }}
          >
            <Stack direction="row" alignItems="center" justifyContent="space-between" gap={2}>
              <Box>
                <Typography
                  variant="h6"
                  sx={{ fontWeight: 800, color: "text.primary", fontSize: 22 }}
                >
                  {popupTitle}
                </Typography>
                <Typography sx={{ mt: 0.5, fontSize: 13.5, color: "text.secondary" }}>
                  {canChooseRoleType
                    ? !roleType
                      ? "Chọn thêm quản lý hoặc nhân viên, sau đó mở đúng biểu mẫu tương ứng."
                      : "Nhập đầy đủ thông tin rồi bấm tạo để lưu nhân sự mới."
                    : "Nhập thông tin để tạo nhân viên mới cho rạp của bạn."}
                </Typography>
              </Box>

              {canChooseRoleType && roleType && (
                <Button
                  type="button"
                  variant="outlined"
                  startIcon={<ArrowLeft size={15} />}
                  onClick={handleBackToOptions}
                  sx={{
                    flexShrink: 0,
                    height: 36,
                    borderRadius: "6px",
                    fontWeight: 700,
                    textTransform: "none",
                  }}
                >
                  Quay lại
                </Button>
              )}
            </Stack>
          </Box>

          <Box sx={{ p: { xs: 2.25, sm: 3 } }}>
            {shouldShowOptions && (
              <Stack spacing={1.75} mb={1}>
                <Typography
                  sx={{
                    fontSize: 13,
                    fontWeight: 800,
                    textTransform: "uppercase",
                    letterSpacing: "0.08em",
                    color: "text.secondary",
                  }}
                >
                  Loại nhân sự
                </Typography>

                <Box
                  sx={{
                    display: "grid",
                    gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" },
                    gap: 2,
                  }}
                >
                  <Button
                    type="button"
                    onClick={() => handleSelectRoleType("MANAGER")}
                    variant="outlined"
                    sx={{
                      justifyContent: "flex-start",
                      alignItems: "stretch",
                      textAlign: "left",
                      minHeight: 140,
                      px: 2.25,
                      py: 2,
                      borderRadius: "8px",
                      fontWeight: 700,
                      borderColor: "divider",
                      color: "text.primary",
                      bgcolor: "background.default",
                      textTransform: "none",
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
                          display: "grid",
                          placeItems: "center",
                          bgcolor: "var(--cz-accent-soft)",
                          color: "var(--cz-accent)",
                          flexShrink: 0,
                        }}
                      >
                        <ShieldCheck size={24} />
                      </Box>

                      <Box>
                        <Typography sx={{ fontSize: 17, fontWeight: 800, color: "text.primary", lineHeight: 1.25 }}>
                          Thêm quản lý
                        </Typography>
                        <Typography sx={{ mt: 0.75, fontSize: 13, color: "text.secondary", lineHeight: 1.5 }}>
                          Tạo tài khoản quản lý cho một rạp cụ thể. Chỉ cần chọn rạp phụ trách.
                        </Typography>
                        <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mt: 1.5, color: "text.secondary" }}>
                          <Building2 size={15} />
                          <Typography sx={{ fontSize: 12.5, fontWeight: 700 }}>
                            Chọn rạp phụ trách
                          </Typography>
                        </Stack>
                      </Box>
                    </Stack>
                  </Button>

                  <Button
                    type="button"
                    onClick={() => handleSelectRoleType("STAFF")}
                    variant="outlined"
                    sx={{
                      justifyContent: "flex-start",
                      alignItems: "stretch",
                      textAlign: "left",
                      minHeight: 140,
                      px: 2.25,
                      py: 2,
                      borderRadius: "8px",
                      fontWeight: 700,
                      borderColor: "divider",
                      color: "text.primary",
                      bgcolor: "background.default",
                      textTransform: "none",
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
                          display: "grid",
                          placeItems: "center",
                          bgcolor: "var(--cz-info-soft)",
                          color: "var(--cz-info)",
                          flexShrink: 0,
                        }}
                      >
                        <BadgeCheck size={24} />
                      </Box>

                      <Box>
                        <Typography sx={{ fontSize: 17, fontWeight: 800, color: "text.primary", lineHeight: 1.25 }}>
                          Thêm nhân viên
                        </Typography>
                        <Typography sx={{ mt: 0.75, fontSize: 13, color: "text.secondary", lineHeight: 1.5 }}>
                          Tạo tài khoản nhân viên vận hành, gắn rạp làm việc và vị trí chức vụ.
                        </Typography>
                        <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mt: 1.5, color: "text.secondary", flexWrap: "wrap" }}>
                          <Stack direction="row" spacing={0.75} alignItems="center">
                            <Building2 size={15} />
                            <Typography sx={{ fontSize: 12.5, fontWeight: 700 }}>
                              Chọn rạp
                            </Typography>
                          </Stack>
                          <Stack direction="row" spacing={0.75} alignItems="center">
                            <Briefcase size={15} />
                            <Typography sx={{ fontSize: 12.5, fontWeight: 700 }}>
                              Chọn vị trí
                            </Typography>
                          </Stack>
                        </Stack>
                      </Box>
                    </Stack>
                  </Button>
                </Box>
              </Stack>
            )}

            {shouldShowForm && (
              <form onSubmit={handleSubmit(onSubmit)}>
                <Stack spacing={2.15}>
                  <TextField
                    {...register("fullName", { required: "Họ tên là bắt buộc" })}
                    label="Họ tên"
                    error={!!errors.fullName}
                    helperText={errors.fullName?.message}
                    fullWidth
                    sx={commonFieldSx}
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position="start">
                          <User size={18} className="text-gray-500" />
                        </InputAdornment>
                      ),
                    }}
                  />

                  <TextField
                    {...register("email", { required: "Email là bắt buộc" })}
                    label="Email"
                    error={!!errors.email}
                    helperText={errors.email?.message}
                    fullWidth
                    sx={commonFieldSx}
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position="start">
                          <Mail size={18} className="text-gray-500" />
                        </InputAdornment>
                      ),
                    }}
                  />

                  <TextField
                    {...register("phone", { required: "Số điện thoại là bắt buộc" })}
                    label="Số điện thoại"
                    error={!!errors.phone}
                    helperText={errors.phone?.message}
                    fullWidth
                    sx={commonFieldSx}
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position="start">
                          <Phone size={18} className="text-gray-500" />
                        </InputAdornment>
                      ),
                    }}
                  />

                  <TextField
                    {...register("password", { required: "Mật khẩu là bắt buộc" })}
                    label="Mật khẩu"
                    type="password"
                    error={!!errors.password}
                    helperText={errors.password?.message}
                    fullWidth
                    sx={commonFieldSx}
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position="start">
                          <Lock size={18} className="text-gray-500" />
                        </InputAdornment>
                      ),
                    }}
                  />

                  {canChooseRoleType && (
                    <Controller
                      name="cinemaId"
                      control={control}
                      render={({ field }) => (
                        <Autocomplete
                          options={cinemas}
                          value={cinemas.find((item) => String(item.id) === String(field.value)) || null}
                          getOptionLabel={(option) => option.name}
                          isOptionEqualToValue={(option, value) => option.id === value.id}
                          onChange={(_, value) => field.onChange(value?.id ? String(value.id) : "")}
                          renderInput={(params) => (
                            <TextField
                              {...params}
                              label="Chọn rạp"
                              fullWidth
                              sx={commonFieldSx}
                              InputProps={{
                                ...params.InputProps,
                                startAdornment: (
                                  <>
                                    <InputAdornment position="start">
                                      <Building2 size={18} className="text-gray-500" />
                                    </InputAdornment>
                                    {params.InputProps.startAdornment}
                                  </>
                                ),
                              }}
                            />
                          )}
                        />
                      )}
                    />
                  )}

                  {roleType === "STAFF" && (
                    <TextField
                      select
                      label="Chức vụ"
                      {...register("position")}
                      fullWidth
                      sx={commonFieldSx}
                      InputProps={{
                        startAdornment: (
                          <InputAdornment position="start">
                            <Briefcase size={18} className="text-gray-500" />
                          </InputAdornment>
                        ),
                      }}
                    >
                      <MenuItem value="">-- Chọn vị trí --</MenuItem>
                      {STAFF_POSITIONS.map((position) => (
                        <MenuItem key={position.value} value={position.value}>
                          {position.label}
                        </MenuItem>
                      ))}
                    </TextField>
                  )}

                  <Box>
                    <Button
                      variant="outlined"
                      component="label"
                      startIcon={<Plus size={16} />}
                      sx={{
                        borderRadius: 2,
                        fontWeight: 800,
                        height: 42,
                        textTransform: "none",
                      }}
                    >
                      Chọn avatar
                      <input type="file" hidden accept="image/*" onChange={handleAvatarChange} />
                    </Button>

                    {avatarPreview && (
                      <Box mt={1.5}>
                        <img
                          src={avatarPreview}
                          alt="preview"
                          style={{
                            width: 88,
                            height: 88,
                            borderRadius: 12,
                            objectFit: "cover",
                            border: "1px solid #e5e7eb",
                          }}
                        />
                      </Box>
                    )}
                  </Box>

                  <Stack direction="row" spacing={1.5} justifyContent="flex-end" pt={1}>
                    <Button
                      type="button"
                      variant="outlined"
                      onClick={handleClose}
                      sx={{ minWidth: 100, borderRadius: "6px", fontWeight: 700, textTransform: "none" }}
                    >
                      Đóng
                    </Button>
                    <Button
                      type="submit"
                      variant="contained"
                      color="primary"
                      sx={{ minWidth: 150, borderRadius: "6px", fontWeight: 800, textTransform: "none" }}
                    >
                      {roleType === "MANAGER" ? "Tạo quản lý" : "Tạo nhân viên"}
                    </Button>
                  </Stack>
                </Stack>
              </form>
            )}
          </Box>
        </Box>
      </Fade>
    </Modal>
  );
}

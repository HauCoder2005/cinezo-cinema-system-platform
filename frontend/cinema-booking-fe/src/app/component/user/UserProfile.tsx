"use client";

import React, { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import dayjs from "dayjs";
import { useMutation } from "@tanstack/react-query";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Grid from "@mui/material/Grid";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import { User, Mail, Phone, CalendarDays, Pencil, Save, X } from "lucide-react";
import { notify } from "@/lib/notifications";

import { useAuth } from "@/contexts/AuthContext";
import { IUser } from "@/types/data/auth/auth";
import { Profile } from "@/types/data/user/user";
import AccountSidebar from "@/app/component/account-sidebar/AccountSidebar";
import AppPageHeader from "@/components/common/AppPageHeader";
import AppInput from "@/components/common/AppInput";
import AppButton from "@/components/common/AppButton";

export default function AccountProfilePage() {
  const { user, refreshUser } = useAuth();
  const [editing, setEditing] = useState(false);

  const form = useForm<IUser>({
    defaultValues: {
      fullName: "",
      email: "",
      phone: "",
      createdAt: "",
    },
  });

  useEffect(() => {
    if (!user) return;

    form.reset({
      fullName: user.fullName || "",
      email: user.email || "",
      phone: user.phone || "",
      createdAt: user.createdAt
        ? dayjs(user.createdAt).format("DD/MM/YYYY")
        : "",
    });
  }, [user, form]);

  const updateProfileMutation = useMutation({
    mutationFn: (payload: { fullName?: string; phone?: string }) =>
      Profile.editProfile(payload),
  });

  const onSubmit = (values: IUser) => {
    updateProfileMutation.mutate(
      {
        fullName: values.fullName,
        phone: values.phone,
      },
      {
        onSuccess: async () => {
          notify.success("Cập nhật thông tin thành công!");
          setEditing(false);
          await refreshUser();
        },
        onError: (err: any) => {
          notify.error(err?.message || "Cập nhật thông tin thất bại!");
        },
      }
    );
  };

  const cancelEdit = () => {
    if (user) {
      form.reset({
        fullName: user.fullName || "",
        email: user.email || "",
        phone: user.phone || "",
        createdAt: user.createdAt
          ? dayjs(user.createdAt).format("DD/MM/YYYY")
          : "",
      });
    }
    setEditing(false);
  };

  return (
    <Box sx={{ bgcolor: "background.default", minHeight: "100vh", py: 4, color: "text.primary" }}>
      <Container maxWidth="xl">
        <AppPageHeader title="Tài Khoản Cá Nhân" subtitle="Quản lý thông tin hồ sơ và dữ liệu liên hệ" />

        <Grid container spacing={4}>
          <Grid size={{ xs: 12, md: 4, lg: 3 }}>
            <AccountSidebar />
          </Grid>

          <Grid size={{ xs: 12, md: 8, lg: 9 }}>
            <Paper
              elevation={0}
              sx={{
                p: { xs: 3, sm: 4 },
                borderRadius: "2px",
                border: "1px solid",
                borderColor: "divider",
                bgcolor: "background.paper",
              }}
            >
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  pb: 3,
                  mb: 4,
                  borderBottom: "1px solid",
                  borderColor: "divider",
                }}
              >
                <Box>
                  <Typography variant="h6" sx={{ fontWeight: 700 }}>
                    Hồ Sơ Cá Nhân
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Quản lý thông tin tài khoản và chi tiết liên hệ
                  </Typography>
                </Box>

                {!editing ? (
                  <AppButton
                    variantType="outline"
                    startIcon={<Pencil size={16} />}
                    onClick={() => setEditing(true)}
                  >
                    Chỉnh sửa
                  </AppButton>
                ) : (
                  <Box sx={{ display: "flex", gap: 1.5 }}>
                    <AppButton
                      variantType="outline"
                      startIcon={<X size={16} />}
                      onClick={cancelEdit}
                    >
                      Hủy
                    </AppButton>
                    <AppButton
                      variantType="primary"
                      startIcon={<Save size={16} />}
                      loading={updateProfileMutation.isPending}
                      onClick={form.handleSubmit(onSubmit)}
                    >
                      Lưu thay đổi
                    </AppButton>
                  </Box>
                )}
              </Box>

              {!editing ? (
                /* View Mode: Label & Value Grid */
                <Grid container spacing={3}>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Paper
                      elevation={0}
                      sx={{ p: 2.5, borderRadius: "2px", border: "1px solid", borderColor: "divider", bgcolor: "background.default" }}
                    >
                      <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 1 }}>
                        <User size={16} />
                        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, textTransform: "uppercase" }}>
                          Họ và tên
                        </Typography>
                      </Box>
                      <Typography variant="body1" sx={{ fontWeight: 600 }}>
                        {user?.fullName || "Chưa cập nhật"}
                      </Typography>
                    </Paper>
                  </Grid>

                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Paper
                      elevation={0}
                      sx={{ p: 2.5, borderRadius: "2px", border: "1px solid", borderColor: "divider", bgcolor: "background.default" }}
                    >
                      <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 1 }}>
                        <Mail size={16} />
                        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, textTransform: "uppercase" }}>
                          Địa chỉ Email
                        </Typography>
                      </Box>
                      <Typography variant="body1" sx={{ fontWeight: 600 }}>
                        {user?.email || "Chưa cập nhật"}
                      </Typography>
                    </Paper>
                  </Grid>

                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Paper
                      elevation={0}
                      sx={{ p: 2.5, borderRadius: "2px", border: "1px solid", borderColor: "divider", bgcolor: "background.default" }}
                    >
                      <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 1 }}>
                        <Phone size={16} />
                        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, textTransform: "uppercase" }}>
                          Số điện thoại
                        </Typography>
                      </Box>
                      <Typography variant="body1" sx={{ fontWeight: 600 }}>
                        {user?.phone || "Chưa cập nhật"}
                      </Typography>
                    </Paper>
                  </Grid>

                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Paper
                      elevation={0}
                      sx={{ p: 2.5, borderRadius: "2px", border: "1px solid", borderColor: "divider", bgcolor: "background.default" }}
                    >
                      <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 1 }}>
                        <CalendarDays size={16} />
                        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, textTransform: "uppercase" }}>
                          Ngày tham gia
                        </Typography>
                      </Box>
                      <Typography variant="body1" sx={{ fontWeight: 600 }}>
                        {user?.createdAt ? dayjs(user.createdAt).format("DD/MM/YYYY") : "Chưa rõ"}
                      </Typography>
                    </Paper>
                  </Grid>
                </Grid>
              ) : (
                /* Edit Mode: Form Inputs */
                <Box component="form" onSubmit={form.handleSubmit(onSubmit)} sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
                  <Grid container spacing={3}>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      <AppInput
                        label="Họ và tên"
                        {...form.register("fullName", { required: "Vui lòng nhập họ tên" })}
                        startAdornment={<User size={16} />}
                      />
                    </Grid>

                    <Grid size={{ xs: 12, sm: 6 }}>
                      <AppInput
                        label="Email (Không thể thay đổi)"
                        disabled
                        {...form.register("email")}
                        startAdornment={<Mail size={16} />}
                      />
                    </Grid>

                    <Grid size={{ xs: 12, sm: 6 }}>
                      <AppInput
                        label="Số điện thoại"
                        {...form.register("phone")}
                        startAdornment={<Phone size={16} />}
                      />
                    </Grid>

                    <Grid size={{ xs: 12, sm: 6 }}>
                      <AppInput
                        label="Ngày tham gia"
                        disabled
                        {...form.register("createdAt")}
                        startAdornment={<CalendarDays size={16} />}
                      />
                    </Grid>
                  </Grid>
                </Box>
              )}
            </Paper>
          </Grid>
        </Grid>
      </Container>
    </Box>
  );
}

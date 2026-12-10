"use client";

import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { IconError, IconReset } from "@/components/icons/CinezoIcons";
import AppButton from "./AppButton";

export interface AppErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  retryText?: string;
  minHeight?: string | number;
}

export default function AppErrorState({
  title = "Có lỗi xảy ra",
  message = "Đã xảy ra lỗi khi tải dữ liệu. Vui lòng thử lại sau.",
  onRetry,
  retryText = "Thử lại",
  minHeight = "240px",
}: AppErrorStateProps) {
  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        gap: 1.5,
        p: 4,
        minHeight,
        borderRadius: "8px",
        border: "1px solid",
        borderColor: "error.light",
        backgroundColor: (theme) =>
          theme.palette.mode === "dark" ? "rgba(239, 68, 68, 0.05)" : "rgba(254, 242, 242, 1)",
      }}
    >
      <Box sx={{ color: "error.main", display: "inline-flex" }}>
        <IconError size={50} />
      </Box>
      <Typography variant="h6" color="error.main" sx={{ fontWeight: 600 }}>
        {title}
      </Typography>
      {message && (
        <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 420 }}>
          {message}
        </Typography>
      )}
      {onRetry && (
        <Box sx={{ mt: 1 }}>
          <AppButton
            variantType="danger"
            onClick={onRetry}
            startIcon={<IconReset size={16} />}
            size="small"
          >
            {retryText}
          </AppButton>
        </Box>
      )}
    </Box>
  );
}

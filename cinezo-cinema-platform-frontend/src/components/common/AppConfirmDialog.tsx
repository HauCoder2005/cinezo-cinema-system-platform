"use client";

import React from "react";
import Typography from "@mui/material/Typography";
import AppDialog from "./AppDialog";
import AppButton from "./AppButton";
import Box from "@mui/material/Box";
import { IconError, IconInfo, IconWarning } from "@/components/icons/CinezoIcons";

export interface AppConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title?: string;
  message: React.ReactNode;
  confirmText?: string;
  cancelText?: string;
  loading?: boolean;
  severity?: "danger" | "warning" | "info";
}

export default function AppConfirmDialog({
  open,
  onClose,
  onConfirm,
  title = "Xác nhận hành động",
  message,
  confirmText = "Xác nhận",
  cancelText = "Hủy",
  loading = false,
  severity = "warning",
}: AppConfirmDialogProps) {
  const getIcon = () => {
    switch (severity) {
      case "danger":
        return (
          <Box sx={{ color: "error.main", display: "inline-flex" }}>
            <IconError size={38} />
          </Box>
        );
      case "warning":
        return (
          <Box sx={{ color: "warning.main", display: "inline-flex" }}>
            <IconWarning size={38} />
          </Box>
        );
      case "info":
      default:
        return (
          <Box sx={{ color: "info.main", display: "inline-flex" }}>
            <IconInfo size={38} />
          </Box>
        );
    }
  };

  const confirmVariant = severity === "danger" ? "danger" : "primary";

  const actions = (
    <>
      <AppButton variantType="ghost" onClick={onClose} disabled={loading}>
        {cancelText}
      </AppButton>
      <AppButton variantType={confirmVariant} onClick={onConfirm} loading={loading}>
        {confirmText}
      </AppButton>
    </>
  );

  return (
    <AppDialog open={open} onClose={onClose} title={title} actions={actions} maxWidth="xs">
      <Box sx={{ display: "flex", gap: 2, alignItems: "flex-start", pt: 1 }}>
        <Box sx={{ flexShrink: 0 }}>{getIcon()}</Box>
        <Box sx={{ flexGrow: 1 }}>
          {typeof message === "string" ? (
            <Typography variant="body1" color="text.secondary">
              {message}
            </Typography>
          ) : (
            message
          )}
        </Box>
      </Box>
    </AppDialog>
  );
}

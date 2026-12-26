"use client";

import React from "react";
import Dialog, { DialogProps } from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import IconButton from "@mui/material/IconButton";
import { IconClose } from "@/components/icons/CinezoIcons";
import Typography from "@mui/material/Typography";
import Box from "@mui/material/Box";

export interface AppDialogProps extends Omit<DialogProps, "title"> {
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  showCloseButton?: boolean;
}

export default function AppDialog({
  open,
  onClose,
  title,
  subtitle,
  children,
  actions,
  showCloseButton = true,
  maxWidth = "sm",
  fullWidth = true,
  PaperProps,
  slotProps,
  ...props
}: AppDialogProps) {
  const existingPaperSlot = slotProps?.paper as
    | { className?: string; sx?: object }
    | undefined;
  const mergedPaperClassName =
    `cz-dashboard-font ${existingPaperSlot?.className || ""} ${PaperProps?.className || ""}`.trim();

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth={maxWidth}
      fullWidth={fullWidth}
      slotProps={{
        ...slotProps,
        backdrop: {
          sx: {
            backgroundColor: "rgba(9, 9, 11, 0.58)",
          },
          ...(slotProps?.backdrop as object | undefined),
        },
        paper: {
          ...existingPaperSlot,
          ...PaperProps,
          className: mergedPaperClassName,
          sx: {
            borderRadius: "10px",
            bgcolor: "background.paper",
            color: "text.primary",
            backgroundImage: "none",
            border: "1px solid",
            borderColor: "divider",
            boxShadow: "var(--cz-shadow-popover)",
            overflow: "hidden",
            ...(existingPaperSlot?.sx as object | undefined),
            ...(PaperProps?.sx as object | undefined),
          },
        },
      }}
      {...props}
    >
      {title && (
        <DialogTitle
          sx={{
            m: 0,
            px: { xs: 2.25, sm: 3 },
            py: 2,
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between",
            gap: 2,
            bgcolor: "background.paper",
          }}
        >
          <Box sx={{ minWidth: 0 }}>
            {typeof title === "string" ? (
              <Typography
                variant="h6"
                component="span"
                sx={{
                  fontWeight: 800,
                  fontSize: "1.125rem",
                  lineHeight: 1.3,
                  color: "text.primary",
                }}
              >
                {title}
              </Typography>
            ) : (
              title
            )}
            {subtitle && (
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ display: "block", mt: 0.5, fontSize: "0.8125rem" }}
              >
                {subtitle}
              </Typography>
            )}
          </Box>
          {showCloseButton && onClose && (
            <IconButton
              aria-label="Đóng hộp thoại"
              onClick={(e) => onClose(e, "backdropClick")}
              sx={{
                color: "text.secondary",
                borderRadius: "6px",
                border: "1px solid",
                borderColor: "divider",
                width: 34,
                height: 34,
                flexShrink: 0,
                "&:hover": {
                  bgcolor: "action.hover",
                  color: "text.primary",
                },
              }}
              size="small"
            >
              <IconClose size={18} />
            </IconButton>
          )}
        </DialogTitle>
      )}
      <DialogContent
        dividers
        sx={{
          p: { xs: 2.25, sm: 3 },
          bgcolor: "background.paper",
          borderBottom: actions ? undefined : "none",
        }}
      >
        <Box>{children}</Box>
      </DialogContent>
      {actions && (
        <DialogActions
          sx={{
            px: { xs: 2.25, sm: 3 },
            py: 1.75,
            gap: 1.25,
            bgcolor: "background.paper",
          }}
        >
          {actions}
        </DialogActions>
      )}
    </Dialog>
  );
}

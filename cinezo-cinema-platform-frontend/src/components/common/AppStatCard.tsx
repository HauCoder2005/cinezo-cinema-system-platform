"use client";

import React from "react";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import type { SxProps, Theme } from "@mui/material/styles";
import AppStatusBadge, { type StatusType } from "./AppStatusBadge";

export interface AppStatCardProps {
  title: string;
  value: React.ReactNode;
  sub?: string;
  icon?: React.ReactNode;
  tone?: "neutral" | "danger" | "success" | "info" | "warning";
  sx?: SxProps<Theme>;
}

const TONE_TO_STATUS: Record<NonNullable<AppStatCardProps["tone"]>, StatusType> = {
  neutral: "neutral",
  danger: "error",
  success: "success",
  info: "info",
  warning: "warning",
};

export default function AppStatCard({
  title,
  value,
  sub,
  icon,
  tone = "neutral",
  sx,
}: AppStatCardProps) {
  return (
    <Paper
      elevation={0}
      sx={[
        {
          p: 2.5,
          borderRadius: "8px",
          border: "1px solid",
          borderColor: "divider",
          bgcolor: "background.paper",
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
          height: "100%",
          position: "relative",
        },
        ...(Array.isArray(sx) ? sx : sx ? [sx] : []),
      ]}
    >
      <Box sx={{ minWidth: 0, flexGrow: 1 }}>
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{
            fontWeight: 700,
            textTransform: "uppercase",
            letterSpacing: "0.05em",
          }}
        >
          {title}
        </Typography>

        <Box sx={{ display: "flex", alignItems: "baseline", gap: 1.5, mt: 1, flexWrap: "wrap" }}>
          <Typography variant="h5" className="tabular-nums" sx={{ fontWeight: 800 }}>
            {value}
          </Typography>

          {sub ? (
            <AppStatusBadge status={TONE_TO_STATUS[tone]} label={sub} />
          ) : null}
        </Box>
      </Box>

      {icon && (
        <Box
          sx={{
            color: "text.secondary",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
            ml: 2,
          }}
        >
          {icon}
        </Box>
      )}
    </Paper>
  );
}

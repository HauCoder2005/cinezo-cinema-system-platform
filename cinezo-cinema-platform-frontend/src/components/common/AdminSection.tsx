"use client";

import React from "react";
import Box, { type BoxProps } from "@mui/material/Box";
import Paper, { type PaperProps } from "@mui/material/Paper";

/**
 * Unified Admin Dashboard Section Container.
 * Automatically tracks MUI dark/light theme + Cinezo borders so every admin
 * workspace renders as one cohesive surface instead of fragmented cards.
 */
export function AdminSection({
  children,
  sx,
  ...props
}: PaperProps) {
  return (
    <Paper
      elevation={0}
      sx={{
        borderRadius: "8px",
        border: "1px solid",
        borderColor: "divider",
        bgcolor: "background.paper",
        color: "text.primary",
        overflow: "hidden",
        ...sx,
      }}
      {...props}
    >
      {children}
    </Paper>
  );
}

export interface AdminSectionBlockProps extends BoxProps {
  noBorder?: boolean;
  noPadding?: boolean;
}

/**
 * Clean horizontal band inside an AdminSection, separated by a 1px divider.
 */
export function AdminSectionBlock({
  children,
  noBorder = false,
  noPadding = false,
  sx,
  ...props
}: AdminSectionBlockProps) {
  return (
    <Box
      sx={{
        p: noPadding ? 0 : { xs: 2, sm: 2.5 },
        borderBottom: noBorder ? "none" : "1px solid",
        borderColor: "divider",
        ...sx,
      }}
      {...props}
    >
      {children}
    </Box>
  );
}

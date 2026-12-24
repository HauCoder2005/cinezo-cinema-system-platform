"use client";

import React from "react";
import IconButton, { IconButtonProps } from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";

export interface AppIconButtonProps extends IconButtonProps {
  title?: string;
}

export default function AppIconButton({
  title,
  children,
  sx,
  ...props
}: AppIconButtonProps) {
  const button = (
    <IconButton
      size="small"
      sx={[
        {
          borderRadius: "6px",
          p: 0.75,
          "&:hover": { bgcolor: "action.hover" },
        },
        ...(Array.isArray(sx) ? sx : sx ? [sx] : []),
      ]}
      {...props}
    >
      {children}
    </IconButton>
  );

  if (title) {
    return (
      <Tooltip title={title} arrow>
        {props.disabled ? <span style={{ display: "inline-flex" }}>{button}</span> : button}
      </Tooltip>
    );
  }

  return button;
}

"use client";

import React from "react";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import type { SxProps, Theme } from "@mui/material/styles";
import AppLoader from "./AppLoader";
import AppErrorState from "./AppErrorState";

export interface AppDataTableColumn<T> {
  id: string;
  header: React.ReactNode;
  align?: "left" | "center" | "right";
  width?: number | string;
  headerSx?: SxProps<Theme>;
  cellSx?: SxProps<Theme>;
  render: (row: T, index: number) => React.ReactNode;
}

export interface AppDataTableProps<T> {
  columns: AppDataTableColumn<T>[];
  rows: T[];
  rowKey: (row: T, index: number) => string | number;
  loading?: boolean;
  loadingMessage?: string;
  error?: boolean;
  errorTitle?: string;
  errorMessage?: string;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyMessage?: string;
  minWidth?: number | string;
  size?: "small" | "medium";
  bordered?: boolean;
  headerVariant?: "default" | "uppercase";
}

export default function AppDataTable<T>({
  columns,
  rows,
  rowKey,
  loading = false,
  loadingMessage = "Đang tải dữ liệu...",
  error = false,
  errorTitle = "Không thể tải dữ liệu",
  errorMessage = "Vui lòng kiểm tra kết nối hoặc thử tải lại.",
  onRetry,
  emptyTitle,
  emptyDescription,
  emptyMessage = "Chưa có dữ liệu.",
  minWidth = 650,
  size = "medium",
  bordered = false,
  headerVariant = "default",
}: AppDataTableProps<T>) {
  if (loading) {
    return <AppLoader message={loadingMessage} minHeight={240} />;
  }

  if (error) {
    return (
      <Box sx={{ p: 2.5 }}>
        <AppErrorState
          title={errorTitle}
          message={errorMessage}
          onRetry={onRetry}
          minHeight={220}
        />
      </Box>
    );
  }

  const headRowSx: SxProps<Theme> =
    headerVariant === "uppercase"
      ? {
          bgcolor: "background.default",
          "& th": {
            fontWeight: 700,
            fontSize: "0.72rem",
            textTransform: "uppercase",
            letterSpacing: "0.06em",
            color: "text.secondary",
            borderBottom: "1px solid",
            borderColor: "divider",
            py: 1.5,
            whiteSpace: "nowrap",
          },
        }
      : {
          bgcolor: "action.hover",
          "& th": {
            fontWeight: 700,
            whiteSpace: "nowrap",
          },
        };

  return (
    <TableContainer
      sx={
        bordered
          ? {
              border: "1px solid",
              borderColor: "divider",
              borderRadius: "8px",
              bgcolor: "background.paper",
            }
          : { bgcolor: "transparent" }
      }
    >
      <Table size={size} sx={{ minWidth }}>
        <TableHead>
          <TableRow sx={headRowSx}>
            {columns.map((col) => (
              <TableCell
                key={col.id}
                align={col.align}
                width={col.width}
                sx={col.headerSx}
              >
                {col.header}
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody
          sx={{
            "& td": {
              borderBottom: "1px solid",
              borderColor: "divider",
            },
            "& tr:last-child td": {
              borderBottom: "none",
            },
          }}
        >
          {rows.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={columns.length}
                align="center"
                sx={{ py: 6, color: "text.secondary" }}
              >
                {emptyTitle ? (
                  <Box>
                    <Typography
                      variant="body2"
                      sx={{ fontWeight: 700, color: "text.primary", mb: 0.5 }}
                    >
                      {emptyTitle}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {emptyDescription || emptyMessage}
                    </Typography>
                  </Box>
                ) : (
                  <Typography variant="body2" color="text.secondary">
                    {emptyMessage}
                  </Typography>
                )}
              </TableCell>
            </TableRow>
          ) : (
            rows.map((row, index) => (
              <TableRow
                key={rowKey(row, index)}
                hover
                sx={{ "&:hover": { bgcolor: "action.hover" } }}
              >
                {columns.map((col) => (
                  <TableCell key={col.id} align={col.align} sx={col.cellSx}>
                    {col.render(row, index)}
                  </TableCell>
                ))}
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

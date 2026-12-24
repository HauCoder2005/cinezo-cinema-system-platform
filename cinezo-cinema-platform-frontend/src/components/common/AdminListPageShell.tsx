"use client";

import React from "react";
import Box from "@mui/material/Box";
import AppPageHeader, { type BreadcrumbItem } from "./AppPageHeader";
import AppPagination from "./AppPagination";
import { AdminSection, AdminSectionBlock } from "./AdminSection";

export interface AdminListPaginationConfig {
  page: number;
  totalItems: number;
  itemsPerPage: number;
  onChange: (nextPage: number) => void;
  show?: boolean;
}

export interface AdminListPageShellProps {
  title: string;
  subtitle?: string;
  breadcrumbs?: BreadcrumbItem[];
  headerActions?: React.ReactNode;
  customHeader?: React.ReactNode;
  filters?: React.ReactNode;
  children: React.ReactNode;
  pagination?: AdminListPaginationConfig | null;
  modals?: React.ReactNode;
  padded?: boolean;
}

export default function AdminListPageShell({
  title,
  subtitle,
  breadcrumbs,
  headerActions,
  customHeader,
  filters,
  children,
  pagination,
  modals,
  padded = true,
}: AdminListPageShellProps) {
  const shouldRenderPagination =
    Boolean(pagination) && (pagination?.show ?? true);

  return (
    <Box
      sx={{
        p: padded ? { xs: 2, sm: 3 } : 0,
        bgcolor: "background.default",
        color: "text.primary",
        minHeight: padded ? "100vh" : undefined,
      }}
    >
      {!customHeader && (
        <AppPageHeader
          title={title}
          subtitle={subtitle}
          breadcrumbs={breadcrumbs}
          actions={headerActions}
        />
      )}

      <AdminSection>
        {customHeader && <AdminSectionBlock>{customHeader}</AdminSectionBlock>}

        {filters && <AdminSectionBlock>{filters}</AdminSectionBlock>}

        <AdminSectionBlock noPadding noBorder={!shouldRenderPagination}>
          {children}
        </AdminSectionBlock>

        {shouldRenderPagination && pagination && (
          <AdminSectionBlock noBorder sx={{ py: 1.75 }}>
            <AppPagination
              page={pagination.page}
              totalItems={pagination.totalItems}
              itemsPerPage={pagination.itemsPerPage}
              onChange={(p) => pagination.onChange(Number(p))}
            />
          </AdminSectionBlock>
        )}
      </AdminSection>

      {modals}
    </Box>
  );
}

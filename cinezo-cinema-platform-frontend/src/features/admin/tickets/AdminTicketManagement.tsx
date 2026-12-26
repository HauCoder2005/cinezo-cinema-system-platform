"use client";

import React, { useMemo, useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Search, Eye } from "lucide-react";
import AppIconButton from "@/components/common/AppIconButton";
import AppDataTable, { type AppDataTableColumn } from "@/components/common/AppDataTable";
import { Invoice, colorPaymentStatus, paymentStatus } from "@/types/data/invoice/invoice";
import type { IInvoiceItem } from "@/types/data/invoice/type";
import { useQuery } from "@tanstack/react-query";
import { useRouteQuery } from "@/hooks/useRouteQuery";
import CustomPagination from "@/features/admin/table/CustomPagination";
import CinemasSelection from "@/components/selection/CinemasSelection";
import { useAuth } from "@/contexts/AuthContext";
import DatePickerRangerSelection from "@/components/selection/DatePickerRangerSelection";

function StatusBadge({
  status,
  label,
}: {
  status: string;
  label: string;
}) {
  const hex =
    colorPaymentStatus[status?.toUpperCase() as keyof typeof colorPaymentStatus] ??
    "#6B7280";
  return (
    <span
      className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border"
      style={{
        backgroundColor: `${hex}20`,
        color: hex,
        borderColor: hex,
      }}
    >
      {label}
    </span>
  );
}

export default function AdminTicketManagement() {
  const { searchQuery, serializeQuery, updateQuery } = useRouteQuery();
  const [keywordInput, setKeywordInput] = useState("");
  const { user, isAdmin } = useAuth();
    const [selectedCinemaId, setSelectedCinemaId] = useState<number | null>(null);

  const keywordFromUrl = searchQuery.get("keyword") ?? "";
  useEffect(() => {
    setKeywordInput(keywordFromUrl);
  }, [keywordFromUrl]);
  const effectiveCinemaId = isAdmin
    ? selectedCinemaId
    : user?.cinemaId != null
      ? Number(user.cinemaId)
    : null;

  const params = useMemo(() => {
    return serializeQuery({
      page: searchQuery.get("page") || 1,
      perPage: searchQuery.get("perPage") || 10,
      startDate: searchQuery.get("startDate"),
      endDate: searchQuery.get("endDate"),
      cinemaId: effectiveCinemaId?.toString() || undefined,
      keyword: searchQuery.get("keyword"),
      status: searchQuery.get("status"),
    });
  }, [searchQuery, serializeQuery, effectiveCinemaId]);

  const { data: invoicesData, isLoading: isInvoicesLoading } = useQuery({
    ...Invoice.objects.paginateQueryFactory(params),
  });
  const handleSearch = useCallback(() => {
    updateQuery({
      keyword: keywordInput.trim() || undefined,
      page: 1,
    });
  }, [keywordInput, updateQuery]);

  const statusValue = searchQuery.get("status") ?? "";
  const handleCinemaChange = (id: number | null) => {
    setSelectedCinemaId(id);
  };

  const columns = useMemo<AppDataTableColumn<IInvoiceItem>[]>(
    () => [
      {
        id: "invoiceNumber",
        header: "Mã Hóa Đơn",
        render: (invoice) => (
          <span className="font-mono text-sm text-[var(--cz-text-muted)]">
            {invoice.invoiceNumber}
          </span>
        ),
      },
      {
        id: "movieTitle",
        header: "Tên Phim",
        render: (invoice) => (
          <span className="text-sm font-medium text-[var(--cz-text)]">
            {invoice.movieTitle}
          </span>
        ),
      },
      {
        id: "cinemaName",
        header: "Rạp",
        render: (invoice) => invoice.cinemaName,
      },
      {
        id: "startTime",
        header: "Thời Gian",
        render: (invoice) => invoice.startTime,
      },
      {
        id: "customerName",
        header: "Khách Hàng",
        render: (invoice) => invoice.customerName || "Khách tại quầy",
      },
      {
        id: "createdAt",
        header: "Ngày Tạo",
        render: (invoice) => invoice.createdAt,
      },
      {
        id: "totalPrice",
        header: "Tổng Tiền",
        render: (invoice) => (
          <span className="font-bold text-[var(--cz-text)] tabular-nums">
            {invoice.totalPrice.toLocaleString("vi-VN")}đ
          </span>
        ),
      },
      {
        id: "paymentMethodLabel",
        header: "Phương Thức",
        render: (invoice) => invoice.paymentMethodLabel,
      },
      {
        id: "paymentStatus",
        header: "Trạng Thái",
        render: (invoice) => (
          <StatusBadge
            status={invoice.paymentStatus}
            label={invoice.paymentStatusLabel}
          />
        ),
      },
      {
        id: "actions",
        header: "Thao tác",
        align: "right",
        render: (invoice) => (
          <div className="flex items-center justify-end gap-1">
            <Link href={`/admin/tickets/${invoice.bookingCode}`}>
              <AppIconButton title="Xem chi tiết" color="primary">
                <Eye size={16} />
              </AppIconButton>
            </Link>
          </div>
        ),
      },
    ],
    [],
  );

  return (
    <div className="w-full text-[var(--cz-text)] font-sans">
      <div className="w-full">
        {/* Tiêu đề & Nút hành động */}
        <div className="flex flex-wrap justify-between items-start gap-4 mb-6">
          <div className="flex flex-col gap-2">
            <h1 className="text-[var(--cz-text)] text-3xl md:text-4xl font-black leading-tight tracking-[-0.033em]">
              Quản lý Hóa đơn
            </h1>
            <p className="text-[var(--cz-text-muted)] text-base font-normal leading-normal">
              Xem, lọc và quản lý danh sách hóa đơn từ hệ thống.
            </p>
          </div>
        </div>

        {/* Bộ lọc & Tìm kiếm */}
        <div className="flex flex-wrap items-center gap-4 mb-4">
          <div className="relative grow min-w-[250px]">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--cz-text-subtle)]"
              size={18}
            />
            <input
              className="w-full h-10 pl-10 pr-4 rounded-lg border border-[var(--cz-border)] bg-[var(--cz-window)] text-[var(--cz-text)] placeholder:text-[var(--cz-text-subtle)] focus:ring-[#ec131e] focus:border-[#ec131e] outline-none text-sm transition-shadow"
              placeholder="Tìm kiếm theo tên khách hàng hoặc mã booking"
              type="text"
              value={keywordInput}
              onChange={(e) => setKeywordInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSearch}
              className="flex cursor-pointer items-center justify-center h-10 px-3 rounded-lg border border-[var(--cz-border)] bg-[var(--cz-window)] hover:bg-[var(--cz-subtle)] transition-colors text-[var(--cz-text-muted)]"
            >
              <Search size={18} />
            </button>
            <DatePickerRangerSelection
              // value={selectedDateRange}
              // onChange={handleDateRangeChange}
              isHiddenLabel={true}
            />
            <select
              className="h-10 px-3 rounded-lg border border-[var(--cz-border)] bg-[var(--cz-window)] text-[var(--cz-text)] focus:ring-[#ec131e] focus:border-[#ec131e] outline-none text-sm cursor-pointer"
              value={statusValue}
              onChange={(e) =>
                updateQuery({
                  status: e.target.value || undefined,
                  page: 1,
                })
              }
            >
              <option value="">Tất cả trạng thái</option>
              <option value={paymentStatus.PAID}>Đã thanh toán</option>
              <option value={paymentStatus.PENDING}>Chờ thanh toán</option>
              <option value={paymentStatus.CANCELLED}>Đã hủy</option>
              <option value={paymentStatus.FAILED}>Thất bại</option>
            </select>

            <CinemasSelection
              value={selectedCinemaId}
              onChange={handleCinemaChange}
              isHiddenLabel={true}
            />
          </div>
        </div>

        {/* Bảng dữ liệu */}
        <AppDataTable
          columns={columns}
          rows={invoicesData?.data ?? []}
          rowKey={(invoice) => invoice.bookingCode}
          loading={isInvoicesLoading}
          loadingMessage="Đang tải danh sách hóa đơn..."
          emptyMessage="Chưa có hóa đơn nào phù hợp."
          bordered
          minWidth={1050}
        />

        {/* Phân trang (Pagination) */}
        <CustomPagination
          itemsPerPage={invoicesData?.meta?.perPage || 0}
          totalItems={invoicesData?.meta?.total || 0}
        />
      </div>
    </div>
  );
}

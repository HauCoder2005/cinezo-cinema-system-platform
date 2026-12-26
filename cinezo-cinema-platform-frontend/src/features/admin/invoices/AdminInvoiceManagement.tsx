"use client";

import { useState } from "react";
import { Download, Eye, Printer } from "lucide-react";
import {
  Box,
  Card,
  CardContent,
  Typography,
  TablePagination,
  Chip,
  TextField,
  Button,
  MenuItem,
} from "@mui/material";
import AppIconButton from "@/components/common/AppIconButton";
import AppDataTable, { type AppDataTableColumn } from "@/components/common/AppDataTable";

export default function AdminInvoiceManagement() {
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [filterStatus, setFilterStatus] = useState("all");

  // Sample data - replace with API call
  const invoices = [
    {
      id: "INV001234",
      customer: "Nguyễn Văn A",
      email: "nguyenvana@example.com",
      items: "2 vé + 1 combo",
      subtotal: 359000,
      discount: 0,
      total: 359000,
      paymentMethod: "VNPay",
      status: "success",
      createdAt: "2024-01-20 10:30",
    },
    {
      id: "INV001235",
      customer: "Trần Thị B",
      email: "tranthib@example.com",
      items: "3 vé",
      subtotal: 240000,
      discount: 20000,
      total: 220000,
      paymentMethod: "MoMo",
      status: "success",
      createdAt: "2024-01-21 11:15",
    },
    {
      id: "INV001236",
      customer: "Lê Văn C",
      email: "levanc@example.com",
      items: "1 vé + 2 combo",
      subtotal: 298000,
      discount: 0,
      total: 298000,
      paymentMethod: "ZaloPay",
      status: "pending",
      createdAt: "2024-01-22 14:20",
    },
  ];

  const formatPrice = (price) => {
    return new Intl.NumberFormat("vi-VN", {
      style: "currency",
      currency: "VND",
    }).format(price);
  };

  const getStatusChip = (status) => {
    const statusMap = {
      success: { label: "Thành công", color: "green" },
      pending: { label: "Chờ xử lý", color: "orange" },
      cancelled: { label: "Đã hủy", color: "red" },
    };
    const statusInfo = statusMap[status] || statusMap.pending;
    return (
      <Chip
        label={statusInfo.label}
        size="small"
        className={`bg-${statusInfo.color}-500 text-white`}
      />
    );
  };

  const filteredInvoices =
    filterStatus === "all"
      ? invoices
      : invoices.filter((invoice) => invoice.status === filterStatus);

  const pagedInvoices = filteredInvoices.slice(
    page * rowsPerPage,
    page * rowsPerPage + rowsPerPage,
  );

  const columns: AppDataTableColumn<(typeof invoices)[number]>[] = [
    {
      id: "id",
      header: "Mã HĐ",
      render: (invoice) => <span className="font-semibold">{invoice.id}</span>,
    },
    { id: "customer", header: "Khách hàng", render: (invoice) => invoice.customer },
    { id: "email", header: "Email", render: (invoice) => invoice.email },
    { id: "items", header: "Sản phẩm", render: (invoice) => invoice.items },
    {
      id: "subtotal",
      header: "Tạm tính",
      render: (invoice) => formatPrice(invoice.subtotal),
    },
    {
      id: "discount",
      header: "Giảm giá",
      render: (invoice) =>
        invoice.discount > 0 ? (
          <span className="text-red-600">-{formatPrice(invoice.discount)}</span>
        ) : (
          <span className="text-gray-400">-</span>
        ),
    },
    {
      id: "total",
      header: "Tổng tiền",
      render: (invoice) => (
        <span className="font-semibold text-teal-600">{formatPrice(invoice.total)}</span>
      ),
    },
    {
      id: "paymentMethod",
      header: "Thanh toán",
      render: (invoice) => <Chip label={invoice.paymentMethod} size="small" variant="outlined" />,
    },
    {
      id: "status",
      header: "Trạng thái",
      render: (invoice) => getStatusChip(invoice.status),
    },
    {
      id: "createdAt",
      header: "Ngày tạo",
      render: (invoice) => (
        <span className="text-sm text-[var(--cz-text-muted)]">{invoice.createdAt}</span>
      ),
    },
    {
      id: "actions",
      header: "Thao tác",
      align: "right",
      render: () => (
        <div className="flex items-center justify-end gap-1">
          <AppIconButton title="Xem chi tiết" color="primary">
            <Eye size={16} />
          </AppIconButton>
          <AppIconButton title="In hóa đơn">
            <Printer size={16} />
          </AppIconButton>
          <AppIconButton title="Tải xuống">
            <Download size={16} />
          </AppIconButton>
        </div>
      ),
    },
  ];

  return (
    <Box>
      <div className="flex items-center justify-between mb-6">
        <Typography variant="h4" sx={{ fontWeight: 700, color: "text.primary" }}>
          Quản lý hóa đơn
        </Typography>
        <div className="flex gap-2">
          <TextField
            select
            value={filterStatus}
            onChange={(e) => {
              setFilterStatus(e.target.value);
              setPage(0);
            }}
            className="min-w-[150px]"
            size="small"
          >
            <MenuItem value="all">Tất cả trạng thái</MenuItem>
            <MenuItem value="success">Thành công</MenuItem>
            <MenuItem value="pending">Chờ xử lý</MenuItem>
            <MenuItem value="cancelled">Đã hủy</MenuItem>
          </TextField>
          <Button
            variant="outlined"
            startIcon={<Download size={16} />}
            className="border-teal-500 text-teal-600"
          >
            Xuất Excel
          </Button>
        </div>
      </div>

      <Card className="shadow-md">
        <CardContent className="p-0">
          <AppDataTable
            columns={columns}
            rows={pagedInvoices}
            rowKey={(invoice) => invoice.id}
            emptyMessage="Chưa có hóa đơn nào."
            minWidth={960}
          />
          <TablePagination
            component="div"
            count={filteredInvoices.length}
            page={page}
            onPageChange={(e, newPage) => setPage(newPage)}
            rowsPerPage={rowsPerPage}
            onRowsPerPageChange={(e) => {
              setRowsPerPage(parseInt(e.target.value, 10));
              setPage(0);
            }}
            labelRowsPerPage="Số hàng mỗi trang:"
          />
        </CardContent>
      </Card>
    </Box>
  );
}


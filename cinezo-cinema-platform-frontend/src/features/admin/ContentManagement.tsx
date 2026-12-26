"use client";

import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import {
  Box,
  Card,
  CardContent,
  Typography,
  Button,
  TablePagination,
  Chip,
  TextField,
  MenuItem,
  Tabs,
  Tab,
} from "@mui/material";
import AppDialog from "@/components/common/AppDialog";
import AppButton from "@/components/common/AppButton";
import AppIconButton from "@/components/common/AppIconButton";
import AppDataTable, { type AppDataTableColumn } from "@/components/common/AppDataTable";

export default function ContentManagement() {
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [tabValue, setTabValue] = useState(0);

  // Sample data - replace with API call
  const posts = [
    {
      id: 1,
      title: "Khuyến mãi cuối tuần - Giảm 20%",
      category: "Khuyến mãi",
      author: "Admin",
      status: "published",
      views: 1250,
      createdAt: "2024-01-20",
    },
    {
      id: 2,
      title: "Phim mới: Avengers: Secret Wars",
      category: "Tin tức",
      author: "Admin",
      status: "published",
      views: 2340,
      createdAt: "2024-01-18",
    },
    {
      id: 3,
      title: "Review: The Last Kingdom",
      category: "Review",
      author: "Admin",
      status: "draft",
      views: 0,
      createdAt: "2024-01-15",
    },
  ];

  const banners = [
    {
      id: 1,
      title: "Banner trang chủ - Khuyến mãi tháng 1",
      position: "homepage",
      status: "active",
      startDate: "2024-01-01",
      endDate: "2024-01-31",
    },
    {
      id: 2,
      title: "Banner chi tiết phim",
      position: "movie-detail",
      status: "active",
      startDate: "2024-01-15",
      endDate: "2024-02-15",
    },
  ];

  const handleChangePage = (event, newPage) => {
    setPage(newPage);
  };

  const handleChangeRowsPerPage = (event) => {
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(0);
  };

  const getStatusChip = (status) => {
    const statusMap = {
      published: { label: "Đã đăng", color: "green" },
      draft: { label: "Bản nháp", color: "gray" },
      active: { label: "Hoạt động", color: "teal" },
      inactive: { label: "Tắt", color: "red" },
    };
    const statusInfo = statusMap[status] || statusMap.draft;
    return (
      <Chip
        label={statusInfo.label}
        size="small"
        className={`bg-${statusInfo.color}-500 text-white`}
      />
    );
  };

  const displayItems = tabValue === 0 ? posts : banners;
  const pagedItems = displayItems.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage);

  const columns: AppDataTableColumn<any>[] =
    tabValue === 0
      ? [
          { id: "id", header: "ID", render: (item) => item.id },
          {
            id: "title",
            header: "Tiêu đề",
            render: (item) => <span className="font-semibold">{item.title}</span>,
          },
          {
            id: "category",
            header: "Danh mục",
            render: (item) => <Chip label={item.category} size="small" variant="outlined" />,
          },
          { id: "author", header: "Tác giả", render: (item) => item.author },
          { id: "status", header: "Trạng thái", render: (item) => getStatusChip(item.status) },
          { id: "views", header: "Lượt xem", render: (item) => item.views },
          { id: "createdAt", header: "Ngày tạo", render: (item) => item.createdAt },
          {
            id: "actions",
            header: "Thao tác",
            align: "right",
            render: (item) => (
              <div className="flex items-center justify-end gap-1">
                <AppIconButton
                  title="Chỉnh sửa"
                  color="primary"
                  onClick={() => {
                    setEditingItem(item);
                    setDialogOpen(true);
                  }}
                >
                  <Pencil size={16} />
                </AppIconButton>
                <AppIconButton title="Xóa" color="error">
                  <Trash2 size={16} />
                </AppIconButton>
              </div>
            ),
          },
        ]
      : [
          { id: "id", header: "ID", render: (item) => item.id },
          {
            id: "title",
            header: "Tiêu đề",
            render: (item) => <span className="font-semibold">{item.title}</span>,
          },
          {
            id: "position",
            header: "Vị trí",
            render: (item) => <Chip label={item.position} size="small" variant="outlined" />,
          },
          { id: "status", header: "Trạng thái", render: (item) => getStatusChip(item.status) },
          { id: "startDate", header: "Ngày bắt đầu", render: (item) => item.startDate },
          { id: "endDate", header: "Ngày kết thúc", render: (item) => item.endDate },
          {
            id: "actions",
            header: "Thao tác",
            align: "right",
            render: (item) => (
              <div className="flex items-center justify-end gap-1">
                <AppIconButton
                  title="Chỉnh sửa"
                  color="primary"
                  onClick={() => {
                    setEditingItem(item);
                    setDialogOpen(true);
                  }}
                >
                  <Pencil size={16} />
                </AppIconButton>
                <AppIconButton title="Xóa" color="error">
                  <Trash2 size={16} />
                </AppIconButton>
              </div>
            ),
          },
        ];

  return (
    <Box>
      <div className="flex items-center justify-between mb-6">
        <Typography variant="h4" sx={{ fontWeight: 700, color: "text.primary" }}>
          Quản lý nội dung
        </Typography>
        <Button
          variant="contained"
          className="bg-teal-500 hover:bg-teal-600"
          startIcon={<Plus size={16} />}
          onClick={() => {
            setEditingItem(null);
            setDialogOpen(true);
          }}
        >
          {tabValue === 0 ? "Thêm bài viết" : "Thêm banner"}
        </Button>
      </div>

      <Card className="shadow-md mb-4">
        <CardContent className="p-0">
          <Tabs value={tabValue} onChange={(e, v) => setTabValue(v)}>
            <Tab label="Bài viết" />
            <Tab label="Banner" />
          </Tabs>
        </CardContent>
      </Card>

      <Card className="shadow-md">
        <CardContent className="p-0">
          <AppDataTable
            columns={columns}
            rows={pagedItems}
            rowKey={(item) => item.id}
            emptyMessage="Chưa có nội dung nào."
            minWidth={760}
          />
          <TablePagination
            component="div"
            count={displayItems.length}
            page={page}
            onPageChange={handleChangePage}
            rowsPerPage={rowsPerPage}
            onRowsPerPageChange={handleChangeRowsPerPage}
            labelRowsPerPage="Số hàng mỗi trang:"
          />
        </CardContent>
      </Card>

      {/* Add/Edit Dialog */}
      <AppDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title={
          editingItem
            ? `Chỉnh sửa ${tabValue === 0 ? "bài viết" : "banner"}`
            : `Thêm ${tabValue === 0 ? "bài viết" : "banner"} mới`
        }
        subtitle="Cập nhật nội dung và trạng thái hiển thị trên hệ thống."
        maxWidth="md"
        actions={
          <>
            <AppButton variantType="ghost" onClick={() => setDialogOpen(false)}>
              Hủy
            </AppButton>
            <AppButton variantType="primary" onClick={() => setDialogOpen(false)}>
              {editingItem ? "Lưu thay đổi" : "Thêm mới"}
            </AppButton>
          </>
        }
      >
        <div className="grid gap-4 pt-1">
          <div>
            <TextField
              fullWidth
              size="small"
              label="Tiêu đề"
              defaultValue={editingItem?.title || ""}
              required
            />
          </div>
          {tabValue === 0 ? (
            <>
              <div className="grid gap-4 md:grid-cols-2">
                <TextField
                  fullWidth
                  size="small"
                  label="Danh mục"
                  select
                  defaultValue={editingItem?.category || ""}
                  required
                >
                  <MenuItem value="Khuyến mãi">Khuyến mãi</MenuItem>
                  <MenuItem value="Tin tức">Tin tức</MenuItem>
                  <MenuItem value="Review">Review</MenuItem>
                </TextField>
                <TextField
                  fullWidth
                  size="small"
                  label="Trạng thái"
                  select
                  defaultValue={editingItem?.status || "draft"}
                  required
                >
                  <MenuItem value="published">Đã đăng</MenuItem>
                  <MenuItem value="draft">Bản nháp</MenuItem>
                </TextField>
              </div>
              <div>
                <TextField
                  fullWidth
                  size="small"
                  label="Mô tả ngắn"
                  multiline
                  rows={2}
                  defaultValue={editingItem?.description || ""}
                />
              </div>
              <div>
                <TextField
                  fullWidth
                  size="small"
                  label="Nội dung"
                  multiline
                  rows={8}
                  defaultValue={editingItem?.content || ""}
                />
              </div>
            </>
          ) : (
            <>
              <div className="grid gap-4 md:grid-cols-2">
                <TextField
                  fullWidth
                  size="small"
                  label="Vị trí"
                  select
                  defaultValue={editingItem?.position || ""}
                  required
                >
                  <MenuItem value="homepage">Trang chủ</MenuItem>
                  <MenuItem value="movie-detail">Chi tiết phim</MenuItem>
                  <MenuItem value="promotion">Trang khuyến mãi</MenuItem>
                </TextField>
                <TextField
                  fullWidth
                  size="small"
                  label="Trạng thái"
                  select
                  defaultValue={editingItem?.status || "active"}
                  required
                >
                  <MenuItem value="active">Hoạt động</MenuItem>
                  <MenuItem value="inactive">Tắt</MenuItem>
                </TextField>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <TextField
                  fullWidth
                  size="small"
                  label="Ngày bắt đầu"
                  type="date"
                  defaultValue={editingItem?.startDate || ""}
                  InputLabelProps={{ shrink: true }}
                  required
                />
                <TextField
                  fullWidth
                  size="small"
                  label="Ngày kết thúc"
                  type="date"
                  defaultValue={editingItem?.endDate || ""}
                  InputLabelProps={{ shrink: true }}
                  required
                />
              </div>
              <div>
                <TextField
                  fullWidth
                  size="small"
                  label="Link URL"
                  defaultValue={editingItem?.url || ""}
                  placeholder="https://example.com"
                />
              </div>
            </>
          )}
        </div>
      </AppDialog>
    </Box>
  );
}


"use client";

import { useState } from "react";
import { MapPin, Monitor, Pencil, Phone, Plus, Trash2, User } from "lucide-react";
import {
  Box,
  Card,
  CardContent,
  Typography,
  Button,
  TextField,
  Chip,
} from "@mui/material";
import AppDialog from "@/components/common/AppDialog";
import AppButton from "@/components/common/AppButton";

export default function BranchManagement() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingBranch, setEditingBranch] = useState(null);

  // Sample data - replace with API call
  const branches = [
    {
      id: 1,
      name: "CineMax Hồ Chí Minh",
      address: "123 Nguyễn Huệ, Quận 1, TP.HCM",
      phone: "1900 1234",
      manager: "Nguyễn Văn A",
      cinemas: 5,
      status: "active",
    },
    {
      id: 2,
      name: "CineMax Hà Nội",
      address: "456 Trần Hưng Đạo, Hoàn Kiếm, Hà Nội",
      phone: "1900 5678",
      manager: "Trần Thị B",
      cinemas: 4,
      status: "active",
    },
    {
      id: 3,
      name: "CineMax Đà Nẵng",
      address: "789 Lê Duẩn, Hải Châu, Đà Nẵng",
      phone: "1900 9012",
      manager: "Lê Văn C",
      cinemas: 3,
      status: "active",
    },
  ];

  const handleEdit = (branch) => {
    setEditingBranch(branch);
    setDialogOpen(true);
  };

  const handleDelete = (branchId) => {
    if (confirm("Bạn có chắc chắn muốn xóa chi nhánh này?")) {
      // Handle delete logic
      console.log("Delete branch:", branchId);
    }
  };

  return (
    <Box>
      <div className="flex items-center justify-between mb-6">
        <Typography variant="h4" sx={{ fontWeight: 700, color: "text.primary" }}>
          Quản lý chi nhánh
        </Typography>
        <Button
          variant="contained"
          className="bg-teal-500 hover:bg-teal-600"
          startIcon={<Plus size={16} />}
          onClick={() => {
            setEditingBranch(null);
            setDialogOpen(true);
          }}
        >
          Thêm chi nhánh
        </Button>
      </div>

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {branches.map((branch) => (
          <div key={branch.id} className="w-full md:w-1/2 xl:w-1/3">
            <Card className="shadow-md hover:shadow-lg transition-shadow h-full">
              <CardContent className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1">
                    <Typography variant="h6" className="font-bold mb-2">
                      {branch.name}
                    </Typography>
                    <div className="space-y-2 text-sm text-[var(--cz-text-muted)]">
                      <div className="flex items-center gap-2">
                        <MapPin size={15} className="text-gray-400" />
                        <span>{branch.address}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Phone size={15} className="text-gray-400" />
                        <span>{branch.phone}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <User size={15} className="text-gray-400" />
                        <span>Quản lý: {branch.manager}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Monitor size={15} className="text-gray-400" />
                        <span>{branch.cinemas} rạp chiếu</span>
                      </div>
                    </div>
                  </div>
                  <Chip
                    label={branch.status === "active" ? "Hoạt động" : "Tạm dừng"}
                    size="small"
                    className={`${branch.status === "active" ? "bg-green-500" : "bg-gray-500"
                      } text-white`}
                  />
                </div>

                <div className="flex items-center gap-2 mt-4 pt-4 border-t">
                  <Button
                    variant="outlined"
                    size="small"
                    startIcon={<Pencil size={14} />}
                    onClick={() => handleEdit(branch)}
                    className="flex-1"
                  >
                    Chỉnh sửa
                  </Button>
                  <Button
                    variant="outlined"
                    size="small"
                    startIcon={<Trash2 size={14} />}
                    onClick={() => handleDelete(branch.id)}
                    className="text-red-600 border-red-600 flex-1"
                  >
                    Xóa
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        ))}
      </div>

      {/* Add/Edit Dialog */}
      <AppDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title={editingBranch ? "Chỉnh sửa chi nhánh" : "Thêm chi nhánh mới"}
        subtitle="Nhập thông tin chi nhánh và quản lý phụ trách."
        maxWidth="md"
        actions={
          <>
            <AppButton variantType="ghost" onClick={() => setDialogOpen(false)}>
              Hủy
            </AppButton>
            <AppButton variantType="primary" onClick={() => setDialogOpen(false)}>
              {editingBranch ? "Lưu thay đổi" : "Thêm mới"}
            </AppButton>
          </>
        }
      >
        <div className="grid gap-4 pt-1">
          <div>
            <TextField
              fullWidth
              size="small"
              label="Tên chi nhánh"
              defaultValue={editingBranch?.name || ""}
              required
            />
          </div>
          <div>
            <TextField
              fullWidth
              size="small"
              label="Địa chỉ"
              multiline
              rows={3}
              defaultValue={editingBranch?.address || ""}
              required
            />
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <TextField
              fullWidth
              size="small"
              label="Số điện thoại"
              defaultValue={editingBranch?.phone || ""}
              required
            />
            <TextField
              fullWidth
              size="small"
              label="Quản lý"
              defaultValue={editingBranch?.manager || ""}
              required
            />
          </div>
        </div>
      </AppDialog>
    </Box>
  );
}


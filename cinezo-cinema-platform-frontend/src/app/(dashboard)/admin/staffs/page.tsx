import StaffManagement from "@/features/admin/user/StaffManagement";

export const metadata = {
  title: "Quản lý nhân viên - Admin",
  description: "Quản lý tài khoản nhân viên",
};

export default function AdminUsersPage() {
  return <StaffManagement />;
}

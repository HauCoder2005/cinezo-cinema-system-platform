import type { IStaff, IUser } from "../type";

export interface UserTableProps {
  users: IUser[];
  refetchUsers: () => void;
  currentPage: number;
  rowsPerPage: number;
}

export interface StaffTableProps {
  staffs: IStaff[];
  refetch: () => void;
  onEdit: (staff: IStaff) => void;
  cinemaMap: Map<string, string>;
  emptyMessage?: string;
}

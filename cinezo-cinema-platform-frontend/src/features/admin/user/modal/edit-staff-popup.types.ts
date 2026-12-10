import type { IStaff } from "../type";

export interface EditStaffPopupProps {
  open: boolean;
  staff: IStaff;
  onClose: () => void;
  onSuccess: () => void;
}

export interface EditStaffFormValues {
  fullName: string;
  email: string;
  phone: string;
  password?: string;
  roleType: "MANAGER" | "STAFF";
  position?: string;
  cinemaId?: string;
  avatar?: File;
}

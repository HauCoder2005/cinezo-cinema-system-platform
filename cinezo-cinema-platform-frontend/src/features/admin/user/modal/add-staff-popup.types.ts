export interface AddStaffPopupProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export interface AddStaffFormValues {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  roleType: "MANAGER" | "STAFF";
  position?: string;
  cinemaId?: string;
  avatar?: File;
}

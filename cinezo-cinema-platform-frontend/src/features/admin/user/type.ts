export interface IUser {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  createdAt: string;
  isActive: boolean | number;
  avatarUrl?: string;
}

export type StaffRole = "MANAGER" | "STAFF";

export interface IStaff {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  createdAt: string;
  isActive: boolean | number;
  avatarUrl?: string;
  cinemaId: string;
  role?: StaffRole;
  position: string;
}

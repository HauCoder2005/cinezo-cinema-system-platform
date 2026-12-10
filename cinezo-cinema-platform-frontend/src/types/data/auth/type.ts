export type OAuthProvider = "google" | "facebook";

export interface IOAuthProvidersMap {
  google: boolean;
  facebook: boolean;
}

export interface ILoginPayload {
  email: string;
  password: string;
}

export interface IRegisterPayload {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
  otp: string;
}

export interface IUser {
  fullName: string;
  email: string;
  phone: string;
  createdAt: string;
}

export interface ICurrentUserActiveShift {
  scheduleId: number;
  shiftId: number;
  workDate: string;
  shiftName: string;
  startTime: string;
  endTime: string;
  status: string;
  approvedLateArrivalTime?: string | null;
}

export interface ICurrentUserPosition {
  userId: number;
  role: string;
  position?: string | null;
  cinemaId?: number | null;
  isTicketSeller: boolean;
  hasActiveApprovedShiftNow: boolean;
  canAccessTicketSelling: boolean;
  activeShift?: ICurrentUserActiveShift | null;
}

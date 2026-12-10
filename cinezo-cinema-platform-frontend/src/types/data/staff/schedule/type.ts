import type { IStaffShiftTemplate } from "../type";

export const ScheduleStatus = {
  ASSIGNED: "ASSIGNED",
  CONFIRMED: "CONFIRMED",
  CANCELLED: "CANCELLED",
} as const;

export type ScheduleStatus =
  (typeof ScheduleStatus)[keyof typeof ScheduleStatus];

export interface IStaffScheduleStaff {
  id: number;
  avatar?: string | null;
  avatarUrl?: string | null;
  cinemaId?: number | string | null;
  fullName: string;
  phone?: string | null;
  position?: string | null;
  roleName?: string | null;
}

export interface IStaffScheduleItem {
  id: number;
  workDate: string;
  status: ScheduleStatus;
  requestedByRole?: string | null;
  createdAt?: string | null;
  staff: IStaffScheduleStaff;
  shift: IStaffShiftTemplate;
}

export const SwapRequestStatus = {
  PENDING_STAFF_RESPONSE: "PENDING_STAFF_RESPONSE",
  PENDING_ADMIN_APPROVAL: "PENDING_ADMIN_APPROVAL",
  STAFF_REJECTED: "STAFF_REJECTED",
  ADMIN_APPROVED: "ADMIN_APPROVED",
  ADMIN_REJECTED: "ADMIN_REJECTED",
  CANCELLED: "CANCELLED",
} as const;

export type SwapRequestStatus =
  (typeof SwapRequestStatus)[keyof typeof SwapRequestStatus];

export const UrgentRequestType = {
  EMERGENCY_LEAVE: "EMERGENCY_LEAVE",
  LATE_ARRIVAL: "LATE_ARRIVAL",
} as const;

export type UrgentRequestType =
  (typeof UrgentRequestType)[keyof typeof UrgentRequestType];

export const UrgentRequestStatus = {
  PENDING_ADMIN_APPROVAL: "PENDING_ADMIN_APPROVAL",
  ADMIN_APPROVED: "ADMIN_APPROVED",
  ADMIN_REJECTED: "ADMIN_REJECTED",
  CANCELLED: "CANCELLED",
} as const;

export type UrgentRequestStatus =
  (typeof UrgentRequestStatus)[keyof typeof UrgentRequestStatus];

export interface IStaffSwapRequestItem {
  id: number;
  scheduleId: number;
  approvedScheduleId?: number | null;
  status: SwapRequestStatus;
  note?: string | null;
  workDate: string;
  createdAt?: string | null;
  updatedAt?: string | null;
  requester: IStaffScheduleStaff;
  target: IStaffScheduleStaff;
  shift: IStaffShiftTemplate;
  sourceScheduleStatus: ScheduleStatus;
}

export interface IStaffUrgentRequestItem {
  id: number;
  scheduleId: number;
  type: UrgentRequestType;
  status: UrgentRequestStatus;
  reason: string;
  expectedArrivalTime?: string | null;
  workDate: string;
  createdAt?: string | null;
  updatedAt?: string | null;
  requester: IStaffScheduleStaff;
  shift: IStaffShiftTemplate;
  sourceScheduleStatus: ScheduleStatus;
}

export interface ISwapCandidate extends IStaffScheduleStaff {}

export interface IStaffRegistrationWindow {
  forceOpen: boolean;
  weekendOpenToday: boolean;
  staffCanRegisterNow: boolean;
}

export interface CreateSwapRequestPayload {
  scheduleId: number;
  targetStaffId: number;
  note?: string | null;
}

export interface SwapRequestQueryFilters {
  box?: "incoming" | "outgoing" | "review";
  status?: SwapRequestStatus | "" | null;
  cinemaId?: number | null;
}

export interface UrgentRequestQueryFilters {
  box?: "outgoing" | "review";
  status?: UrgentRequestStatus | "" | null;
  cinemaId?: number | null;
}

export interface ScheduleFormData {
  staffId?: number | null;
  shiftId: number;
  workDate: string;
  status?: ScheduleStatus | null;
}

export interface ScheduleQueryFilters {
  startDate?: string | null;
  endDate?: string | null;
  status?: ScheduleStatus | "" | null;
  staffId?: number | null;
  cinemaId?: number | null;
}

export interface CreateUrgentRequestPayload {
  scheduleId: number;
  type: UrgentRequestType;
  reason: string;
  expectedArrivalTime?: string | null;
}

export default interface ISchedule extends IStaffScheduleItem {}

export interface IStaffShiftTemplate {
  id: number;
  name: string;
  startTime: string;
  endTime: string;
}

export interface IWorkShiftSmall extends IStaffShiftTemplate {}

export interface IWorkShift extends IStaffShiftTemplate {
  workDate?: string;
}

export interface CreateWorkShiftPayload {
  name: string;
  startTime: string;
  endTime: string;
}

export default IStaffShiftTemplate;

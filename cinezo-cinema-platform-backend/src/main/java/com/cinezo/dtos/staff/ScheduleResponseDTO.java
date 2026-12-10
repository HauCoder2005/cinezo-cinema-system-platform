package com.cinezo.dtos.staff;

import java.time.LocalDate;

import com.cinezo.models.WorkShift;
import com.cinezo.models.Enum.StaffScheduleStatus;

public class ScheduleResponseDTO {
	private int id;
	private StaffResponseDTO staff;
	private WorkShift shift;
	private LocalDate workdate;
	private StaffScheduleStatus status;
	public int getId() {
		return id;
	}
	public void setId(int id) {
		this.id = id;
	}
	public StaffResponseDTO getStaff() {
		return staff;
	}
	public void setStaff(StaffResponseDTO staff) {
		this.staff = staff;
	}
	public WorkShift getShift() {
		return shift;
	}
	public void setShift(WorkShift shift) {
		this.shift = shift;
	}
	public LocalDate getWorkdate() {
		return workdate;
	}
	public void setWorkdate(LocalDate workdate) {
		this.workdate = workdate;
	}
	public StaffScheduleStatus getStatus() {
		return status;
	}
	public void setStatus(StaffScheduleStatus status) {
		this.status = status;
	}
}

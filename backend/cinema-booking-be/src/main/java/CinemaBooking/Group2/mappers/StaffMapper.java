package CinemaBooking.Group2.mappers;

import java.sql.ResultSet;
import java.sql.SQLException;

import org.springframework.beans.factory.annotation.Autowired;
//import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Service;

import CinemaBooking.Group2.dtos.staff.ScheduleResponseDTO;
import CinemaBooking.Group2.dtos.staff.StaffResponseDTO;
import CinemaBooking.Group2.models.StaffSchedule;
import CinemaBooking.Group2.models.User;
import CinemaBooking.Group2.models.Enum.StaffScheduleStatus;

public class StaffMapper implements RowMapper<StaffSchedule>{
	public static ScheduleResponseDTO toResponseDTO(StaffSchedule item) {
		if(item==null) {
			return null;
		}
		ScheduleResponseDTO staff = new ScheduleResponseDTO();
		staff.setId(item.getId());
		staff.setStatus(item.getStatus());
		staff.setWorkdate(item.getWorkDate());
		return staff;
	}
	@Override
	public StaffSchedule mapRow(ResultSet rs, int rowNum) throws SQLException {
		StaffSchedule item =  new StaffSchedule();
		item.setId(rs.getInt("id"));
		item.setShiftId(rs.getInt("shift_id"));
		item.setStaffId(rs.getInt("staff_id"));
		item.setWorkDate(rs.getDate("work_date").toLocalDate());
		item.setStatus(StaffScheduleStatus.valueOf(rs.getString("status")));
		try {
			item.setRequestedByRole(rs.getString("requested_by_role"));
		} catch (Exception ignored) {
		}
		try {
			if (rs.getTimestamp("created_at") != null) {
				item.setCreatedAt(rs.getTimestamp("created_at").toLocalDateTime());
			}
		} catch (Exception ignored) {
		}
		
		return item;
	}
}

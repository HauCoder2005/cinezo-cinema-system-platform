package CinemaBooking.Group2.service;

import java.util.List;

import org.springframework.stereotype.Service;

import CinemaBooking.Group2.dtos.seat.HoldSeatRequestDTO;
import CinemaBooking.Group2.dtos.seat.HoldSeatResponseDTO;
import CinemaBooking.Group2.dtos.seat.ReleaseSeatRequestDTO;
import CinemaBooking.Group2.dtos.seat.ReleaseSeatResponseDTO;
import CinemaBooking.Group2.dtos.seat.SeatStatusDTO;

/**
 * Facade xử lý trạng thái và tạm giữ/giải phóng ghế cho suất chiếu.
 */
@Service
public class SeatBookingFacade {

    private final SeatStatusService seatStatusService;
    private final SeatHoldService seatHoldService;

    public SeatBookingFacade(SeatStatusService seatStatusService, SeatHoldService seatHoldService) {
        this.seatStatusService = seatStatusService;
        this.seatHoldService = seatHoldService;
    }

    public List<SeatStatusDTO> getShowtimeSeats(int showtimeId, Integer userId) {
        return seatStatusService.getSeatStatusByShowtime(showtimeId, userId);
    }

    public HoldSeatResponseDTO holdSeats(HoldSeatRequestDTO request, int userId) {
        if (request.getSeatIds() == null || request.getSeatIds().isEmpty()) {
            return new HoldSeatResponseDTO(false, "No seats specified");
        }

        SeatHoldService.HoldResult holdResult = seatHoldService.holdSeats(
            request.getShowtimeId(), 
            request.getSeatIds(), 
            userId
        );

        HoldSeatResponseDTO response = new HoldSeatResponseDTO();
        response.setSuccess(holdResult.isSuccess());
        response.setMessage(holdResult.getMessage());
        response.setHoldToken(holdResult.getHoldToken());
        response.setExpiresAt(holdResult.getExpiresAt());
        response.setHeldSeatIds(holdResult.getSuccessfulSeatIds());
        response.setFailedSeatIds(holdResult.getFailedSeatIds());

        return response;
    }

    public ReleaseSeatResponseDTO releaseSeats(ReleaseSeatRequestDTO request, int userId) {
        if (request.getSeatIds() == null || request.getSeatIds().isEmpty()) {
            return new ReleaseSeatResponseDTO(false, "No seats specified");
        }

        SeatHoldService.ReleaseResult releaseResult = seatHoldService.releaseSeats(
            request.getShowtimeId(), 
            request.getSeatIds(), 
            userId
        );

        ReleaseSeatResponseDTO response = new ReleaseSeatResponseDTO();
        response.setSuccess(releaseResult.isSuccess());
        response.setMessage(releaseResult.getMessage());
        response.setReleasedSeatIds(releaseResult.getReleasedSeatIds());

        return response;
    }

    public boolean isSeatAvailable(int showtimeId, int seatId) {
        return seatStatusService.isSeatAvailable(showtimeId, seatId);
    }

    public int cleanupExpiredHolds() {
        return seatHoldService.cleanupExpiredHolds();
    }
}

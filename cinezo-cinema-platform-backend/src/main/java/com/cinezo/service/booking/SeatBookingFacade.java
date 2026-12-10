package com.cinezo.service.booking;

import org.springframework.stereotype.Service;

import com.cinezo.dtos.booking.seat.HoldSeatRequestDTO;
import com.cinezo.dtos.booking.seat.HoldSeatResponseDTO;
import com.cinezo.dtos.booking.seat.ReleaseSeatRequestDTO;
import com.cinezo.dtos.booking.seat.ReleaseSeatResponseDTO;

/**
 * Facade xử lý tạm giữ/giải phóng ghế cho suất chiếu.
 */
@Service
public class SeatBookingFacade {

    private final SeatHoldService seatHoldService;

    public SeatBookingFacade(SeatHoldService seatHoldService) {
        this.seatHoldService = seatHoldService;
    }

    public HoldSeatResponseDTO holdSeats(HoldSeatRequestDTO request, int userId) {
        if (request.getSeatIds() == null || request.getSeatIds().isEmpty()) {
            return new HoldSeatResponseDTO(false, "Vui lòng chọn ít nhất một ghế.");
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
            return new ReleaseSeatResponseDTO(false, "Vui lòng chọn ghế cần bỏ giữ.");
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

    public int cleanupExpiredHolds() {
        return seatHoldService.cleanupExpiredHolds();
    }
}

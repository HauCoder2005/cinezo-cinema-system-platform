package com.cinezo.controllers.client;


import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.cinezo.dtos.booking.seat.HoldSeatRequestDTO;
import com.cinezo.dtos.booking.seat.HoldSeatResponseDTO;
import com.cinezo.dtos.booking.seat.ReleaseSeatRequestDTO;
import com.cinezo.dtos.booking.seat.ReleaseSeatResponseDTO;
import com.cinezo.dtos.showtime.ShowtimeSeatResponseDTO;
import com.cinezo.models.User;
import com.cinezo.security.AuthUserPrincipal;
import com.cinezo.service.booking.SeatBookingFacade;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import com.cinezo.service.users.UserService;
import com.cinezo.service.showtime.ShowtimeService;

@RestController
@RequestMapping("/api")
public class SeatController {

    private static final Logger logger = LoggerFactory.getLogger(SeatController.class);

    private final SeatBookingFacade seatBookingFacade;
    private final UserService userService;
    private final ShowtimeService service;

    public SeatController(
            SeatBookingFacade seatBookingFacade,
            UserService userService,
            ShowtimeService service) {
        this.seatBookingFacade = seatBookingFacade;
        this.userService = userService;
        this.service = service;
    }

    @GetMapping("/showtimes/{id}/seats")
    public ResponseEntity<?> getSeats(
            @PathVariable int id) {

        ShowtimeSeatResponseDTO data = service.getSeatMap(id);

        return ResponseEntity.ok(data);
    }

    @PostMapping("/booking/hold-seat")
    public ResponseEntity<HoldSeatResponseDTO> holdSeats(
            @Validated @RequestBody HoldSeatRequestDTO request) {
        try {
            Integer userId = getCurrentUserId();
            if (userId == null) {
                HoldSeatResponseDTO response = new HoldSeatResponseDTO(false, "Vui lòng đăng nhập để chọn ghế.");
                return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(response);
            }

            HoldSeatResponseDTO response = seatBookingFacade.holdSeats(request, userId);

            if (response.isSuccess()) {
                return ResponseEntity.ok(response);
            } else {
                return ResponseEntity.status(HttpStatus.CONFLICT).body(response);
            }
        } catch (Exception e) {
            logger.error("Không thể giữ ghế", e);
            HoldSeatResponseDTO response = new HoldSeatResponseDTO(false, "Không thể giữ ghế lúc này. Vui lòng thử lại.");
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(response);
        }
    }

    @PostMapping("/booking/release-seat")
    public ResponseEntity<ReleaseSeatResponseDTO> releaseSeats(
            @Validated @RequestBody ReleaseSeatRequestDTO request) {
        try {
            // Get current authenticated user
            Integer userId = getCurrentUserId();
            if (userId == null) {
                ReleaseSeatResponseDTO response = new ReleaseSeatResponseDTO(false, "Vui lòng đăng nhập để tiếp tục.");
                return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(response);
            }

            ReleaseSeatResponseDTO response = seatBookingFacade.releaseSeats(request, userId);

            return ResponseEntity.ok(response);
        } catch (Exception e) {
            logger.error("Không thể bỏ giữ ghế", e);
            ReleaseSeatResponseDTO response = new ReleaseSeatResponseDTO(false, "Không thể bỏ giữ ghế lúc này. Vui lòng thử lại.");
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(response);
        }
    }

    private Integer getCurrentUserId() {
        try {
            var auth = SecurityContextHolder.getContext().getAuthentication();

            if (auth == null || !(auth.getPrincipal() instanceof AuthUserPrincipal principal)) {
                return null;
            }

            User user = userService.findByEmail(principal.email());
            return user != null ? user.getId() : null;

        } catch (Exception e) {
            logger.error("Lỗi khi lấy ID người dùng hiện tại: {}", e.getMessage());
            return null;
        }
    }
}

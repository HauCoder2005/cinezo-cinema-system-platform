package CinemaBooking.Group2.controllers.admin;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import CinemaBooking.Group2.dtos.ApiResponse;
import CinemaBooking.Group2.dtos.booking.BookingDetailResponse;
import CinemaBooking.Group2.dtos.booking.WalkInBookingRequest;
import CinemaBooking.Group2.dtos.booking.WalkInBookingResponse;
import CinemaBooking.Group2.models.User;
import CinemaBooking.Group2.service.BookingService;
import CinemaBooking.Group2.service.StaffScheduleService;
import CinemaBooking.Group2.service.UserService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/admin/bookings")
@Tag(name = "Admin - Booking", description = "Admin Booking management APIs")
public class BookingAdminController {

    private final BookingService bookingService;
    private final UserService userService;
    private final StaffScheduleService staffScheduleService;

    public BookingAdminController(
            BookingService bookingService,
            UserService userService,
            StaffScheduleService staffScheduleService) {
        this.bookingService = bookingService;
        this.userService = userService;
        this.staffScheduleService = staffScheduleService;
    }

    @GetMapping("/{code}")
    @Operation(summary = "Get booking by code (Admin)", description = "Lấy thông tin chi tiết booking theo mã booking. API dành cho admin để kiểm tra vé của người dùng đã đặt.")
    public ResponseEntity<ApiResponse<BookingDetailResponse>> getBookingByCodeAdmin(
            @PathVariable String code) {
        BookingDetailResponse booking = bookingService.getBookingByCodeAdmin(code);
        return ResponseEntity.ok(new ApiResponse<>("Success", booking));
    }

    @PostMapping("/walk-in")
    public ResponseEntity<ApiResponse<WalkInBookingResponse>> createWalkInBooking(
            @Valid @RequestBody WalkInBookingRequest request) {
        User actor = userService.getCurrentAuthenticatedUser();
        staffScheduleService.assertCanAccessTicketSelling(actor);
        WalkInBookingResponse booking = bookingService.createWalkInBooking(request, actor);
        return ResponseEntity.ok(new ApiResponse<>("Booking created successfully", booking));
    }
}

package com.cinezo.controllers.admin;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.cinezo.common.dtos.ApiResponse;
import com.cinezo.dtos.booking.BookingAssistantResponse;
import com.cinezo.dtos.booking.BookingDetailResponse;
import com.cinezo.dtos.booking.WalkInBookingRequest;
import com.cinezo.dtos.booking.WalkInBookingResponse;
import com.cinezo.models.User;
import com.cinezo.service.booking.BookingAssistantService;
import com.cinezo.service.booking.BookingService;
import com.cinezo.service.staff.StaffScheduleService;
import com.cinezo.service.users.UserService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/admin/bookings")
@Tag(name = "Admin - Booking", description = "Admin Booking management APIs")
public class BookingAdminController {

    private final BookingService bookingService;
    private final BookingAssistantService assistantService;
    private final UserService userService;
    private final StaffScheduleService staffScheduleService;

    public BookingAdminController(
            BookingService bookingService,
            UserService userService,
            StaffScheduleService staffScheduleService, BookingAssistantService assistantService) {
        this.bookingService = bookingService;
        this.assistantService = assistantService;
        this.userService = userService;
        this.staffScheduleService = staffScheduleService;
    }

    @GetMapping("/assistant/{bookingCode}")
    public ResponseEntity<ApiResponse<BookingAssistantResponse>> getAssistantBooking(
            Authentication authentication, @PathVariable String bookingCode) {
        return ResponseEntity.ok(new ApiResponse<>("Success", assistantService.getByCode(authentication, bookingCode)));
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

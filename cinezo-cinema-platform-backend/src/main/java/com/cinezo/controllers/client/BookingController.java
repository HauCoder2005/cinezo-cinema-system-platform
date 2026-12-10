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
import org.springframework.web.server.ResponseStatusException;

import com.cinezo.common.dtos.ApiResponse;
import com.cinezo.common.dtos.ErrorResponse;
import com.cinezo.dtos.booking.BookingCalculateRequest;
import com.cinezo.dtos.booking.BookingCalculateResponse;
import com.cinezo.dtos.booking.BookingCreateRequest;
import com.cinezo.dtos.booking.BookingCreateResponse;
import com.cinezo.dtos.booking.BookingDetailResponse;
import com.cinezo.dtos.booking.BookingHoldDetailResponse;
import com.cinezo.models.User;
import com.cinezo.security.AuthUserPrincipal;
import com.cinezo.service.booking.BookingService;
import com.cinezo.service.users.UserService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/bookings")
@Validated
@Tag(name = "Booking", description = "Booking management APIs")
public class BookingController {

    private final BookingService bookingService;
    private final UserService userService;

    public BookingController(BookingService bookingService, UserService userService) {
        this.bookingService = bookingService;
        this.userService = userService;
    }

    @PostMapping("/calculate")
    @Operation(summary = "Calculate booking price", description = "Tính toán tổng tiền tạm tính cho booking. Logic: Giá vé + Ghế VIP + Combo - Voucher + Phụ thu Lễ")
    public ResponseEntity<?> calculateBooking(@Valid @RequestBody BookingCalculateRequest request) {
        try {
            BookingCalculateResponse response = bookingService.calculateBooking(request);
            return ResponseEntity.ok(response);
        } catch (ResponseStatusException e) {
            return bookingStatusError(e);
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(ErrorResponse.badRequest("Không thể tính giá vé. Vui lòng kiểm tra thông tin đặt vé."));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(ErrorResponse.internalError("Không thể tính giá vé lúc này. Vui lòng thử lại sau."));
        }
    }

    @PostMapping("/create")
    @Operation(summary = "Create new booking", description = "Tạo đơn hàng mới với trạng thái PENDING. Booking sẽ giữ ghế cho khách hàng trong thời gian thanh toán.")
    public ResponseEntity<?> createBooking(@Valid @RequestBody BookingCreateRequest request) {
        try {
            // userId in the request body is ignored: the owner is always the authenticated caller.
            BookingCreateResponse response = bookingService.createBooking(request, requireCurrentUserId());
            return ResponseEntity.status(HttpStatus.CREATED).body(response);
        } catch (ResponseStatusException e) {
            return bookingStatusError(e);
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(ErrorResponse.badRequest("Không thể đặt vé. Vui lòng kiểm tra suất chiếu, ghế và ưu đãi đã chọn."));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(ErrorResponse.internalError("Không thể đặt vé lúc này. Vui lòng thử lại sau."));
        }
    }

    @GetMapping("/detail/{bookingCode}")
    @Operation(summary = "Get booking detail by booking code", description = "Lấy chi tiết vé theo mã booking. Dùng cho trang kết quả thanh toán.")
    public ResponseEntity<?> getBookingByCode(@PathVariable String bookingCode) {
        try {
            BookingDetailResponse response = bookingService.getMyBookingByCode(requireCurrentUserId(), bookingCode);
            return ResponseEntity.ok(new ApiResponse<>("Đã lấy thông tin vé", response));
        } catch (ResponseStatusException e) {
            return bookingStatusError(e);
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(ErrorResponse.badRequest("Không thể xem vé. Vui lòng kiểm tra mã đặt vé."));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(ErrorResponse.internalError("Không thể tải thông tin vé lúc này. Vui lòng thử lại sau."));
        }
    }

    @GetMapping("/hold-detail/{bookingCode}")
    @Operation(summary = "Get booking hold detail & timer", description = "Lấy chi tiết đơn hàng & thời gian giữ ghế (cho trang thanh toán thất bại/chờ).")
    public ResponseEntity<?> getBookingHoldDetail(@PathVariable String bookingCode) {
        try {
            BookingHoldDetailResponse response = bookingService.getBookingHoldDetail(bookingCode, requireCurrentUserId());
            return ResponseEntity.ok(new ApiResponse<>("Đã lấy thông tin giữ ghế", response));
        } catch (ResponseStatusException e) {
            return bookingStatusError(e);
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(ErrorResponse.badRequest("Không thể xem thời gian giữ ghế. Vui lòng kiểm tra mã đặt vé."));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(ErrorResponse.internalError("Không thể tải thời gian giữ ghế lúc này. Vui lòng thử lại sau."));
        }
    }

    private ResponseEntity<ErrorResponse> bookingStatusError(ResponseStatusException exception) {
        HttpStatus status = HttpStatus.valueOf(exception.getStatusCode().value());
        String message = switch (status) {
            case UNAUTHORIZED -> "Vui lòng đăng nhập để tiếp tục.";
            case FORBIDDEN -> "Bạn không có quyền xem đơn đặt vé này.";
            case NOT_FOUND -> "Không tìm thấy đơn đặt vé.";
            case CONFLICT -> "Ghế bạn chọn không còn khả dụng. Vui lòng chọn ghế khác.";
            case BAD_REQUEST -> "Thông tin đặt vé không hợp lệ. Vui lòng kiểm tra lại.";
            default -> "Không thể xử lý yêu cầu đặt vé lúc này. Vui lòng thử lại sau.";
        };
        return ResponseEntity.status(status)
                .body(new ErrorResponse(message, status.name(), status.value()));
    }

    private int requireCurrentUserId() {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !(auth.getPrincipal() instanceof AuthUserPrincipal principal)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Bạn chưa đăng nhập");
        }
        User user = userService.findByEmail(principal.email());
        if (user == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Không tìm thấy người dùng");
        }
        return user.getId();
    }

}

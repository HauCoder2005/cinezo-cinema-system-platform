package com.cinezo.controllers.client;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.server.ResponseStatusException;

import com.cinezo.dtos.booking.BookingCreateRequest;
import com.cinezo.dtos.booking.BookingCreateResponse;
import com.cinezo.dtos.booking.BookingDetailResponse;
import com.cinezo.common.dtos.ErrorResponse;
import com.cinezo.models.User;
import com.cinezo.security.AuthUserPrincipal;
import com.cinezo.service.booking.BookingService;
import com.cinezo.service.users.UserService;

class BookingControllerOwnershipTest {
    private final BookingService bookingService = mock(BookingService.class);
    private final UserService userService = mock(UserService.class);
    private final BookingController controller = new BookingController(bookingService, userService);

    @AfterEach
    void clearContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void createBooking_passesAuthenticatedUserId_notBodyUserId() {
        signInAs("customer@example.test", 5);
        when(bookingService.createBooking(any(), eq(5))).thenReturn(new BookingCreateResponse());
        BookingCreateRequest request = new BookingCreateRequest();
        request.setUserId(999);
        request.setShowtimeId(10);
        request.setSeatIds(List.of(1));

        var response = controller.createBooking(request);

        assertEquals(HttpStatus.CREATED, response.getStatusCode());
        verify(bookingService).createBooking(request, 5);
    }

    @Test
    void createBooking_withoutAuthentication_returns401() {
        var response = controller.createBooking(new BookingCreateRequest());

        assertEquals(HttpStatus.UNAUTHORIZED, response.getStatusCode());
        ErrorResponse error = (ErrorResponse) response.getBody();
        assertEquals("Vui lòng đăng nhập để tiếp tục.", error.getMessage());
        assertEquals("UNAUTHORIZED", error.getCode());
        verify(bookingService, never()).createBooking(any(), anyInt());
    }

    @Test
    void createBooking_seatConflict_keeps409() {
        signInAs("customer@example.test", 5);
        when(bookingService.createBooking(any(), eq(5)))
                .thenThrow(new ResponseStatusException(HttpStatus.CONFLICT, "held by someone else"));

        var response = controller.createBooking(new BookingCreateRequest());

        assertEquals(HttpStatus.CONFLICT, response.getStatusCode());
        ErrorResponse error = (ErrorResponse) response.getBody();
        assertEquals("Ghế bạn chọn không còn khả dụng. Vui lòng chọn ghế khác.", error.getMessage());
        assertEquals("CONFLICT", error.getCode());
    }

    @Test
    void bookingDetail_isScopedToCaller() {
        signInAs("customer@example.test", 5);
        when(bookingService.getMyBookingByCode(5, "BK-1")).thenReturn(new BookingDetailResponse());

        var response = controller.getBookingByCode("BK-1");

        assertEquals(HttpStatus.OK, response.getStatusCode());
        verify(bookingService).getMyBookingByCode(5, "BK-1");
        verify(bookingService, never()).getBookingByCodeAdmin(anyString());
    }

    @Test
    void bookingDetail_ofAnotherUser_returns404() {
        signInAs("customer@example.test", 5);
        when(bookingService.getMyBookingByCode(5, "BK-OTHER"))
                .thenThrow(new ResponseStatusException(HttpStatus.NOT_FOUND, "Booking not found"));

        var response = controller.getBookingByCode("BK-OTHER");

        assertEquals(HttpStatus.NOT_FOUND, response.getStatusCode());
        ErrorResponse error = (ErrorResponse) response.getBody();
        assertEquals("Không tìm thấy đơn đặt vé.", error.getMessage());
        assertEquals("NOT_FOUND", error.getCode());
    }

    @Test
    void holdDetail_withoutAuthentication_returns401() {
        var response = controller.getBookingHoldDetail("BK-1");

        assertEquals(HttpStatus.UNAUTHORIZED, response.getStatusCode());
        verify(bookingService, never()).getBookingHoldDetail(anyString(), anyInt());
    }

    @Test
    void createBooking_runtimeError_doesNotExposeTechnicalDetails() {
        signInAs("customer@example.test", 5);
        when(bookingService.createBooking(any(), eq(5)))
                .thenThrow(new RuntimeException("Payment provider returned empty URL: secret"));

        var response = controller.createBooking(new BookingCreateRequest());

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        ErrorResponse error = (ErrorResponse) response.getBody();
        assertEquals("Không thể đặt vé. Vui lòng kiểm tra suất chiếu, ghế và ưu đãi đã chọn.", error.getMessage());
        assertEquals("BAD_REQUEST", error.getCode());
    }

    private void signInAs(String email, int userId) {
        User user = new User();
        user.setId(userId);
        when(userService.findByEmail(email)).thenReturn(user);
        var principal = new AuthUserPrincipal(email, "CUSTOMER", null);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(principal, null, List.of()));
    }
}

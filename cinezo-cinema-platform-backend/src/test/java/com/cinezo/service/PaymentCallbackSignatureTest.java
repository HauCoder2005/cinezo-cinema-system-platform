package com.cinezo.service;

import com.cinezo.service.mail.EmailService;
import com.cinezo.service.payment.PaymentService;


import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.util.Map;
import java.math.BigDecimal;

import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import com.cinezo.repositories.booking.BookingRepository;
import com.cinezo.repositories.users.UserRepository;
import com.cinezo.models.Booking;
import com.cinezo.models.User;
import org.springframework.security.access.AccessDeniedException;

class PaymentCallbackSignatureTest {

    @Test
    void missingMomoSignatureCannotChangeBooking() {
        BookingRepository bookings = mock(BookingRepository.class);
        PaymentService service = new PaymentService(bookings, mock(EmailService.class),
                null, null, null, null, null, null, null, null, null, null);

        String result = ReflectionTestUtils.invokeMethod(service, "verifyAndUpdateMomo",
                Map.of("orderId", "BK123-456", "resultCode", "0"));

        assertEquals("MISSING_SIGNATURE", result);
        verifyNoInteractions(bookings);
    }

    @Test
    void callbackAmountMustMatchBookingPrice() {
        Booking booking = new Booking();
        booking.setTotalPrice(new BigDecimal("120000.00"));

        assertEquals(true, ReflectionTestUtils.invokeMethod(PaymentService.class,
                "matchesAmount", booking, "120000", 1));
        assertEquals(true, ReflectionTestUtils.invokeMethod(PaymentService.class,
                "matchesAmount", booking, "12000000", 100));
        assertEquals(false, ReflectionTestUtils.invokeMethod(PaymentService.class,
                "matchesAmount", booking, "100", 1));
    }

    @Test
    void customerCannotPayAnotherUsersBooking() {
        BookingRepository bookings = mock(BookingRepository.class);
        UserRepository users = mock(UserRepository.class);
        Booking booking = new Booking();
        booking.setUserId(10);
        User otherUser = new User();
        otherUser.setId(20);
        when(bookings.findById(123)).thenReturn(booking);
        when(users.findByEmail("other@example.com")).thenReturn(otherUser);
        PaymentService service = new PaymentService(bookings, mock(EmailService.class),
                null, null, null, null, users, null, null, null, null, null);

        assertThrows(AccessDeniedException.class,
                () -> service.createPaymentUrlForCustomer(123, "VNPAY", "other@example.com"));
    }
}

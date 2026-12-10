package com.cinezo.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionStatus;
import org.springframework.transaction.support.TransactionTemplate;

import com.cinezo.models.Booking;
import com.cinezo.repositories.booking.BookingRepository;
import com.cinezo.repositories.pricing.VoucherRepository;
import com.cinezo.service.mail.EmailService;
import com.cinezo.service.payment.PaymentService;

class PaymentSettlementTest {

    private final BookingRepository bookings = mock(BookingRepository.class);
    private final VoucherRepository vouchers = mock(VoucherRepository.class);
    private final EmailService email = mock(EmailService.class);
    private final PlatformTransactionManager txManager = mock(PlatformTransactionManager.class);
    private final TransactionStatus txStatus = mock(TransactionStatus.class);
    private PaymentService service;

    @BeforeEach
    void setUp() {
        when(txManager.getTransaction(any())).thenReturn(txStatus);
        service = new PaymentService(bookings, email, null, null, null, null, null, null,
                vouchers, null, null, new TransactionTemplate(txManager));
    }

    @Test
    void firstSuccessCallback_marksPaidAndIncrementsVoucherOnce() {
        when(bookings.transitionPaymentStatus(eq(7), eq(Booking.PaymentStatus.PENDING),
                eq(Booking.PaymentStatus.PAID), any(), eq("MOMO"))).thenReturn(1);

        assertEquals("OK", settle(booking(Booking.PaymentStatus.PENDING)));

        verify(vouchers).incrementUsageCount(3);
        verify(txManager).commit(txStatus);
    }

    @Test
    void duplicateSuccessCallback_isIdempotent_noSecondVoucherIncrement() {
        when(bookings.transitionPaymentStatus(anyInt(), any(), any(), any(), anyString())).thenReturn(0);
        when(bookings.findById(7)).thenReturn(booking(Booking.PaymentStatus.PAID));

        assertEquals("OK", settle(booking(Booking.PaymentStatus.PENDING)));

        verify(vouchers, never()).incrementUsageCount(anyInt());
        verify(email, never()).sendBookingConfirmation(any(), any());
    }

    @Test
    void successAfterBookingCancelled_isNotMarkedPaid_andFlaggedForReconciliation() {
        when(bookings.transitionPaymentStatus(anyInt(), any(), any(), any(), anyString())).thenReturn(0);
        when(bookings.findById(7)).thenReturn(booking(Booking.PaymentStatus.CANCELLED));

        assertEquals("BOOKING_NOT_PENDING", settle(booking(Booking.PaymentStatus.PENDING)));

        verify(vouchers, never()).incrementUsageCount(anyInt());
    }

    @Test
    void voucherFailure_rollsBackPaidTransition() {
        when(bookings.transitionPaymentStatus(anyInt(), any(), any(), any(), anyString())).thenReturn(1);
        doThrow(new RuntimeException("db down")).when(vouchers).incrementUsageCount(3);

        try {
            settle(booking(Booking.PaymentStatus.PENDING));
        } catch (RuntimeException expected) {
            // propagates to handleIpn, which answers ERROR so the gateway retries
        }

        verify(txManager).rollback(txStatus);
        verify(txManager, never()).commit(txStatus);
    }

    @Test
    void lateFailureCallback_onlyTransitionsFromPending() {
        assertEquals("FAILED", ReflectionTestUtils.invokeMethod(service, "settleFailedPayment",
                7, Booking.PaymentMethod.VNPAY));

        verify(bookings).transitionPaymentStatus(eq(7), eq(Booking.PaymentStatus.PENDING),
                eq(Booking.PaymentStatus.FAILED), isNull(), eq("VNPAY"));
    }

    private String settle(Booking booking) {
        return ReflectionTestUtils.invokeMethod(service, "settleSuccessfulPayment",
                booking, Booking.PaymentMethod.MOMO);
    }

    private static Booking booking(Booking.PaymentStatus status) {
        Booking booking = new Booking();
        booking.setId(7);
        booking.setVoucherId(3);
        booking.setTotalPrice(new BigDecimal("100000"));
        booking.setPaymentStatus(status);
        return booking;
    }
}

package com.cinezo.service.booking;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import com.cinezo.dtos.booking.BookingCalculateRequest;
import com.cinezo.dtos.booking.BookingCreateRequest;
import com.cinezo.models.Booking;
import com.cinezo.models.BookingConcession;
import com.cinezo.models.Combo;
import com.cinezo.models.Product;
import com.cinezo.models.Seat;
import com.cinezo.models.Showtime;
import com.cinezo.models.Voucher;
import com.cinezo.models.Enum.DiscountType;
import com.cinezo.repositories.booking.BookingRepository;
import com.cinezo.repositories.booking.SeatHoldRepository;
import com.cinezo.repositories.cinema.CinemaRepository;
import com.cinezo.repositories.cinema.RoomRepository;
import com.cinezo.repositories.cinema.SeatRepository;
import com.cinezo.repositories.concessions.ComboRepository;
import com.cinezo.repositories.concessions.ProductRepository;
import com.cinezo.repositories.movies.MovieRepository;
import com.cinezo.repositories.pricing.VoucherRepository;
import com.cinezo.repositories.showtime.ShowtimeRepository;
import com.cinezo.repositories.users.UserRepository;
import com.cinezo.service.mail.EmailService;
import com.cinezo.service.media.PublicMediaUrl;
import com.cinezo.service.payment.PaymentService;

class BookingVoucherComboTest {
    private final BookingRepository bookings = mock(BookingRepository.class);
    private final ShowtimeRepository showtimes = mock(ShowtimeRepository.class);
    private final SeatRepository seats = mock(SeatRepository.class);
    private final ComboRepository combos = mock(ComboRepository.class);
    private final VoucherRepository vouchers = mock(VoucherRepository.class);
    private final SeatHoldRepository seatHolds = mock(SeatHoldRepository.class);
    private final ProductRepository products = mock(ProductRepository.class);
    private final BookingService service = new BookingService(bookings, showtimes, seats, combos, vouchers,
            mock(MovieRepository.class), mock(RoomRepository.class), mock(CinemaRepository.class),
            products, mock(PaymentService.class), mock(EmailService.class),
            mock(UserRepository.class), seatHolds, new PublicMediaUrl("/media"));

    @Test
    void bookingWithComboAndTenPercentVoucher_chargesDiscountedTotalAndSnapshotsComboPrice() {
        setupPrices();
        BookingCreateRequest request = new BookingCreateRequest();
        request.setUserId(5);
        request.setShowtimeId(10);
        request.setSeatIds(List.of(1));
        request.setVoucherCode("SAVE10");
        request.setPaymentMethod("CASH");
        BookingCreateRequest.ComboItem item = new BookingCreateRequest.ComboItem();
        item.setComboId(2);
        item.setQuantity(1);
        request.setCombos(List.of(item));
        when(bookings.generateBookingCode()).thenReturn("BK-1");
        when(bookings.createBooking(any(Booking.class))).thenReturn(21);

        when(seatHolds.findActiveSeatIdsByShowtimeAndUser(10, 5)).thenReturn(List.of(1));

        var response = service.createBooking(request, 5);

        assertEquals(new BigDecimal("15000.00"), response.getDiscountAmount());
        assertEquals(new BigDecimal("135000.00"), response.getTotalPrice());
        ArgumentCaptor<BookingConcession> saved = ArgumentCaptor.forClass(BookingConcession.class);
        verify(bookings).createBookingConcession(saved.capture());
        assertEquals(new BigDecimal("50000"), saved.getValue().getPrice());
        verify(combos, times(1)).findById(2);
    }

    @Test
    void negativeComboQuantity_isRejectedBeforePricing() {
        setupPrices();
        BookingCalculateRequest request = new BookingCalculateRequest();
        request.setShowtimeId(10);
        request.setSeatIds(List.of(1));
        BookingCalculateRequest.ComboItem item = new BookingCalculateRequest.ComboItem();
        item.setComboId(2);
        item.setQuantity(-1);
        request.setCombos(List.of(item));

        assertThrows(IllegalArgumentException.class, () -> service.calculateBooking(request));
    }

    @Test
    void onlineBookingWithSingleProduct_chargesAndSavesTheProduct() {
        setupPrices();
        product(3, "Bắp rang bơ", "49000", 1);
        BookingCreateRequest request = onlineRequest();
        BookingCreateRequest.ProductItem item = new BookingCreateRequest.ProductItem();
        item.setProductId(3);
        item.setQuantity(2);
        request.setProducts(List.of(item));
        when(bookings.generateBookingCode()).thenReturn("BK-1");
        when(bookings.createBooking(any(Booking.class))).thenReturn(21);
        when(seatHolds.findActiveSeatIdsByShowtimeAndUser(10, 5)).thenReturn(List.of(1));

        var response = service.createBooking(request, 5);

        // 100000 seat + 2 x 49000 product
        assertEquals(new BigDecimal("198000"), response.getTotalPrice());
        ArgumentCaptor<BookingConcession> saved = ArgumentCaptor.forClass(BookingConcession.class);
        verify(bookings).createBookingConcession(saved.capture());
        assertEquals(3, saved.getValue().getProductId());
        assertEquals(0, saved.getValue().getComboId());
        assertEquals(2, saved.getValue().getQuantity());
        assertEquals(new BigDecimal("98000"), saved.getValue().getPrice());
    }

    @Test
    void inactiveProduct_isRejected() {
        setupPrices();
        product(3, "Bắp rang bơ", "49000", 0);
        BookingCalculateRequest request = new BookingCalculateRequest();
        request.setShowtimeId(10);
        request.setSeatIds(List.of(1));
        BookingCalculateRequest.ProductItem item = new BookingCalculateRequest.ProductItem();
        item.setProductId(3);
        item.setQuantity(1);
        request.setProducts(List.of(item));

        assertThrows(RuntimeException.class, () -> service.calculateBooking(request));
    }

    private BookingCreateRequest onlineRequest() {
        BookingCreateRequest request = new BookingCreateRequest();
        request.setUserId(5);
        request.setShowtimeId(10);
        request.setSeatIds(List.of(1));
        request.setPaymentMethod("CASH");
        return request;
    }

    private void product(int id, String name, String price, int active) {
        Product product = new Product();
        product.setId(id);
        product.setName(name);
        product.setPrice(new BigDecimal(price));
        product.setIsActive(active);
        when(products.findById(id)).thenReturn(Optional.of(product));
    }

    private void setupPrices() {
        Showtime showtime = new Showtime();
        showtime.setStartTime(LocalDateTime.now().plusDays(1));
        showtime.setBasePrice(new BigDecimal("100000"));
        when(showtimes.findBookableById(10)).thenReturn(showtime);
        Seat seat = new Seat();
        seat.setId(1);
        seat.setSeatCode("A1");
        seat.setSeatType(Seat.SeatType.STANDARD);
        when(seats.findSeatsByShowtimeAndIds(10, List.of(1))).thenReturn(List.of(seat));
        when(bookings.findBookedSeatIdsByShowtime(10)).thenReturn(List.of());
        when(bookings.findActivePriceAdjustments()).thenReturn(List.of());
        Combo combo = new Combo();
        combo.setId(2);
        combo.setName("Bắp nước");
        combo.setPrice(new BigDecimal("50000"));
        when(combos.findById(2)).thenReturn(Optional.of(combo));
        Voucher voucher = new Voucher();
        voucher.setId(3);
        voucher.setCode("SAVE10");
        voucher.setDiscountType(DiscountType.PERCENT);
        voucher.setDiscountValue(BigDecimal.TEN);
        voucher.setStartAt(LocalDateTime.now().minusDays(1));
        voucher.setEndAt(LocalDateTime.now().plusDays(1));
        voucher.setUsageLimit(10);
        when(vouchers.findByCode("SAVE10")).thenReturn(voucher);
    }
}

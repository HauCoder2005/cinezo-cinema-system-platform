package com.cinezo.service.booking;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import com.cinezo.dtos.booking.BookingCreateRequest;
import com.cinezo.models.Booking;
import com.cinezo.models.BookingSeat;
import com.cinezo.models.Seat;
import com.cinezo.models.Showtime;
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

/** Booking ownership: owner comes from the authenticated caller, never from the request body. */
class BookingOwnershipTest {
    private static final int SHOWTIME = 10;
    private static final int CALLER = 5;
    private static final int OTHER_USER = 999;

    private final BookingRepository bookings = mock(BookingRepository.class);
    private final ShowtimeRepository showtimes = mock(ShowtimeRepository.class);
    private final SeatRepository seats = mock(SeatRepository.class);
    private final SeatHoldRepository seatHolds = mock(SeatHoldRepository.class);
    private final BookingService service = new BookingService(bookings, showtimes, seats,
            mock(ComboRepository.class), mock(VoucherRepository.class),
            mock(MovieRepository.class), mock(RoomRepository.class), mock(CinemaRepository.class),
            mock(ProductRepository.class), mock(PaymentService.class), mock(EmailService.class),
            mock(UserRepository.class), seatHolds, new PublicMediaUrl("/media"));

    @Test
    void createBooking_ignoresUserIdFromBody_andUsesAuthenticatedCaller() {
        setupShowtimeAndSeats();
        when(seatHolds.findActiveSeatIdsByShowtimeAndUser(SHOWTIME, CALLER)).thenReturn(List.of(1, 2));
        when(bookings.generateBookingCode()).thenReturn("BK-1");
        when(bookings.createBooking(any(Booking.class))).thenReturn(21);

        var response = service.createBooking(request(OTHER_USER, List.of(1, 2)), CALLER);

        ArgumentCaptor<Booking> saved = ArgumentCaptor.forClass(Booking.class);
        verify(bookings).createBooking(saved.capture());
        assertEquals(CALLER, saved.getValue().getUserId());
        assertEquals(CALLER, response.getUserId());
    }

    @Test
    void createBooking_rejectsSeatsHeldByAnotherUser() {
        setupShowtimeAndSeats();
        // Caller holds nothing; the seats are held by someone else.
        when(seatHolds.findActiveSeatIdsByShowtimeAndUser(SHOWTIME, CALLER)).thenReturn(List.of());

        var ex = assertThrows(ResponseStatusException.class,
                () -> service.createBooking(request(CALLER, List.of(1, 2)), CALLER));

        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
        verify(bookings, never()).createBooking(any(Booking.class));
    }

    @Test
    void createBooking_rejectsWhenOnlySomeSeatsAreHeldByCaller() {
        setupShowtimeAndSeats();
        when(seatHolds.findActiveSeatIdsByShowtimeAndUser(SHOWTIME, CALLER)).thenReturn(List.of(1));

        var ex = assertThrows(ResponseStatusException.class,
                () -> service.createBooking(request(CALLER, List.of(1, 2)), CALLER));

        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
        verify(bookings, never()).createBooking(any(Booking.class));
    }

    @Test
    void createBooking_rejectsEmptySeatList() {
        setupShowtimeAndSeats();

        var ex = assertThrows(ResponseStatusException.class,
                () -> service.createBooking(request(CALLER, List.of()), CALLER));

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
        verify(bookings, never()).createBooking(any(Booking.class));
    }

    @Test
    void holdDetail_ofAnotherUsersBooking_isNotFound() {
        when(bookings.findByBookingCode("BK-1")).thenReturn(booking(OTHER_USER));

        var ex = assertThrows(ResponseStatusException.class,
                () -> service.getBookingHoldDetail("BK-1", CALLER));

        assertEquals(HttpStatus.NOT_FOUND, ex.getStatusCode());
    }

    @Test
    void holdDetail_ofWalkInBookingWithoutOwner_isNotFound() {
        when(bookings.findByBookingCode("BK-1")).thenReturn(booking(null));

        var ex = assertThrows(ResponseStatusException.class,
                () -> service.getBookingHoldDetail("BK-1", CALLER));

        assertEquals(HttpStatus.NOT_FOUND, ex.getStatusCode());
    }

    @Test
    void holdDetail_ofMissingBooking_isNotFound() {
        var ex = assertThrows(ResponseStatusException.class,
                () -> service.getBookingHoldDetail("NOPE", CALLER));

        assertEquals(HttpStatus.NOT_FOUND, ex.getStatusCode());
    }

    @Test
    void holdDetail_ofOwnBooking_isReturned() {
        when(bookings.findByBookingCode("BK-1")).thenReturn(booking(CALLER));
        when(bookings.findBookingSeats(21)).thenReturn(List.of());

        var response = service.getBookingHoldDetail("BK-1", CALLER);

        assertEquals("BK-1", response.getBookingCode());
    }

    @Test
    void holdDetail_loadsSeatsAndExpirationsInBatch_notPerSeat() {
        when(bookings.findByBookingCode("BK-1")).thenReturn(booking(CALLER));
        BookingSeat bs1 = new BookingSeat();
        bs1.setSeatId(2);
        BookingSeat bs2 = new BookingSeat();
        bs2.setSeatId(1);
        when(bookings.findBookingSeats(21)).thenReturn(List.of(bs1, bs2));
        Seat a1 = new Seat();
        a1.setId(1);
        a1.setSeatCode("A1");
        Seat a2 = new Seat();
        a2.setId(2);
        a2.setSeatCode("A2");
        when(seats.findSeatsByShowtimeAndIds(SHOWTIME, List.of(2, 1))).thenReturn(List.of(a1, a2));
        java.time.LocalDateTime soon = java.time.LocalDateTime.now().plusMinutes(3);
        when(seatHolds.findHoldExpirations(SHOWTIME, List.of(2, 1)))
                .thenReturn(java.util.Map.of(1, soon.plusMinutes(5), 2, soon));

        var response = service.getBookingHoldDetail("BK-1", CALLER);

        assertEquals("A2, A1", response.getSeatCodes());
        assertEquals(soon, response.getHoldExpiresAt());
        verify(seatHolds).findHoldExpirations(SHOWTIME, List.of(2, 1));
    }

    private static BookingCreateRequest request(int bodyUserId, List<Integer> seatIds) {
        BookingCreateRequest request = new BookingCreateRequest();
        request.setUserId(bodyUserId);
        request.setShowtimeId(SHOWTIME);
        request.setSeatIds(seatIds);
        request.setPaymentMethod("CASH");
        return request;
    }

    private static Booking booking(Integer ownerId) {
        Booking booking = new Booking();
        booking.setId(21);
        booking.setBookingCode("BK-1");
        booking.setUserId(ownerId);
        booking.setShowtimeId(SHOWTIME);
        booking.setTotalPrice(new BigDecimal("100000"));
        booking.setPaymentStatus(Booking.PaymentStatus.PENDING);
        return booking;
    }

    private void setupShowtimeAndSeats() {
        Showtime showtime = new Showtime();
        showtime.setStartTime(LocalDateTime.now().plusDays(1));
        showtime.setBasePrice(new BigDecimal("100000"));
        when(showtimes.findBookableById(SHOWTIME)).thenReturn(showtime);
        Seat a1 = seat(1, "A1");
        Seat a2 = seat(2, "A2");
        when(seats.findSeatsByShowtimeAndIds(SHOWTIME, List.of(1, 2))).thenReturn(List.of(a1, a2));
        when(bookings.findBookedSeatIdsByShowtime(SHOWTIME)).thenReturn(List.of());
        when(bookings.findActivePriceAdjustments()).thenReturn(List.of());
    }

    private static Seat seat(int id, String code) {
        Seat seat = new Seat();
        seat.setId(id);
        seat.setSeatCode(code);
        seat.setSeatType(Seat.SeatType.STANDARD);
        return seat;
    }
}

package com.cinezo.service.booking;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoMoreInteractions;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import org.junit.jupiter.api.Test;

import com.cinezo.dtos.booking.BookingCalculateRequest;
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
import com.cinezo.service.payment.PaymentService;
import com.cinezo.service.media.PublicMediaUrl;

class BookingQueryTest {

    @Test
    void checksRequestedSeatsWithTwoBulkQueries() {
        BookingRepository bookings = mock(BookingRepository.class);
        ShowtimeRepository showtimes = mock(ShowtimeRepository.class);
        SeatRepository seats = mock(SeatRepository.class);
        Showtime showtime = new Showtime();
        showtime.setStartTime(LocalDateTime.now().plusDays(1));
        showtime.setBasePrice(BigDecimal.TEN);
        Seat first = new Seat();
        first.setId(1);
        first.setSeatType(Seat.SeatType.STANDARD);
        Seat second = new Seat();
        second.setId(2);
        second.setSeatCode("A2");
        when(showtimes.findBookableById(10)).thenReturn(showtime);
        when(seats.findSeatsByShowtimeAndIds(10, List.of(1, 2))).thenReturn(List.of(first, second));
        when(bookings.findBookedSeatIdsByShowtime(10)).thenReturn(List.of(2));
        when(bookings.findActivePriceAdjustments()).thenReturn(List.of());
        BookingCalculateRequest request = new BookingCalculateRequest();
        request.setShowtimeId(10);
        request.setSeatIds(List.of(1, 2));
        BookingService service = new BookingService(bookings, showtimes, seats,
                mock(ComboRepository.class), mock(VoucherRepository.class), mock(MovieRepository.class),
                mock(RoomRepository.class), mock(CinemaRepository.class), mock(ProductRepository.class),
                mock(PaymentService.class), mock(EmailService.class), mock(UserRepository.class),
                mock(SeatHoldRepository.class), new PublicMediaUrl("/media"));

        RuntimeException error = assertThrows(RuntimeException.class, () -> service.calculateBooking(request));

        assertEquals("Seat already booked: A2", error.getMessage());
        verify(seats).findSeatsByShowtimeAndIds(10, List.of(1, 2));
        verify(bookings).findBookedSeatIdsByShowtime(10);
        verifyNoMoreInteractions(seats);
    }
}

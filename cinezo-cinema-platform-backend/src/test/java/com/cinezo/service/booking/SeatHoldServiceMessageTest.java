package com.cinezo.service.booking;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.util.List;

import org.junit.jupiter.api.Test;

import com.cinezo.repositories.booking.BookingSeatRepository;
import com.cinezo.repositories.booking.SeatHoldRepository;
import com.cinezo.repositories.showtime.ShowtimeRepository;

class SeatHoldServiceMessageTest {
    private final SeatHoldRepository seatHolds = mock(SeatHoldRepository.class);
    private final BookingSeatRepository bookingSeats = mock(BookingSeatRepository.class);
    private final ShowtimeRepository showtimes = mock(ShowtimeRepository.class);
    private final SeatHoldService service = new SeatHoldService(seatHolds, bookingSeats, showtimes);

    @Test
    void successfulHold_returnsVietnameseMessage() {
        when(showtimes.isBookable(10)).thenReturn(true);
        when(seatHolds.holdSeat(eq(10), eq(21), eq(5), anyString(), any())).thenReturn(true);

        var result = service.holdSeats(10, List.of(21), 5);

        assertTrue(result.isSuccess());
        assertEquals("Đã giữ ghế thành công.", result.getMessage());
    }

    @Test
    void unavailableSeat_returnsActionableVietnameseMessage() {
        when(showtimes.isBookable(10)).thenReturn(true);
        when(bookingSeats.isSeatSold(10, 21)).thenReturn(true);

        var result = service.holdSeats(10, List.of(21), 5);

        assertEquals(false, result.isSuccess());
        assertEquals("Các ghế bạn chọn không còn trống. Vui lòng chọn ghế khác.", result.getMessage());
    }
}

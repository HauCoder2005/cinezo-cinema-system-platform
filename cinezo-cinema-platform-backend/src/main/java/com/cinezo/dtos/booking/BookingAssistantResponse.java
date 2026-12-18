package com.cinezo.dtos.booking;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record BookingAssistantResponse(String bookingCode, String status, String paymentStatus,
        String movieTitle, int cinemaId, String cinemaName, String roomName, LocalDateTime startTime,
        List<String> seats, List<Concession> combos, BigDecimal totalPrice,
        LocalDateTime createdAt, String maskedCustomerName) {
    public record Concession(String name, int quantity, BigDecimal price) {}
}

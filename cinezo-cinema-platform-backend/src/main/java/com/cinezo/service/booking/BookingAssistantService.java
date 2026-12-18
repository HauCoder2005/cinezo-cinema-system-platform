package com.cinezo.service.booking;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.cinezo.dtos.booking.BookingAssistantResponse;
import com.cinezo.repositories.booking.BookingAssistantRepository;
import com.cinezo.security.AuthUserPrincipal;

@Service
public class BookingAssistantService {
    private final BookingAssistantRepository repository;

    public BookingAssistantService(BookingAssistantRepository repository) { this.repository = repository; }

    @Transactional(readOnly = true)
    public BookingAssistantResponse getByCode(Authentication authentication, String code) {
        if (authentication == null || !(authentication.getPrincipal() instanceof AuthUserPrincipal principal)) {
            throw new AccessDeniedException("Không có quyền tra cứu đơn");
        }
        if (principal.role() == null) throw new AccessDeniedException("Không có quyền tra cứu đơn");
        Integer cinemaId;
        switch (principal.role()) {
            case "ADMIN" -> cinemaId = null;
            case "MANAGER", "STAFF" -> {
                cinemaId = principal.cinemaId();
                if (cinemaId == null) throw notFound();
            }
            default -> throw new AccessDeniedException("Không có quyền tra cứu đơn");
        }
        var row = repository.findByCode(code, cinemaId);
        if (row == null || (cinemaId != null && row.cinemaId() != cinemaId)) throw notFound();
        return new BookingAssistantResponse(row.bookingCode(), row.paymentStatus(), row.paymentStatus(),
                row.movieTitle(), row.cinemaId(), row.cinemaName(), row.roomName(), row.startTime(),
                repository.findSeats(row.bookingId()), repository.findConcessions(row.bookingId()),
                row.totalPrice(), row.createdAt(), maskName(row.customerName()));
    }

    private ResponseStatusException notFound() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "Booking not found");
    }

    private String maskName(String name) {
        if (name == null || name.isBlank()) return null;
        String[] words = name.strip().split("\\s+");
        StringBuilder masked = new StringBuilder();
        for (int i = 0; i < words.length; i++) {
            if (i > 0) masked.append(' ');
            String word = words[i];
            int keep = i == 0 && words.length > 1 ? Math.min(2, word.codePointCount(0, word.length())) : 1;
            masked.append(word, 0, word.offsetByCodePoints(0, keep));
            if (words.length == 1 || i < words.length - 1) masked.append(i == 0 ? "***" : "**");
        }
        return masked.toString();
    }
}

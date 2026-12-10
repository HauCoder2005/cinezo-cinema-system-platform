package com.cinezo.service.showtime;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeParseException;
import java.time.format.TextStyle; // Add
import java.util.ArrayList;
import java.util.List;
import java.util.Locale; // Add
import java.util.Map;
import java.util.TreeMap; // Add
import java.util.Set; // Add
import java.util.HashSet; // Add

import org.springframework.stereotype.Service;

import com.cinezo.dtos.movies.MovieWithShowtimesDtos;
import com.cinezo.dtos.booking.seat.SeatDTO;
import com.cinezo.dtos.booking.seat.SeatRowDTO;
import com.cinezo.dtos.showtime.MovieShowtimeGroupDtos;
import com.cinezo.dtos.showtime.ShowtimePublicDtos;
import com.cinezo.dtos.showtime.ShowtimeSeatResponseDTO;
import com.cinezo.models.PriceAdjustment; // Add
import com.cinezo.models.Seat;
import com.cinezo.repositories.booking.BookingRepository; // Add
import com.cinezo.repositories.cinema.SeatRepository;
import com.cinezo.repositories.showtime.ShowtimeRepository;
import com.cinezo.repositories.booking.SeatHoldRepository;
import com.cinezo.service.media.PublicMediaUrl;

@Service
public class ShowtimeService {
    private final ShowtimeRepository stRepo;
    private final SeatRepository seatRepo;
    private final SeatHoldRepository seatHoldRepo;
    private final BookingRepository bookingRepository;
    private final PublicMediaUrl publicMediaUrl;

    public ShowtimeService(ShowtimeRepository stRepo,
            SeatRepository seatRepo,
            SeatHoldRepository seatHoldRepo,
            BookingRepository bookingRepository,
            PublicMediaUrl publicMediaUrl) {
        this.stRepo = stRepo;
        this.seatRepo = seatRepo;
        this.seatHoldRepo = seatHoldRepo;
        this.bookingRepository = bookingRepository;
        this.publicMediaUrl = publicMediaUrl;
    }

    public List<MovieShowtimeGroupDtos> getShowtimesGroupedByMovie(int cinemaId, Integer movieId, String dateStr) {
        LocalDate date = parseAndValidate(cinemaId, movieId, dateStr);
        return withPublicCovers(stRepo.getShowtimesPublicGrouped(cinemaId, movieId, date));
    }

    public List<MovieShowtimeGroupDtos> getShowtimesGroupedByMovie(int cinemaId, Integer movieId, LocalDate date) {
        validate(cinemaId, movieId, date);
        return withPublicCovers(stRepo.getShowtimesPublicGrouped(cinemaId, movieId, date));
    }

    private List<MovieShowtimeGroupDtos> withPublicCovers(List<MovieShowtimeGroupDtos> groups) {
        for (MovieShowtimeGroupDtos group : groups) {
            group.setCoverUrl(publicMediaUrl.resolve(group.getCoverUrl()));
        }
        return groups;
    }

    private LocalDate parseAndValidate(int cinemaId, Integer movieId, String dateStr) {
        if (dateStr == null || dateStr.isBlank()) {
            throw new IllegalArgumentException("date is required (yyyy-MM-dd).");
        }

        LocalDate date;
        try {
            date = LocalDate.parse(dateStr.trim());
        } catch (DateTimeParseException e) {
            throw new IllegalArgumentException("date invalid. Expected format: yyyy-MM-dd.");
        }

        validate(cinemaId, movieId, date);
        return date;
    }

    public List<MovieWithShowtimesDtos> getCinemasWithShowtimesByMovieId(int movieId) {
        // delegate to new overload without cinema filter
        return getCinemasWithShowtimesByMovieId(movieId, null);
    }

    public List<MovieWithShowtimesDtos> getCinemasWithShowtimesByMovieId(int movieId, Integer cinemaId) {
        if (movieId <= 0) {
            throw new IllegalArgumentException("movieId must be > 0");
        }
        List<MovieWithShowtimesDtos> cinemas = stRepo.getCinemasWithShowtimesByMovieId(movieId, cinemaId);
        for (MovieWithShowtimesDtos cinema : cinemas) {
            cinema.setPosterUrl(publicMediaUrl.resolve(cinema.getPosterUrl()));
        }
        return cinemas;
    }

    private void validate(int cinemaId, Integer movieId, LocalDate date) {
        if (cinemaId <= 0) {
            throw new IllegalArgumentException("cinemaId invalid.");
        }
        if (date == null) {
            throw new IllegalArgumentException("date is required (yyyy-MM-dd).");
        }
        if (movieId != null && movieId <= 0) {
            throw new IllegalArgumentException("movieId invalid.");
        }
    }

    public ShowtimeSeatResponseDTO getSeatMap(int showtimeId) {

        // 1. Lấy cinema name
        String cinemaName = stRepo.getCinemaNameByShowtime(showtimeId);

        if (cinemaName == null) {
            throw new IllegalArgumentException("Showtime not found");
        }

        // 2. Lấy thông tin showtime để có basePrice
        Map<String, Object> showtimeInfo = stRepo.getShowtimeDetails(showtimeId);
        if (showtimeInfo == null) {
            throw new IllegalArgumentException("Showtime details not found");
        }

        // Lấy basePrice từ showtime
        java.math.BigDecimal basePrice = java.math.BigDecimal.ZERO;
        Object basePriceObj = showtimeInfo.get("base_price");
        if (basePriceObj != null) {
            if (basePriceObj instanceof java.math.BigDecimal) {
                basePrice = (java.math.BigDecimal) basePriceObj;
            } else {
                try {
                    basePrice = new java.math.BigDecimal(basePriceObj.toString());
                } catch (NumberFormatException e) {
                    // Fallback to 0 if parsing fails
                }
            }
        }
        
        // --- START NEW LOGIC: Calculate dynamic price based on PriceAdjustment ---
        Object startTimeObj = showtimeInfo.get("start_time");
        LocalDateTime startTime = null;
        if (startTimeObj != null) {
             if (startTimeObj instanceof java.sql.Timestamp) {
                 startTime = ((java.sql.Timestamp) startTimeObj).toLocalDateTime();
             } else if (startTimeObj instanceof LocalDateTime) {
                 startTime = (LocalDateTime) startTimeObj;
             }
        }


        // 3. Lấy roomId
        int roomId = seatRepo.getRoomIdByShowtime(showtimeId);
        // 4. Lấy ghế
        List<Seat> seats = seatRepo.getSeatsByRoomId(roomId);

        // 5. Lấy ghế đã đặt
        Map<Integer, String> booked = seatRepo.getBookedSeats(showtimeId);

        // 5.1 Lấy ghế đang được hold (active holds)
        List<Integer> heldSeatIds = new ArrayList<>();
        try {
            heldSeatIds = seatHoldRepo.findActiveSeatIdsByShowtime(showtimeId);
        } catch (Exception ex) {
            // If hold fetch fails, ignore and proceed (seats will be shown as available)
        }

        // 6. Build response
        ShowtimeSeatResponseDTO res = new ShowtimeSeatResponseDTO();

        res.setShowtimeId(showtimeId);

        // SET CINEMA NAME
        res.setCinemaName(cinemaName);

        // --- APPLY ADJUSTMENT LOGIC HERE AFTER DATA IS READY ---
        PriceAdjustment activeAdjustment = null;
        if (startTime != null) {
            List<PriceAdjustment> adjustments = bookingRepository.findActivePriceAdjustments();
            LocalDate showtimeDate = startTime.toLocalDate();
            String dayName = showtimeDate.getDayOfWeek().getDisplayName(TextStyle.SHORT, Locale.ENGLISH);
            
            for (PriceAdjustment adj : adjustments) {
                boolean match = false;
                
                // 1. Check Date Range
                if (adj.getStartDate() != null && adj.getEndDate() != null) {
                    if (!showtimeDate.isBefore(adj.getStartDate()) && !showtimeDate.isAfter(adj.getEndDate())) {
                        match = true;
                    }
                }
                // 2. Check Days of Week
                else if (adj.getApplyOnDays() != null) {
                    String[] days = adj.getApplyOnDays().split(",");
                    for (String d : days) {
                        if (d.trim().equalsIgnoreCase(dayName)) {
                            match = true;
                            break;
                        }
                    }
                }
                
                if (match) {
                    activeAdjustment = adj;
                    break;
                }
            }
        }
        // ----------------------------------------------------

        // --- SET ADDITIONAL MOVIE / SHOWTIME DATA ---
        try {
            // showtimeInfo đã được lấy ở trên
            if (showtimeInfo != null) {
                res.setMovieTitle((String) showtimeInfo.get("movie_title"));

                Object posterObj = showtimeInfo.get("poster_url");
                res.setMoviePosterUrl(publicMediaUrl.resolve(posterObj == null ? null : posterObj.toString()));

                res.setGenre((String) showtimeInfo.get("genre"));

                Object durObj = showtimeInfo.get("duration_minutes");
                if (durObj != null) {
                    if (durObj instanceof Number) {
                        res.setDuration(((Number) durObj).intValue());
                    } else {
                        try {
                            res.setDuration(Integer.parseInt(durObj.toString()));
                        } catch (NumberFormatException ex) {
                            // Giữ giá trị mặc định 0 nếu thời lượng không đúng định dạng số
                        }
                    }
                }

                res.setRoomName((String) showtimeInfo.get("room_name"));
                res.setFullAddress((String) showtimeInfo.get("address"));

                Object stObj = showtimeInfo.get("start_time");
                if (stObj != null) {
                    if (stObj instanceof java.sql.Timestamp) {
                        res.setStartTime(((java.sql.Timestamp) stObj).toLocalDateTime());
                    } else if (stObj instanceof LocalDateTime) {
                        res.setStartTime((LocalDateTime) stObj);
                    }
                }
            }
        } catch (Exception ex) {
            // If details fetch fails, continue returning seat map but log? For now, rethrow
            // to surface error
            throw new RuntimeException("Failed to fetch showtime details for id: " + showtimeId, ex);
        }

        // Pass heldSeatIds và basePrice so held seats are shown as HELD instead of
        // AVAILABLE
        res.setRows(
                buildSeatRows(seats, booked, heldSeatIds, basePrice, activeAdjustment));

        return res;
    }

    /**
     * Group ghế theo hàng (A,B,C...)
     */
    private List<SeatRowDTO> buildSeatRows(
            List<Seat> seats,
            Map<Integer, String> booked,
            List<Integer> heldSeatIds,
            java.math.BigDecimal basePrice,
            PriceAdjustment adj) {

        // TreeMap → auto sort theo A,B,C
        Map<String, List<SeatDTO>> map = new TreeMap<>();

        for (Seat s : seats) {

            String code = s.getSeatCode(); // VD: A12

            String row = code.substring(0, 1); // A
            String num = code.substring(1); // 12

            SeatDTO dto = new SeatDTO();

            dto.setId(s.getId());
            dto.setCode(code);
            dto.setRow(row);
            dto.setNumber(num);
            dto.setType(s.getSeatType().name());

            if (booked.containsKey(s.getId())) {

                String st = booked.get(s.getId());

                if ("PAID".equals(st)) {
                    dto.setStatus("SOLD");
                } else {
                    dto.setStatus("BOOKED");
                }

            } else if (heldSeatIds != null && !heldSeatIds.isEmpty() && heldSeatIds.contains(s.getId())) {
                // Seat is currently held (not booked)
                dto.setStatus("HELD");
            } else {
                dto.setStatus("AVAILABLE");
            }

            // Tính giá = basePrice + extraPrice
            java.math.BigDecimal totalPrice = basePrice;
            if (s.getExtraPrice() != null) {
                totalPrice = totalPrice.add(s.getExtraPrice());
            }
            
            // Apply Price Adjustment on the TOTAL (Base + Extra)
            if (adj != null) {
                if (adj.getAdjustmentType() == PriceAdjustment.AdjustmentType.PERCENT) {
                    java.math.BigDecimal increase = totalPrice.multiply(adj.getValue())
                            .divide(new java.math.BigDecimal(100));
                    totalPrice = totalPrice.add(increase);
                } else {
                    // AMOUNT
                    totalPrice = totalPrice.add(adj.getValue());
                }
            }

            long price = totalPrice.longValue();
            dto.setPrice(price);

            map.computeIfAbsent(row, k -> new ArrayList<>())
                    .add(dto);
        }

        for (List<SeatDTO> list : map.values()) {

            list.sort((a, b) -> {

                int n1 = Integer.parseInt(a.getNumber());
                int n2 = Integer.parseInt(b.getNumber());

                return Integer.compare(n1, n2);
            });
        }

        List<SeatRowDTO> rows = new ArrayList<>();

        for (String row : map.keySet()) {

            SeatRowDTO r = new SeatRowDTO();

            r.setRowLabel(row);
            r.setSeats(map.get(row));

            rows.add(r);
        }

        return rows;
    }

}

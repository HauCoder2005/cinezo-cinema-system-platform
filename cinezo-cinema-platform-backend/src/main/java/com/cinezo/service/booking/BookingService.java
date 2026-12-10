package com.cinezo.service.booking;

import com.cinezo.service.mail.EmailService;
import com.cinezo.service.payment.PaymentService;


import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.TextStyle;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.cinezo.common.dtos.PageResponse;
import com.cinezo.dtos.booking.BookingCalculateRequest;
import com.cinezo.dtos.booking.BookingCalculateResponse;
import com.cinezo.dtos.booking.BookingCreateRequest;
import com.cinezo.dtos.booking.BookingCreateResponse;
import com.cinezo.dtos.booking.BookingDetailResponse;
import com.cinezo.dtos.booking.BookingHistoryResponse;
import com.cinezo.dtos.booking.BookingHoldDetailResponse;
import com.cinezo.dtos.booking.WalkInBookingRequest;
import com.cinezo.dtos.booking.WalkInBookingResponse;
import com.cinezo.models.Booking;
import com.cinezo.models.BookingConcession;
import com.cinezo.models.BookingSeat;
import com.cinezo.models.Cinema;
import com.cinezo.models.Combo;
import com.cinezo.models.Movie;
import com.cinezo.models.PriceAdjustment;
import com.cinezo.models.Product;
import com.cinezo.models.Room;
import com.cinezo.models.Seat;
import com.cinezo.models.Showtime;
import com.cinezo.models.User;
import com.cinezo.models.Voucher;
import com.cinezo.repositories.booking.BookingRepository;
import com.cinezo.repositories.cinema.CinemaRepository;
import com.cinezo.repositories.movies.MovieRepository;
import com.cinezo.repositories.cinema.RoomRepository;
import com.cinezo.repositories.booking.SeatHoldRepository;
import com.cinezo.repositories.cinema.SeatRepository;
import com.cinezo.repositories.showtime.ShowtimeRepository;
import com.cinezo.repositories.users.UserRepository;
import com.cinezo.repositories.concessions.ComboRepository;
import com.cinezo.repositories.concessions.ProductRepository;
import com.cinezo.repositories.pricing.VoucherRepository;
import com.cinezo.service.media.PublicMediaUrl;
import com.cinezo.service.pricing.VoucherPricing;
import com.cinezo.service.pricing.VoucherService;

/**
 * Service xử lý nghiệp vụ đặt vé: tính tiền, tạo booking online,
 * đặt vé tại quầy (walk-in), lịch sử booking và thông tin giữ ghế.
 *
 * Thư viện / thành phần chính được dùng:
 *
 * - {@link Service}: đánh dấu bean tầng business logic của Spring.
 * - {@link Transactional}: quản lý transaction DB; method ghi dùng
 *   @Transactional để commit/rollback tự động.
 * - {@link Logger} / {@link LoggerFactory} (SLF4J): ghi log theo dõi
 *   thanh toán và lỗi runtime.
 * - {@link BigDecimal}: tính tiền chính xác, tránh sai số float/double.
 * - {@link RoundingMode}: làm tròn tiền (HALF_UP) khi chia phần trăm.
 * - {@link LocalDate} / {@link LocalDateTime} / {@link Duration}:
 *   xử lý ngày suất chiếu, thời gian thanh toán, đếm ngược giữ ghế.
 * - {@link TextStyle} / {@link Locale}: lấy tên thứ trong tuần (Mon, Tue…)
 *   để khớp PriceAdjustment.applyOnDays.
 * - {@link ResponseStatusException} / {@link HttpStatus}: trả HTTP 404
 *   chuẩn Spring khi không tìm thấy booking.
 * - {@link ArrayList} / {@link List}: chứa chi tiết ghế, combo, product.
 */
@Service
public class BookingService {

    private static final Logger logger =
            LoggerFactory.getLogger(BookingService.class);

    private static final BigDecimal ONE_HUNDRED = new BigDecimal("100");

    private final BookingRepository bookingRepository;
    private final ShowtimeRepository showtimeRepository;
    private final SeatRepository seatRepository;
    private final ComboRepository comboRepository;
    private final VoucherRepository voucherRepository;
    private final MovieRepository movieRepository;
    private final RoomRepository roomRepository;
    private final CinemaRepository cinemaRepository;
    private final ProductRepository productRepository;
    private final PaymentService paymentService;
    private final EmailService emailService;
    private final UserRepository userRepository;
    private final SeatHoldRepository seatHoldRepository;
    private final PublicMediaUrl publicMediaUrl;

    /**
     * Constructor Injection: Spring tự inject toàn bộ dependency.
     * Cách này giúp class dễ test và không phụ thuộc field injection.
     */
    public BookingService(
            BookingRepository bookingRepository,
            ShowtimeRepository showtimeRepository,
            SeatRepository seatRepository,
            ComboRepository comboRepository,
            VoucherRepository voucherRepository,
            MovieRepository movieRepository,
            RoomRepository roomRepository,
            CinemaRepository cinemaRepository,
            ProductRepository productRepository,
            PaymentService paymentService,
            EmailService emailService,
            UserRepository userRepository,
            SeatHoldRepository seatHoldRepository,
            PublicMediaUrl publicMediaUrl
    ) {
        this.bookingRepository = bookingRepository;
        this.showtimeRepository = showtimeRepository;
        this.seatRepository = seatRepository;
        this.comboRepository = comboRepository;
        this.voucherRepository = voucherRepository;
        this.movieRepository = movieRepository;
        this.roomRepository = roomRepository;
        this.cinemaRepository = cinemaRepository;
        this.productRepository = productRepository;
        this.paymentService = paymentService;
        this.emailService = emailService;
        this.userRepository = userRepository;
        this.seatHoldRepository = seatHoldRepository;
        this.publicMediaUrl = publicMediaUrl;
    }

    /**
     * Tính tổng tiền booking trước khi tạo đơn.
     *
     * Bao gồm:
     * - Giá ghế (base + extra) và phụ thu PriceAdjustment
     * - Combo / sản phẩm (concessions)
     * - Giảm giá voucher (PERCENT hoặc FIXED)
     *
     * Dùng {@link BigDecimal} cho mọi phép tính tiền để đảm bảo độ chính xác.
     *
     * @param request thông tin suất chiếu, ghế, combo, product, voucher
     * @return breakdown chi tiết + tổng tiền cuối
     */
    public BookingCalculateResponse calculateBooking(BookingCalculateRequest request) {
        Showtime showtime = requireBookableShowtime(request.getShowtimeId());
        return calculateBooking(request, showtime);
    }

    private BookingCalculateResponse calculateBooking(BookingCalculateRequest request, Showtime showtime) {
        PriceAdjustment appliedAdjustment = findMatchingPriceAdjustment(showtime);

        SeatPriceResult seatPriceResult = calculateSeatPrices(
                request.getSeatIds(),
                request.getShowtimeId(),
                showtime,
                appliedAdjustment
        );

        ComboPriceResult comboPriceResult = calculateComboPrices(request.getCombos());
        ProductPriceResult productPriceResult = calculateProductPrices(request.getProducts());

        BigDecimal holidaySurcharge = BigDecimal.ZERO;
        BigDecimal subtotal = seatPriceResult.totalSeatsPrice()
                .add(comboPriceResult.totalPrice())
                .add(productPriceResult.totalPrice())
                .add(holidaySurcharge);

        VoucherDiscountResult voucherResult = calculateVoucherDiscount(
                request.getVoucherCode(),
                subtotal
        );

        BigDecimal totalPrice = subtotal.subtract(voucherResult.discountAmount());
        if (totalPrice.compareTo(BigDecimal.ZERO) < 0) {
            totalPrice = BigDecimal.ZERO;
        }

        BookingCalculateResponse.PriceBreakdown breakdown =
                new BookingCalculateResponse.PriceBreakdown();
        breakdown.setSeats(seatPriceResult.seatDetails());
        breakdown.setCombos(comboPriceResult.comboDetails());
        breakdown.setProducts(productPriceResult.productDetails());

        BookingCalculateResponse response = new BookingCalculateResponse();
        response.setBasePrice(seatPriceResult.basePrice());
        response.setSeatExtraPrice(seatPriceResult.seatExtraPrice());
        response.setComboPrice(comboPriceResult.totalPrice());
        response.setProductPrice(productPriceResult.totalPrice());
        response.setHolidaySurcharge(holidaySurcharge);
        response.setSubtotal(subtotal);
        response.setDiscountAmount(voucherResult.discountAmount());
        response.setTotalPrice(totalPrice);
        response.setVoucherCode(voucherResult.voucherCode());
        response.setBreakdown(breakdown);

        return response;
    }

    /**
     * Tạo booking online ở trạng thái chờ thanh toán (PENDING).
     *
     * Quy trình:
     * 1. Kiểm tra suất chiếu còn book được
     * 2. Kiểm tra ghế chưa bị đặt
     * 3. Tính tiền qua calculateBooking
     * 4. Lưu booking + booking_seat + booking_concession
     * 5. Nếu không phải CASH: tạo URL thanh toán qua PaymentService
     *
     * @Transactional đảm bảo toàn bộ bước ghi DB nằm trong một transaction.
     */
    @Transactional
    public BookingCreateResponse createBooking(BookingCreateRequest request, int userId) {
        Showtime showtime = requireBookableShowtime(request.getShowtimeId());
        requireSeatsHeldBy(request.getShowtimeId(), request.getSeatIds(), userId);
        BookingCalculateRequest calculateRequest = buildCalculateRequest(
                request.getShowtimeId(),
                request.getSeatIds(),
                mapCreateCombos(request.getCombos()),
                mapCreateProducts(request.getProducts()),
                request.getVoucherCode()
        );

        BookingCalculateResponse calculation = calculateBooking(calculateRequest, showtime);

        Booking booking = new Booking();
        booking.setBookingCode(bookingRepository.generateBookingCode());
        booking.setUserId(userId);
        booking.setShowtimeId(request.getShowtimeId());
        booking.setTotalPrice(calculation.getTotalPrice());
        booking.setDiscountAmount(calculation.getDiscountAmount());
        booking.setPaymentStatus(Booking.PaymentStatus.PENDING);
        applyPaymentMethod(booking, request.getPaymentMethod());
        applyVoucherId(booking, request.getVoucherCode());

        int bookingId = bookingRepository.createBooking(booking);
        booking.setId(bookingId);

        saveBookingSeats(bookingId, booking.getBookingCode(), calculation);
        saveBookingCombos(bookingId, calculation.getBreakdown().getCombos());
        saveBookingProducts(bookingId, calculation.getBreakdown().getProducts());

        BookingCreateResponse response = new BookingCreateResponse();
        response.setBookingId(bookingId);
        response.setBookingCode(booking.getBookingCode());
        response.setUserId(booking.getUserId());
        response.setShowtimeId(booking.getShowtimeId());
        response.setTotalPrice(booking.getTotalPrice());
        response.setDiscountAmount(booking.getDiscountAmount());
        response.setPaymentStatus(booking.getPaymentStatus().name());
        response.setPaymentMethod(
                booking.getPaymentMethod() != null
                        ? booking.getPaymentMethod().name()
                        : null
        );
        response.setCreatedAt(booking.getCreatedAt());
        response.setMessage("Đã tạo đơn đặt vé. Vui lòng hoàn tất thanh toán.");

        if (
                booking.getPaymentMethod() != null
                        && booking.getPaymentMethod() != Booking.PaymentMethod.CASH
        ) {
            String paymentUrl = createPaymentUrl(
                    booking,
                    booking.getPaymentMethod().name(),
                    request.getBankCode()
            );
            response.setPaymentUrl(paymentUrl);
        }

        return response;
    }

    /**
     * Tạo mã vé ghép từ mã booking và mã ghế.
     * Ví dụ: BK20260301-A5
     */
    private String generateTicketCode(String bookingCode, String seatCode) {
        return bookingCode + "-" + seatCode;
    }

    /**
     * Lấy lịch sử booking của user (có lọc ngày, trạng thái, tên phim, phân trang).
     *
     * LocalDate.parse: chuyển chuỗi yyyy-MM-dd thành LocalDate để so sánh khoảng ngày.
     */
    public PageResponse<BookingHistoryResponse> getMyBookingHistory(
            int userId,
            String startDate,
            String endDate,
            Booking.PaymentStatus status,
            String movieTitle,
            int page,
            int perPage
    ) {
        if (page < 1) {
            page = 1;
        }
        if (perPage < 1) {
            perPage = 10;
        }

        if (
                startDate != null
                        && !startDate.isBlank()
                        && endDate != null
                        && !endDate.isBlank()
        ) {
            LocalDate start = LocalDate.parse(startDate);
            LocalDate end = LocalDate.parse(endDate);
            if (start.isAfter(end)) {
                throw new RuntimeException("Ngày bắt đầu phải trước ngày kết thúc!");
            }
        }

        PageResponse<BookingHistoryResponse> result = bookingRepository.searchBookings(
                userId,
                startDate,
                endDate,
                status,
                movieTitle,
                page,
                perPage
        );
        for (BookingHistoryResponse item : result.getData()) {
            item.setPosterUrl(publicMediaUrl.resolve(item.getPosterUrl()));
        }
        return result;
    }

    /**
     * Lấy chi tiết booking của user theo mã booking.
     * Dùng ResponseStatusException + HttpStatus.NOT_FOUND để trả HTTP 404 chuẩn.
     */
    public BookingDetailResponse getMyBookingByCode(int userId, String code) {
        var response = bookingRepository.getMyBookingByCode(userId, code);

        if (response == null || response.getData() == null) {
            String message = response != null && response.getMessage() != null
                    ? response.getMessage()
                    : "Booking not found";
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, message);
        }

        return withPublicPoster(response.getData());
    }

    /**
     * Lấy chi tiết booking theo mã (dành cho admin, không lọc theo user).
     */
    public BookingDetailResponse getBookingByCodeAdmin(String code) {
        var response = bookingRepository.getBookingByCodeAdmin(code);

        if (response == null || response.getData() == null) {
            String message = response != null && response.getMessage() != null
                    ? response.getMessage()
                    : "Booking not found";
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, message);
        }

        return withPublicPoster(response.getData());
    }

    public record PaymentReturnBooking(String bookingCode, BookingDetailResponse detail) {}

    /** Read model for payment return pages; persistence stays in the booking service. */
    public PaymentReturnBooking findPaymentReturnBooking(int bookingId) {
        var booking = bookingRepository.findById(bookingId);
        if (booking == null) {
            return null;
        }
        String code = booking.getBookingCode();
        var response = bookingRepository.getBookingByCodeAdmin(code);
        return new PaymentReturnBooking(code, response == null ? null : withPublicPoster(response.getData()));
    }

    private BookingDetailResponse withPublicPoster(BookingDetailResponse detail) {
        if (detail != null) detail.setPosterUrl(publicMediaUrl.resolve(detail.getPosterUrl()));
        return detail;
    }

    /**
     * Tạo booking walk-in tại quầy cho khách vãng lai.
     *
     * - Chỉ cho phép CASH hoặc MOMO.
     * - CASH: đánh dấu PAID ngay + ghi paidAt.
     * - MOMO: PENDING và tạo URL thanh toán.
     * - userId = null, createdByStaffId = nhân viên thao tác.
     *
     * @param request dữ liệu đặt vé tại quầy
     * @param actor   nhân viên đang thao tác (User đã đăng nhập)
     */
    @Transactional
    public WalkInBookingResponse createWalkInBooking(
            WalkInBookingRequest request,
            User actor
    ) {
        if (
                !"CASH".equals(request.getPaymentMethod())
                        && !"MOMO".equals(request.getPaymentMethod())
        ) {
            throw new RuntimeException(
                    "Walk-in customers can only use CASH or MOMO payment methods"
            );
        }

        Showtime showtime = requireBookableShowtime(request.getShowtimeId());
        BookingCalculateRequest calculateRequest = buildCalculateRequest(
                request.getShowtimeId(),
                request.getSeatIds(),
                mapWalkInCombos(request.getCombos()),
                mapWalkInProducts(request.getProducts()),
                request.getVoucherCode()
        );

        BookingCalculateResponse calculation = calculateBooking(calculateRequest, showtime);

        Booking booking = new Booking();
        booking.setBookingCode(bookingRepository.generateBookingCode());
        booking.setUserId(null);
        booking.setCreatedByStaffId(actor.getId());
        booking.setShowtimeId(request.getShowtimeId());
        booking.setTotalPrice(calculation.getTotalPrice());
        booking.setDiscountAmount(calculation.getDiscountAmount());
        booking.setPaymentMethod(Booking.PaymentMethod.valueOf(request.getPaymentMethod()));

        if ("CASH".equals(request.getPaymentMethod())) {
            booking.setPaymentStatus(Booking.PaymentStatus.PAID);
            booking.setPaidAt(LocalDateTime.now());
        } else {
            booking.setPaymentStatus(Booking.PaymentStatus.PENDING);
        }

        applyVoucherId(booking, request.getVoucherCode());

        int bookingId = bookingRepository.createBooking(booking);
        booking.setId(bookingId);

        List<WalkInBookingResponse.SeatInfo> seatInfos = new ArrayList<>();
        for (BookingCalculateResponse.PriceBreakdown.SeatDetail seatDetail
                : calculation.getBreakdown().getSeats()) {
            saveOneBookingSeat(bookingId, booking.getBookingCode(), seatDetail);
            seatInfos.add(new WalkInBookingResponse.SeatInfo(
                    seatDetail.getSeatId(),
                    seatDetail.getSeatCode(),
                    seatDetail.getSeatType(),
                    seatDetail.getTotalPrice()
            ));
        }

        List<WalkInBookingResponse.ComboInfo> comboInfos =
                saveWalkInCombos(bookingId, calculation.getBreakdown().getCombos());
        List<WalkInBookingResponse.ProductInfo> productInfos =
                saveBookingProducts(bookingId, calculation.getBreakdown().getProducts());

        WalkInBookingResponse response = new WalkInBookingResponse();
        response.setBookingId(bookingId);
        response.setBookingCode(booking.getBookingCode());
        response.setShowtimeId(booking.getShowtimeId());
        response.setMovieTitle(resolveMovieTitle(showtime.getMovieId()));
        response.setCinemaName(resolveCinemaName(showtime.getRoomId()));
        response.setRoomName(resolveRoomName(showtime.getRoomId()));
        response.setShowtime(showtime.getStartTime());
        response.setSeats(seatInfos);
        response.setCombos(comboInfos);
        response.setProducts(productInfos);
        response.setVoucherCode(request.getVoucherCode());
        response.setDiscountAmount(booking.getDiscountAmount());
        response.setTotalPrice(booking.getTotalPrice());
        response.setPaymentMethod(request.getPaymentMethod());
        response.setPaymentStatus(booking.getPaymentStatus().name());
        response.setCreatedAt(booking.getCreatedAt());
        response.setCreatedByStaffId(actor.getId());
        response.setCreatedByStaffName(actor.getFullName());

        if ("MOMO".equalsIgnoreCase(request.getPaymentMethod())) {
            String paymentUrl = createPaymentUrl(booking, "MOMO", null);
            response.setPaymentUrl(paymentUrl);
            logger.info("Đã tạo URL thanh toán MoMo cho booking tại quầy {}", bookingId);
        }

        logger.info(
                "Walk-in booking created successfully: {} by user: {}",
                booking.getBookingCode(),
                actor.getId()
        );

        return response;
    }

    /**
     * Lấy thông tin giữ ghế và số giây còn lại trước khi hết hạn hold.
     *
     * Duration.between: tính khoảng thời gian giữa now và expiresAt (giây).
     * SeatHoldRepository: lưu thời điểm hết hạn giữ ghế theo showtime + seat.
     */
    public BookingHoldDetailResponse getBookingHoldDetail(String bookingCode, int userId) {
        Booking booking = bookingRepository.findByBookingCode(bookingCode);
        // Same 404 for "missing" and "not yours" so booking codes cannot be probed.
        if (booking == null || booking.getUserId() == null || booking.getUserId() != userId) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Booking not found");
        }

        BookingHoldDetailResponse response = new BookingHoldDetailResponse();
        response.setBookingId(booking.getId());
        response.setBookingCode(booking.getBookingCode());
        response.setTotalPrice(booking.getTotalPrice());
        response.setPaymentStatus(booking.getPaymentStatus().name());

        fillShowtimeMeta(response, booking.getShowtimeId());

        List<BookingSeat> bookingSeats =
                bookingRepository.findBookingSeats(booking.getId());

        List<Integer> seatIds = bookingSeats.stream().map(BookingSeat::getSeatId).toList();
        Map<Integer, Seat> seatsById = new HashMap<>();
        for (Seat seat : seatRepository.findSeatsByShowtimeAndIds(booking.getShowtimeId(), seatIds)) {
            seatsById.put(seat.getId(), seat);
        }
        Map<Integer, LocalDateTime> expirations =
                seatHoldRepository.findHoldExpirations(booking.getShowtimeId(), seatIds);

        List<String> seatCodes = new ArrayList<>();
        LocalDateTime minExpiresAt = null;

        for (Integer seatId : seatIds) {
            Seat seat = seatsById.get(seatId);
            if (seat == null) {
                continue;
            }

            seatCodes.add(seat.getSeatCode());

            LocalDateTime expiresAt = expirations.get(seatId);
            if (expiresAt != null
                    && (minExpiresAt == null || expiresAt.isBefore(minExpiresAt))) {
                minExpiresAt = expiresAt;
            }
        }

        response.setSeatCodes(String.join(", ", seatCodes));

        if (minExpiresAt != null) {
            response.setHoldExpiresAt(minExpiresAt);
            long remaining = Duration.between(LocalDateTime.now(), minExpiresAt).getSeconds();
            response.setRemainingSeconds(remaining > 0 ? remaining : 0);
        } else {
            response.setRemainingSeconds(0);
        }

        return response;
    }

    /**
     * Lấy suất chiếu còn book được; ném lỗi nếu không khả dụng.
     */
    private Showtime requireBookableShowtime(int showtimeId) {
        Showtime showtime = showtimeRepository.findBookableById(showtimeId);
        if (showtime == null) {
            throw new RuntimeException("Showtime không khả dụng");
        }
        return showtime;
    }

    /**
     * Khách chỉ được tạo booking cho ghế mà chính họ đang giữ (hold còn hạn).
     * seat_hold chỉ cho một user giữ một ghế tại một thời điểm, nên kiểm tra này
     * ngăn việc đặt ghế người khác đang giữ hoặc đặt ghế chưa từng giữ.
     */
    private void requireSeatsHeldBy(int showtimeId, List<Integer> seatIds, int userId) {
        if (seatIds == null || seatIds.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Seat IDs are required");
        }
        Set<Integer> heldByUser = new HashSet<>(
                seatHoldRepository.findActiveSeatIdsByShowtimeAndUser(showtimeId, userId));
        if (!heldByUser.containsAll(seatIds)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Ghế chưa được giữ hoặc đã hết thời gian giữ. Vui lòng chọn lại ghế.");
        }
    }

    /**
     * Tìm PriceAdjustment đang áp dụng cho ngày chiếu.
     *
     * Ưu tiên khoảng startDate–endDate; nếu không có thì khớp applyOnDays
     * (chuỗi thứ trong tuần, ví dụ "Mon,Fri").
     *
     * TextStyle.SHORT + Locale.ENGLISH → "Mon", "Tue", ...
     */
    private PriceAdjustment findMatchingPriceAdjustment(Showtime showtime) {
        List<PriceAdjustment> activeAdjustments =
                bookingRepository.findActivePriceAdjustments();

        LocalDate showtimeDate = showtime.getStartTime().toLocalDate();
        String dayName = showtimeDate
                .getDayOfWeek()
                .getDisplayName(TextStyle.SHORT, Locale.ENGLISH);

        for (PriceAdjustment adjustment : activeAdjustments) {
            if (matchesDateRange(adjustment, showtimeDate)
                    || matchesApplyOnDays(adjustment, dayName)) {
                return adjustment;
            }
        }
        return null;
    }

    /**
     * Kiểm tra ngày chiếu có nằm trong khoảng startDate–endDate của adjustment.
     */
    private boolean matchesDateRange(PriceAdjustment adjustment, LocalDate showtimeDate) {
        if (adjustment.getStartDate() == null || adjustment.getEndDate() == null) {
            return false;
        }
        return !showtimeDate.isBefore(adjustment.getStartDate())
                && !showtimeDate.isAfter(adjustment.getEndDate());
    }

    /**
     * Kiểm tra ngày chiếu có khớp danh sách thứ trong applyOnDays.
     */
    private boolean matchesApplyOnDays(PriceAdjustment adjustment, String dayName) {
        if (adjustment.getApplyOnDays() == null) {
            return false;
        }
        for (String day : adjustment.getApplyOnDays().split(",")) {
            if (day.trim().equalsIgnoreCase(dayName)) {
                return true;
            }
        }
        return false;
    }

    /**
     * Tính giá từng ghế: basePrice + extraPrice (+ PriceAdjustment nếu có).
     * Đồng thời kiểm tra ghế tồn tại và chưa bị book.
     */
    private SeatPriceResult calculateSeatPrices(
            List<Integer> seatIds,
            int showtimeId,
            Showtime showtime,
            PriceAdjustment appliedAdjustment
    ) {
        BigDecimal totalSeatsPrice = BigDecimal.ZERO;
        BigDecimal basePrice = BigDecimal.ZERO;
        BigDecimal seatExtraPrice = BigDecimal.ZERO;
        List<BookingCalculateResponse.PriceBreakdown.SeatDetail> seatDetails =
                new ArrayList<>();

        Map<Integer, Seat> seatsById = new HashMap<>();
        for (Seat seat : seatRepository.findSeatsByShowtimeAndIds(showtimeId, seatIds)) {
            seatsById.put(seat.getId(), seat);
        }
        Set<Integer> bookedSeatIds = new HashSet<>(bookingRepository.findBookedSeatIdsByShowtime(showtimeId));

        for (Integer seatId : seatIds) {
            Seat seat = seatsById.get(seatId);
            if (seat == null) {
                throw new RuntimeException("Seat not found: " + seatId);
            }
            if (bookedSeatIds.contains(seatId)) {
                throw new RuntimeException("Seat already booked: " + seat.getSeatCode());
            }

            BigDecimal seatBasePrice = showtime.getBasePrice();
            BigDecimal extraPrice = seat.getExtraPrice() != null
                    ? seat.getExtraPrice()
                    : BigDecimal.ZERO;
            BigDecimal seatTotalPrice = seatBasePrice.add(extraPrice);

            if (appliedAdjustment != null) {
                if (appliedAdjustment.getAdjustmentType()
                        == PriceAdjustment.AdjustmentType.PERCENT) {
                    BigDecimal increase = seatTotalPrice
                            .multiply(appliedAdjustment.getValue())
                            .divide(ONE_HUNDRED);
                    seatTotalPrice = seatTotalPrice.add(increase);
                    seatBasePrice = seatTotalPrice.subtract(extraPrice);
                } else {
                    BigDecimal increase = appliedAdjustment.getValue();
                    seatTotalPrice = seatTotalPrice.add(increase);
                    seatBasePrice = seatBasePrice.add(increase);
                }
            }

            basePrice = basePrice.add(seatBasePrice);
            seatExtraPrice = seatExtraPrice.add(extraPrice);
            totalSeatsPrice = totalSeatsPrice.add(seatTotalPrice);

            BookingCalculateResponse.PriceBreakdown.SeatDetail seatDetail =
                    new BookingCalculateResponse.PriceBreakdown.SeatDetail();
            seatDetail.setSeatId(seatId);
            seatDetail.setSeatCode(seat.getSeatCode());
            seatDetail.setSeatType(seat.getSeatType().name());
            seatDetail.setBasePrice(seatBasePrice);
            seatDetail.setExtraPrice(extraPrice);
            seatDetail.setTotalPrice(seatTotalPrice);
            seatDetails.add(seatDetail);
        }

        return new SeatPriceResult(basePrice, seatExtraPrice, totalSeatsPrice, seatDetails);
    }

    /**
     * Tính tổng tiền combo từ danh sách item trong request.
     */
    private ComboPriceResult calculateComboPrices(
            List<BookingCalculateRequest.ComboItem> combos
    ) {
        BigDecimal comboPrice = BigDecimal.ZERO;
        List<BookingCalculateResponse.PriceBreakdown.ComboDetail> comboDetails =
                new ArrayList<>();

        if (combos == null || combos.isEmpty()) {
            return new ComboPriceResult(comboPrice, comboDetails);
        }

        for (BookingCalculateRequest.ComboItem comboItem : combos) {
            if (comboItem == null || comboItem.getComboId() == null || comboItem.getComboId() <= 0
                    || comboItem.getQuantity() == null || comboItem.getQuantity() <= 0) {
                throw new IllegalArgumentException("Combo id and quantity must be positive");
            }

            Combo combo = comboRepository.findById(comboItem.getComboId()).orElse(null);
            if (combo == null) {
                throw new RuntimeException("Combo not found: " + comboItem.getComboId());
            }
            if (combo.getPrice() == null) {
                throw new RuntimeException(
                        "Combo price is not set for combo: " + comboItem.getComboId()
                );
            }

            BigDecimal itemTotal = combo.getPrice()
                    .multiply(new BigDecimal(comboItem.getQuantity()));
            comboPrice = comboPrice.add(itemTotal);

            BookingCalculateResponse.PriceBreakdown.ComboDetail detail =
                    new BookingCalculateResponse.PriceBreakdown.ComboDetail();
            detail.setComboId(combo.getId());
            detail.setComboName(combo.getName());
            detail.setQuantity(comboItem.getQuantity());
            detail.setUnitPrice(combo.getPrice());
            detail.setTotalPrice(itemTotal);
            comboDetails.add(detail);
        }

        return new ComboPriceResult(comboPrice, comboDetails);
    }

    /**
     * Tính tổng tiền sản phẩm lẻ từ danh sách item trong request.
     */
    private ProductPriceResult calculateProductPrices(
            List<BookingCalculateRequest.ProductItem> products
    ) {
        BigDecimal productPrice = BigDecimal.ZERO;
        List<BookingCalculateResponse.PriceBreakdown.ProductDetail> productDetails =
                new ArrayList<>();

        if (products == null || products.isEmpty()) {
            return new ProductPriceResult(productPrice, productDetails);
        }

        for (BookingCalculateRequest.ProductItem productItem : products) {
            if (productItem == null || productItem.getProductId() == null || productItem.getProductId() <= 0
                    || productItem.getQuantity() == null || productItem.getQuantity() <= 0) {
                throw new IllegalArgumentException("Product id and quantity must be positive");
            }
            Product product = productRepository
                    .findById(productItem.getProductId())
                    .orElse(null);

            if (product == null) {
                throw new RuntimeException(
                        "Product not found: " + productItem.getProductId()
                );
            }
            if (product.getIsActive() != 1) {
                throw new RuntimeException(
                        "Product is not available: " + productItem.getProductId()
                );
            }
            if (product.getPrice() == null) {
                throw new RuntimeException(
                        "Product price is not set for product: " + productItem.getProductId()
                );
            }

            BigDecimal itemTotal = product.getPrice()
                    .multiply(new BigDecimal(productItem.getQuantity()));
            productPrice = productPrice.add(itemTotal);

            BookingCalculateResponse.PriceBreakdown.ProductDetail detail =
                    new BookingCalculateResponse.PriceBreakdown.ProductDetail();
            detail.setProductId(product.getId());
            detail.setProductName(product.getName());
            detail.setQuantity(productItem.getQuantity());
            detail.setUnitPrice(product.getPrice());
            detail.setTotalPrice(itemTotal);
            productDetails.add(detail);
        }

        return new ProductPriceResult(productPrice, productDetails);
    }

    /**
     * Tính số tiền giảm từ voucher.
     *
     * Kiểm tra tồn tại, hiệu lực theo ngày, usage limit, min order amount.
     * PERCENT: trừ % subtotal (HALF_UP 2 chữ số). FIXED: trừ số tiền cố định.
     */
    private VoucherDiscountResult calculateVoucherDiscount(
            String voucherCode,
            BigDecimal subtotal
    ) {
        if (voucherCode == null || voucherCode.isEmpty()) {
            return new VoucherDiscountResult(BigDecimal.ZERO, null);
        }

        Voucher voucher = voucherRepository.findByCode(voucherCode);
        if (voucher == null) {
            throw new RuntimeException("Voucher not found");
        }

        var quote = VoucherPricing.calculate(voucher, subtotal, LocalDateTime.now(VoucherService.BUSINESS_ZONE));
        return new VoucherDiscountResult(quote.discountAmount(), quote.voucherCode());
    }

    /**
     * Dựng BookingCalculateRequest dùng chung cho online và walk-in.
     */
    private BookingCalculateRequest buildCalculateRequest(
            int showtimeId,
            List<Integer> seatIds,
            List<BookingCalculateRequest.ComboItem> combos,
            List<BookingCalculateRequest.ProductItem> products,
            String voucherCode
    ) {
        BookingCalculateRequest request = new BookingCalculateRequest();
        request.setShowtimeId(showtimeId);
        request.setSeatIds(seatIds);
        if (combos != null && !combos.isEmpty()) {
            request.setCombos(combos);
        }
        if (products != null && !products.isEmpty()) {
            request.setProducts(products);
        }
        request.setVoucherCode(voucherCode);
        return request;
    }

    /**
     * Map combo từ BookingCreateRequest sang BookingCalculateRequest.
     */
    private List<BookingCalculateRequest.ComboItem> mapCreateCombos(
            List<BookingCreateRequest.ComboItem> combos
    ) {
        if (combos == null || combos.isEmpty()) {
            return null;
        }
        List<BookingCalculateRequest.ComboItem> result = new ArrayList<>();
        for (BookingCreateRequest.ComboItem item : combos) {
            BookingCalculateRequest.ComboItem calc = new BookingCalculateRequest.ComboItem();
            calc.setComboId(item.getComboId());
            calc.setQuantity(item.getQuantity());
            result.add(calc);
        }
        return result;
    }

    /**
     * Map món lẻ (product) từ BookingCreateRequest sang BookingCalculateRequest.
     * Món lẻ và combo có id độc lập nên phải đi qua danh sách riêng.
     */
    private List<BookingCalculateRequest.ProductItem> mapCreateProducts(
            List<BookingCreateRequest.ProductItem> products
    ) {
        if (products == null || products.isEmpty()) {
            return null;
        }
        List<BookingCalculateRequest.ProductItem> result = new ArrayList<>();
        for (BookingCreateRequest.ProductItem item : products) {
            BookingCalculateRequest.ProductItem calc = new BookingCalculateRequest.ProductItem();
            calc.setProductId(item.getProductId());
            calc.setQuantity(item.getQuantity());
            result.add(calc);
        }
        return result;
    }

    /**
     * Map combo từ WalkInBookingRequest sang BookingCalculateRequest.
     */
    private List<BookingCalculateRequest.ComboItem> mapWalkInCombos(
            List<WalkInBookingRequest.ComboItem> combos
    ) {
        if (combos == null || combos.isEmpty()) {
            return null;
        }
        List<BookingCalculateRequest.ComboItem> result = new ArrayList<>();
        for (WalkInBookingRequest.ComboItem item : combos) {
            if (item == null || item.getComboId() == null || item.getComboId() <= 0
                    || item.getQuantity() == null || item.getQuantity() <= 0) {
                throw new IllegalArgumentException("Combo id and quantity must be positive");
            }
            BookingCalculateRequest.ComboItem calc = new BookingCalculateRequest.ComboItem();
            calc.setComboId(item.getComboId());
            calc.setQuantity(item.getQuantity());
            result.add(calc);
        }
        return result.isEmpty() ? null : result;
    }

    /**
     * Map product từ WalkInBookingRequest sang BookingCalculateRequest.
     */
    private List<BookingCalculateRequest.ProductItem> mapWalkInProducts(
            List<WalkInBookingRequest.ProductItem> products
    ) {
        if (products == null || products.isEmpty()) {
            return null;
        }
        List<BookingCalculateRequest.ProductItem> result = new ArrayList<>();
        for (WalkInBookingRequest.ProductItem item : products) {
            if (item == null || item.getProductId() == null || item.getProductId() <= 0
                    || item.getQuantity() == null || item.getQuantity() <= 0) {
                throw new IllegalArgumentException("Product id and quantity must be positive");
            }
            BookingCalculateRequest.ProductItem calc = new BookingCalculateRequest.ProductItem();
            calc.setProductId(item.getProductId());
            calc.setQuantity(item.getQuantity());
            result.add(calc);
        }
        return result;
    }

    /**
     * Gán PaymentMethod từ chuỗi; ném lỗi nếu giá trị không thuộc enum.
     */
    private void applyPaymentMethod(Booking booking, String paymentMethod) {
        if (paymentMethod == null || paymentMethod.isEmpty()) {
            return;
        }
        try {
            booking.setPaymentMethod(Booking.PaymentMethod.valueOf(paymentMethod));
        } catch (IllegalArgumentException exception) {
            throw new RuntimeException("Invalid payment method: " + paymentMethod);
        }
    }

    /**
     * Gán voucherId vào booking nếu mã voucher tồn tại.
     */
    private void applyVoucherId(Booking booking, String voucherCode) {
        if (voucherCode == null || voucherCode.isEmpty()) {
            return;
        }
        Voucher voucher = voucherRepository.findByCode(voucherCode);
        if (voucher != null) {
            booking.setVoucherId(voucher.getId());
        }
    }

    /**
     * Lưu toàn bộ ghế của booking từ kết quả tính tiền.
     */
    private void saveBookingSeats(
            int bookingId,
            String bookingCode,
            BookingCalculateResponse calculation
    ) {
        for (BookingCalculateResponse.PriceBreakdown.SeatDetail seatDetail
                : calculation.getBreakdown().getSeats()) {
            saveOneBookingSeat(bookingId, bookingCode, seatDetail);
        }
    }

    /**
     * Lưu một dòng booking_seat kèm ticket code.
     */
    private void saveOneBookingSeat(
            int bookingId,
            String bookingCode,
            BookingCalculateResponse.PriceBreakdown.SeatDetail seatDetail
    ) {
        BookingSeat bookingSeat = new BookingSeat();
        bookingSeat.setBookingId(bookingId);
        bookingSeat.setSeatId(seatDetail.getSeatId());
        bookingSeat.setSeatPrice(seatDetail.getTotalPrice());
        bookingSeat.setTicketCode(
                generateTicketCode(bookingCode, seatDetail.getSeatCode())
        );
        bookingRepository.createBookingSeat(bookingSeat);
    }

    /**
     * Lưu combo của booking online vào bảng booking_concession.
     */
    private void saveBookingCombos(
            int bookingId,
            List<BookingCalculateResponse.PriceBreakdown.ComboDetail> combos
    ) {
        if (combos == null || combos.isEmpty()) {
            return;
        }
        for (BookingCalculateResponse.PriceBreakdown.ComboDetail comboItem : combos) {
            BookingConcession concession = new BookingConcession();
            concession.setBookingId(bookingId);
            concession.setComboId(comboItem.getComboId());
            concession.setQuantity(comboItem.getQuantity());
            concession.setPrice(comboItem.getTotalPrice());
            bookingRepository.createBookingConcession(concession);
        }
    }

    /**
     * Lưu combo walk-in và trả về list thông tin để gắn vào response.
     */
    private List<WalkInBookingResponse.ComboInfo> saveWalkInCombos(
            int bookingId,
            List<BookingCalculateResponse.PriceBreakdown.ComboDetail> combos
    ) {
        List<WalkInBookingResponse.ComboInfo> comboInfos = new ArrayList<>();
        if (combos == null || combos.isEmpty()) {
            return comboInfos;
        }

        for (BookingCalculateResponse.PriceBreakdown.ComboDetail comboItem : combos) {
            BookingConcession concession = new BookingConcession();
            concession.setBookingId(bookingId);
            concession.setComboId(comboItem.getComboId());
            concession.setQuantity(comboItem.getQuantity());
            concession.setPrice(comboItem.getTotalPrice());
            bookingRepository.createBookingConcession(concession);

            comboInfos.add(new WalkInBookingResponse.ComboInfo(
                    comboItem.getComboId(),
                    comboItem.getComboName(),
                    comboItem.getQuantity(),
                    comboItem.getUnitPrice()
            ));
        }
        return comboInfos;
    }

    /**
     * Lưu món lẻ (online và walk-in); trả về thông tin để gắn vào response walk-in.
     */
    private List<WalkInBookingResponse.ProductInfo> saveBookingProducts(
            int bookingId,
            List<BookingCalculateResponse.PriceBreakdown.ProductDetail> products
    ) {
        List<WalkInBookingResponse.ProductInfo> productInfos = new ArrayList<>();
        if (products == null || products.isEmpty()) {
            return productInfos;
        }

        for (BookingCalculateResponse.PriceBreakdown.ProductDetail productItem : products) {
            BookingConcession concession = new BookingConcession();
            concession.setBookingId(bookingId);
            concession.setProductId(productItem.getProductId());
            concession.setQuantity(productItem.getQuantity());
            concession.setPrice(productItem.getTotalPrice());
            bookingRepository.createBookingConcession(concession);

            productInfos.add(new WalkInBookingResponse.ProductInfo(
                    productItem.getProductId(),
                    productItem.getProductName(),
                    productItem.getQuantity(),
                    productItem.getUnitPrice()
            ));
        }
        return productInfos;
    }

    /**
     * Tạo URL thanh toán qua PaymentService.
     * channel có thể là bankCode (VNPay) hoặc null (MoMo).
     */
    private String createPaymentUrl(Booking booking, String provider, String channel) {
        logger.info(
                "Generating payment URL for booking {} with provider {} channel={}",
                booking.getId(),
                provider,
                channel
        );
        try {
            String url = channel != null
                    ? paymentService.createPaymentUrlForBooking(booking, provider, channel)
                    : paymentService.createPaymentUrlForBooking(booking, provider);

            if (url == null || url.isBlank()) {
                throw new RuntimeException("Payment provider returned empty URL");
            }
            return url;
        } catch (Exception exception) {
            logger.error(
                    "Failed to create payment URL for booking {}: {}",
                    booking.getId(),
                    exception.getMessage(),
                    exception
            );
            throw new RuntimeException(
                    "Failed to create payment URL: " + exception.getMessage()
            );
        }
    }

    /**
     * Lấy tên phim theo movieId; trả về mặc định nếu không truy vấn được.
     */
    private String resolveMovieTitle(int movieId) {
        try {
            var movie = movieRepository.getMovieDetailById(movieId);
            if (movie != null && movie.getTitle() != null) {
                return movie.getTitle();
            }
        } catch (Exception ignored) {
            // Giữ tên mặc định nếu không truy vấn được.
        }
        return "Unknown Movie";
    }

    /**
     * Lấy tên phòng theo roomId; trả về mặc định nếu không truy vấn được.
     */
    private String resolveRoomName(int roomId) {
        try {
            Room room = roomRepository.findById(roomId);
            if (room != null && room.getName() != null) {
                return room.getName();
            }
        } catch (Exception ignored) {
            // Giữ tên mặc định nếu không truy vấn được.
        }
        return "Unknown Room";
    }

    /**
     * Lấy tên rạp từ roomId; trả về mặc định nếu không truy vấn được.
     */
    private String resolveCinemaName(int roomId) {
        try {
            Room room = roomRepository.findById(roomId);
            if (room != null) {
                Cinema cinema = cinemaRepository.findById(room.getCinemaId());
                if (cinema != null && cinema.getName() != null) {
                    return cinema.getName();
                }
            }
        } catch (Exception ignored) {
            // Giữ tên mặc định nếu không truy vấn được.
        }
        return "Unknown Cinema";
    }

    /**
     * Gắn thông tin phim / phòng / rạp vào response giữ ghế.
     */
    private void fillShowtimeMeta(BookingHoldDetailResponse response, int showtimeId) {
        Showtime showtime = showtimeRepository.findById(showtimeId);
        if (showtime == null) {
            return;
        }

        Movie movie = movieRepository.findById(showtime.getMovieId());
        if (movie != null) {
            response.setMovieTitle(movie.getTitle());
        }

        Room room = roomRepository.findById(showtime.getRoomId());
        if (room == null) {
            return;
        }

        response.setRoomName(room.getName());

        Cinema cinema = cinemaRepository.findById(room.getCinemaId());
        if (cinema != null) {
            response.setCinemaName(cinema.getName());
        }
    }

    /**
     * Kết quả tính giá ghế: tổng base, tổng extra, tổng ghế, chi tiết từng ghế.
     */
    private record SeatPriceResult(
            BigDecimal basePrice,
            BigDecimal seatExtraPrice,
            BigDecimal totalSeatsPrice,
            List<BookingCalculateResponse.PriceBreakdown.SeatDetail> seatDetails
    ) {
    }

    /**
     * Kết quả tính giá combo: tổng tiền và chi tiết từng combo.
     */
    private record ComboPriceResult(
            BigDecimal totalPrice,
            List<BookingCalculateResponse.PriceBreakdown.ComboDetail> comboDetails
    ) {
    }

    /**
     * Kết quả tính giá sản phẩm: tổng tiền và chi tiết từng sản phẩm.
     */
    private record ProductPriceResult(
            BigDecimal totalPrice,
            List<BookingCalculateResponse.PriceBreakdown.ProductDetail> productDetails
    ) {
    }

    /**
     * Kết quả áp dụng voucher: số tiền giảm và mã voucher (null nếu không dùng).
     */
    private record VoucherDiscountResult(
            BigDecimal discountAmount,
            String voucherCode
    ) {
    }
}

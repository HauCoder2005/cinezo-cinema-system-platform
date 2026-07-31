package CinemaBooking.Group2.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.TextStyle;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import CinemaBooking.Group2.dtos.PageResponse;
import CinemaBooking.Group2.dtos.booking.BookingCalculateRequest;
import CinemaBooking.Group2.dtos.booking.BookingCalculateResponse;
import CinemaBooking.Group2.dtos.booking.BookingCreateRequest;
import CinemaBooking.Group2.dtos.booking.BookingCreateResponse;
import CinemaBooking.Group2.dtos.booking.BookingDetailResponse;
import CinemaBooking.Group2.dtos.booking.BookingHistoryResponse;
import CinemaBooking.Group2.dtos.booking.BookingHoldDetailResponse;
import CinemaBooking.Group2.dtos.booking.WalkInBookingRequest;
import CinemaBooking.Group2.dtos.booking.WalkInBookingResponse;
import CinemaBooking.Group2.models.Booking;
import CinemaBooking.Group2.models.BookingConcession;
import CinemaBooking.Group2.models.BookingSeat;
import CinemaBooking.Group2.models.Cinema;
import CinemaBooking.Group2.models.Combo;
import CinemaBooking.Group2.models.Enum.DiscountType;
import CinemaBooking.Group2.models.Movie;
import CinemaBooking.Group2.models.PriceAdjustment;
import CinemaBooking.Group2.models.Product;
import CinemaBooking.Group2.models.Room;
import CinemaBooking.Group2.models.Seat;
import CinemaBooking.Group2.models.Showtime;
import CinemaBooking.Group2.models.User;
import CinemaBooking.Group2.models.Voucher;
import CinemaBooking.Group2.repositories.BookingRepository;
import CinemaBooking.Group2.repositories.CinemaRepository;
import CinemaBooking.Group2.repositories.MovieRepository;
import CinemaBooking.Group2.repositories.RoomRepository;
import CinemaBooking.Group2.repositories.SeatHoldRepository;
import CinemaBooking.Group2.repositories.SeatRepository;
import CinemaBooking.Group2.repositories.ShowtimeRepository;
import CinemaBooking.Group2.repositories.UserRepository;
import CinemaBooking.Group2.repositories.concessions.ComboRepository;
import CinemaBooking.Group2.repositories.concessions.ProductRepository;
import CinemaBooking.Group2.repositories.marketing.VoucherRepository;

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
            SeatHoldRepository seatHoldRepository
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
    public BookingCreateResponse createBooking(BookingCreateRequest request) {
        requireBookableShowtime(request.getShowtimeId());
        ensureSeatsAvailable(request.getSeatIds(), request.getShowtimeId());

        BookingCalculateRequest calculateRequest = buildCalculateRequest(
                request.getShowtimeId(),
                request.getSeatIds(),
                mapCreateCombos(request.getCombos()),
                null,
                request.getVoucherCode()
        );

        BookingCalculateResponse calculation = calculateBooking(calculateRequest);

        Booking booking = new Booking();
        booking.setBookingCode(bookingRepository.generateBookingCode());
        booking.setUserId(request.getUserId());
        booking.setShowtimeId(request.getShowtimeId());
        booking.setTotalPrice(calculation.getTotalPrice());
        booking.setDiscountAmount(calculation.getDiscountAmount());
        booking.setPaymentStatus(Booking.PaymentStatus.PENDING);
        applyPaymentMethod(booking, request.getPaymentMethod());
        applyVoucherId(booking, request.getVoucherCode());

        int bookingId = bookingRepository.createBooking(booking);
        booking.setId(bookingId);

        saveBookingSeats(bookingId, booking.getBookingCode(), calculation);
        saveBookingCombos(bookingId, request.getCombos());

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
        response.setMessage("Booking created successfully with PENDING status");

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

        return bookingRepository.searchBookings(
                userId,
                startDate,
                endDate,
                status,
                movieTitle,
                page,
                perPage
        );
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

        return response.getData();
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

        return response.getData();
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
        ensureSeatsAvailable(request.getSeatIds(), request.getShowtimeId());

        BookingCalculateRequest calculateRequest = buildCalculateRequest(
                request.getShowtimeId(),
                request.getSeatIds(),
                mapWalkInCombos(request.getCombos()),
                mapWalkInProducts(request.getProducts()),
                request.getVoucherCode()
        );

        BookingCalculateResponse calculation = calculateBooking(calculateRequest);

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
                saveWalkInCombos(bookingId, request.getCombos());
        List<WalkInBookingResponse.ProductInfo> productInfos =
                saveWalkInProducts(bookingId, request.getProducts());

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
    public BookingHoldDetailResponse getBookingHoldDetail(String bookingCode) {
        Booking booking = bookingRepository.findByBookingCode(bookingCode);
        if (booking == null) {
            throw new RuntimeException("Booking not found");
        }

        BookingHoldDetailResponse response = new BookingHoldDetailResponse();
        response.setBookingId(booking.getId());
        response.setBookingCode(booking.getBookingCode());
        response.setTotalPrice(booking.getTotalPrice());
        response.setPaymentStatus(booking.getPaymentStatus().name());

        fillShowtimeMeta(response, booking.getShowtimeId());

        List<BookingSeat> bookingSeats =
                bookingRepository.findBookingSeats(booking.getId());

        List<String> seatCodes = new ArrayList<>();
        LocalDateTime minExpiresAt = null;

        for (BookingSeat bookingSeat : bookingSeats) {
            Seat seat = seatRepository.findById(bookingSeat.getSeatId());
            if (seat == null) {
                continue;
            }

            seatCodes.add(seat.getSeatCode());

            LocalDateTime expiresAt = seatHoldRepository.getHoldExpiration(
                    booking.getShowtimeId(),
                    seat.getId()
            );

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
     * Kiểm tra toàn bộ ghế chưa bị book cho suất chiếu.
     */
    private void ensureSeatsAvailable(List<Integer> seatIds, int showtimeId) {
        for (Integer seatId : seatIds) {
            if (bookingRepository.isSeatBooked(seatId, showtimeId)) {
                Seat seat = seatRepository.findById(seatId);
                throw new RuntimeException(
                        "Seat already booked: "
                                + (seat != null ? seat.getSeatCode() : seatId)
                );
            }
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

        for (Integer seatId : seatIds) {
            Seat seat = seatRepository.findById(seatId);
            if (seat == null) {
                throw new RuntimeException("Seat not found: " + seatId);
            }
            if (bookingRepository.isSeatBooked(seatId, showtimeId)) {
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
            if (comboItem.getComboId() == null || comboItem.getComboId() <= 0) {
                continue;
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
            Product product = productRepository
                    .findById(productItem.getProductId())
                    .orElse(null);

            if (product == null) {
                throw new RuntimeException(
                        "Product not found: " + productItem.getProductId()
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

        LocalDate now = LocalDate.now();
        if (voucher.getStartAt().isAfter(now) || voucher.getEndAt().isBefore(now)) {
            throw new RuntimeException("Voucher has expired or not yet valid");
        }
        if (voucher.getUsedCount() >= voucher.getUsageLimit()) {
            throw new RuntimeException("Voucher usage limit reached");
        }
        if (
                voucher.getMinOrderAmount() != null
                        && subtotal.compareTo(voucher.getMinOrderAmount()) < 0
        ) {
            throw new RuntimeException(
                    "Order amount does not meet minimum requirement for voucher"
            );
        }

        BigDecimal discountAmount;
        if (voucher.getDiscountType() == DiscountType.PERCENT) {
            discountAmount = subtotal
                    .multiply(voucher.getDiscountValue())
                    .divide(ONE_HUNDRED, 2, RoundingMode.HALF_UP);
        } else {
            discountAmount = voucher.getDiscountValue();
        }

        if (discountAmount.compareTo(subtotal) > 0) {
            discountAmount = subtotal;
        }

        return new VoucherDiscountResult(discountAmount, voucher.getCode());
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
            if (item.getComboId() == null || item.getComboId() <= 0) {
                continue;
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
            if (item.getProductId() == null || item.getProductId() <= 0) {
                continue;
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
            List<BookingCreateRequest.ComboItem> combos
    ) {
        if (combos == null || combos.isEmpty()) {
            return;
        }
        for (BookingCreateRequest.ComboItem comboItem : combos) {
            Combo combo = comboRepository.findById(comboItem.getComboId()).orElse(null);
            if (combo == null || combo.getPrice() == null) {
                continue;
            }
            BookingConcession concession = new BookingConcession();
            concession.setBookingId(bookingId);
            concession.setComboId(combo.getId());
            concession.setQuantity(comboItem.getQuantity());
            concession.setPrice(
                    combo.getPrice().multiply(new BigDecimal(comboItem.getQuantity()))
            );
            bookingRepository.createBookingConcession(concession);
        }
    }

    /**
     * Lưu combo walk-in và trả về list thông tin để gắn vào response.
     */
    private List<WalkInBookingResponse.ComboInfo> saveWalkInCombos(
            int bookingId,
            List<WalkInBookingRequest.ComboItem> combos
    ) {
        List<WalkInBookingResponse.ComboInfo> comboInfos = new ArrayList<>();
        if (combos == null || combos.isEmpty()) {
            return comboInfos;
        }

        for (WalkInBookingRequest.ComboItem comboItem : combos) {
            if (comboItem.getComboId() == null || comboItem.getComboId() <= 0) {
                continue;
            }
            Combo combo = comboRepository.findById(comboItem.getComboId()).orElse(null);
            if (combo == null || combo.getPrice() == null) {
                continue;
            }

            BookingConcession concession = new BookingConcession();
            concession.setBookingId(bookingId);
            concession.setComboId(combo.getId());
            concession.setQuantity(comboItem.getQuantity());
            concession.setPrice(
                    combo.getPrice().multiply(new BigDecimal(comboItem.getQuantity()))
            );
            bookingRepository.createBookingConcession(concession);

            comboInfos.add(new WalkInBookingResponse.ComboInfo(
                    combo.getId(),
                    combo.getName(),
                    comboItem.getQuantity(),
                    combo.getPrice()
            ));
        }
        return comboInfos;
    }

    /**
     * Lưu product walk-in và trả về list thông tin để gắn vào response.
     */
    private List<WalkInBookingResponse.ProductInfo> saveWalkInProducts(
            int bookingId,
            List<WalkInBookingRequest.ProductItem> products
    ) {
        List<WalkInBookingResponse.ProductInfo> productInfos = new ArrayList<>();
        if (products == null || products.isEmpty()) {
            return productInfos;
        }

        for (WalkInBookingRequest.ProductItem productItem : products) {
            Product product = productRepository
                    .findById(productItem.getProductId())
                    .orElse(null);
            if (product == null || product.getPrice() == null) {
                continue;
            }

            BookingConcession concession = new BookingConcession();
            concession.setBookingId(bookingId);
            concession.setProductId(product.getId());
            concession.setQuantity(productItem.getQuantity());
            concession.setPrice(
                    product.getPrice().multiply(new BigDecimal(productItem.getQuantity()))
            );
            bookingRepository.createBookingConcession(concession);

            productInfos.add(new WalkInBookingResponse.ProductInfo(
                    product.getId(),
                    product.getName(),
                    productItem.getQuantity(),
                    product.getPrice()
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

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

@Service
public class BookingService {

    private static final Logger logger = LoggerFactory.getLogger(BookingService.class);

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
            SeatHoldRepository seatHoldRepository) {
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
     * Tính toán tổng tiền booking bao gồm giá ghế, phụ thu điều chỉnh giá, combo, sản phẩm và voucher.
     */
    public BookingCalculateResponse calculateBooking(BookingCalculateRequest request) {
        Showtime showtime = showtimeRepository.findBookableById(request.getShowtimeId());
        if (showtime == null) {
            throw new RuntimeException("Showtime không khả dụng");
        }

        BookingCalculateResponse response = new BookingCalculateResponse();
        BookingCalculateResponse.PriceBreakdown breakdown = new BookingCalculateResponse.PriceBreakdown();

        List<PriceAdjustment> activeAdjustments = bookingRepository.findActivePriceAdjustments();
        LocalDate showtimeDate = showtime.getStartTime().toLocalDate();
        String dayName = showtimeDate.getDayOfWeek().getDisplayName(TextStyle.SHORT, Locale.ENGLISH);

        PriceAdjustment appliedAdjustment = null;
        for (PriceAdjustment adjustment : activeAdjustments) {
            boolean match = false;

            if (adjustment.getStartDate() != null && adjustment.getEndDate() != null) {
                if (!showtimeDate.isBefore(adjustment.getStartDate()) && !showtimeDate.isAfter(adjustment.getEndDate())) {
                    match = true;
                }
            } else if (adjustment.getApplyOnDays() != null) {
                String[] days = adjustment.getApplyOnDays().split(",");
                for (String d : days) {
                    if (d.trim().equalsIgnoreCase(dayName)) {
                        match = true;
                        break;
                    }
                }
            }

            if (match) {
                appliedAdjustment = adjustment;
                break;
            }
        }

        BigDecimal totalSeatsPrice = BigDecimal.ZERO;
        BigDecimal basePrice = BigDecimal.ZERO;
        BigDecimal seatExtraPrice = BigDecimal.ZERO;
        List<BookingCalculateResponse.PriceBreakdown.SeatDetail> seatDetails = new ArrayList<>();

        for (Integer seatId : request.getSeatIds()) {
            Seat seat = seatRepository.findById(seatId);
            if (seat == null) {
                throw new RuntimeException("Seat not found: " + seatId);
            }

            if (bookingRepository.isSeatBooked(seatId, request.getShowtimeId())) {
                throw new RuntimeException("Seat already booked: " + seat.getSeatCode());
            }

            BigDecimal seatBasePrice = showtime.getBasePrice();
            BigDecimal extraPrice = seat.getExtraPrice() != null ? seat.getExtraPrice() : BigDecimal.ZERO;
            BigDecimal seatTotalPrice = seatBasePrice.add(extraPrice);

            if (appliedAdjustment != null) {
                if (appliedAdjustment.getAdjustmentType() == PriceAdjustment.AdjustmentType.PERCENT) {
                    BigDecimal increase = seatTotalPrice.multiply(appliedAdjustment.getValue())
                            .divide(new BigDecimal(100));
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

        breakdown.setSeats(seatDetails);

        BigDecimal comboPrice = BigDecimal.ZERO;
        List<BookingCalculateResponse.PriceBreakdown.ComboDetail> comboDetails = new ArrayList<>();

        if (request.getCombos() != null && !request.getCombos().isEmpty()) {
            for (BookingCalculateRequest.ComboItem comboItem : request.getCombos()) {
                if (comboItem.getComboId() == null || comboItem.getComboId() <= 0) {
                    continue;
                }
                Combo combo = comboRepository.findById(comboItem.getComboId());
                if (combo == null) {
                    throw new RuntimeException("Combo not found: " + comboItem.getComboId());
                }
                if (combo.getPrice() == null) {
                    throw new RuntimeException("Combo price is not set for combo: " + comboItem.getComboId());
                }

                BigDecimal itemTotal = combo.getPrice()
                    .multiply(new BigDecimal(comboItem.getQuantity()));
                comboPrice = comboPrice.add(itemTotal);

                BookingCalculateResponse.PriceBreakdown.ComboDetail comboDetail =
                    new BookingCalculateResponse.PriceBreakdown.ComboDetail();
                comboDetail.setComboId(combo.getId());
                comboDetail.setComboName(combo.getName());
                comboDetail.setQuantity(comboItem.getQuantity());
                comboDetail.setUnitPrice(combo.getPrice());
                comboDetail.setTotalPrice(itemTotal);
                comboDetails.add(comboDetail);
            }
        }

        breakdown.setCombos(comboDetails);

        BigDecimal productPrice = BigDecimal.ZERO;
        List<BookingCalculateResponse.PriceBreakdown.ProductDetail> productDetails = new ArrayList<>();

        if (request.getProducts() != null && !request.getProducts().isEmpty()) {
            for (BookingCalculateRequest.ProductItem productItem : request.getProducts()) {
                Product product = productRepository.findById(productItem.getProductId());
                if (product == null) {
                    throw new RuntimeException("Product not found: " + productItem.getProductId());
                }
                if (product.getPrice() == null) {
                    throw new RuntimeException("Product price is not set for product: " + productItem.getProductId());
                }

                BigDecimal itemTotal = product.getPrice()
                    .multiply(new BigDecimal(productItem.getQuantity()));
                productPrice = productPrice.add(itemTotal);

                BookingCalculateResponse.PriceBreakdown.ProductDetail productDetail =
                    new BookingCalculateResponse.PriceBreakdown.ProductDetail();
                productDetail.setProductId(product.getId());
                productDetail.setProductName(product.getName());
                productDetail.setQuantity(productItem.getQuantity());
                productDetail.setUnitPrice(product.getPrice());
                productDetail.setTotalPrice(itemTotal);
                productDetails.add(productDetail);
            }
        }

        breakdown.setProducts(productDetails);

        BigDecimal holidaySurcharge = BigDecimal.ZERO;

        BigDecimal subtotal = totalSeatsPrice
            .add(comboPrice)
            .add(productPrice)
            .add(holidaySurcharge);

        BigDecimal discountAmount = BigDecimal.ZERO;
        String voucherCode = null;

        if (request.getVoucherCode() != null && !request.getVoucherCode().isEmpty()) {
            Voucher voucher = voucherRepository.findByCode(request.getVoucherCode());

            if (voucher != null) {
                LocalDate now = LocalDate.now();
                if (voucher.getStartAt().isAfter(now) || voucher.getEndAt().isBefore(now)) {
                    throw new RuntimeException("Voucher has expired or not yet valid");
                }

                if (voucher.getUsedCount() >= voucher.getUsageLimit()) {
                    throw new RuntimeException("Voucher usage limit reached");
                }

                if (voucher.getMinOrderAmount() != null &&
                    subtotal.compareTo(voucher.getMinOrderAmount()) < 0) {
                    throw new RuntimeException("Order amount does not meet minimum requirement for voucher");
                }

                if (voucher.getDiscountType() == DiscountType.PERCENT) {
                    discountAmount = subtotal
                        .multiply(voucher.getDiscountValue())
                        .divide(new BigDecimal(100), 2, RoundingMode.HALF_UP);
                } else {
                    discountAmount = voucher.getDiscountValue();
                }

                if (discountAmount.compareTo(subtotal) > 0) {
                    discountAmount = subtotal;
                }

                voucherCode = voucher.getCode();
            } else {
                throw new RuntimeException("Voucher not found");
            }
        }

        BigDecimal totalPrice = subtotal.subtract(discountAmount);
        if (totalPrice.compareTo(BigDecimal.ZERO) < 0) {
            totalPrice = BigDecimal.ZERO;
        }

        response.setBasePrice(basePrice);
        response.setSeatExtraPrice(seatExtraPrice);
        response.setComboPrice(comboPrice);
        response.setProductPrice(productPrice);
        response.setHolidaySurcharge(holidaySurcharge);
        response.setSubtotal(subtotal);
        response.setDiscountAmount(discountAmount);
        response.setTotalPrice(totalPrice);
        response.setVoucherCode(voucherCode);
        response.setBreakdown(breakdown);

        return response;
    }

    /**
     * Tạo đơn đặt vé mới ở trạng thái chờ thanh toán (PENDING).
     *
     * <p>Nếu phương thức thanh toán là trực tuyến và tạo URL thất bại, giao dịch sẽ rollback
     * để tránh tạo đơn hàng dở dang không thể thanh toán.</p>
     */
    @Transactional
    public BookingCreateResponse createBooking(BookingCreateRequest request) {
        Showtime showtime = showtimeRepository.findBookableById(request.getShowtimeId());
        if (showtime == null) {
            throw new RuntimeException("Showtime không khả dụng");
        }

        for (Integer seatId : request.getSeatIds()) {
            if (bookingRepository.isSeatBooked(seatId, request.getShowtimeId())) {
                Seat seat = seatRepository.findById(seatId);
                throw new RuntimeException("Seat already booked: " +
                    (seat != null ? seat.getSeatCode() : seatId));
            }
        }

        BookingCalculateRequest calculateRequest = new BookingCalculateRequest();
        calculateRequest.setShowtimeId(request.getShowtimeId());
        calculateRequest.setSeatIds(request.getSeatIds());

        if (request.getCombos() != null && !request.getCombos().isEmpty()) {
            List<BookingCalculateRequest.ComboItem> calculateCombos = new ArrayList<>();
            for (BookingCreateRequest.ComboItem createCombo : request.getCombos()) {
                BookingCalculateRequest.ComboItem calcCombo = new BookingCalculateRequest.ComboItem();
                calcCombo.setComboId(createCombo.getComboId());
                calcCombo.setQuantity(createCombo.getQuantity());
                calculateCombos.add(calcCombo);
            }
            calculateRequest.setCombos(calculateCombos);
        }

        calculateRequest.setVoucherCode(request.getVoucherCode());

        BookingCalculateResponse calculation = calculateBooking(calculateRequest);

        Booking booking = new Booking();
        booking.setBookingCode(bookingRepository.generateBookingCode());
        booking.setUserId(request.getUserId());
        booking.setShowtimeId(request.getShowtimeId());
        booking.setTotalPrice(calculation.getTotalPrice());
        booking.setDiscountAmount(calculation.getDiscountAmount());
        booking.setPaymentStatus(Booking.PaymentStatus.PENDING);

        if (request.getPaymentMethod() != null && !request.getPaymentMethod().isEmpty()) {
            try {
                booking.setPaymentMethod(Booking.PaymentMethod.valueOf(request.getPaymentMethod()));
            } catch (IllegalArgumentException e) {
                throw new RuntimeException("Invalid payment method: " + request.getPaymentMethod());
            }
        }

        if (request.getVoucherCode() != null && !request.getVoucherCode().isEmpty()) {
            Voucher voucher = voucherRepository.findByCode(request.getVoucherCode());
            if (voucher != null) {
                booking.setVoucherId(voucher.getId());
            }
        }

        int bookingId = bookingRepository.createBooking(booking);
        booking.setId(bookingId);

        for (BookingCalculateResponse.PriceBreakdown.SeatDetail seatDetail :
             calculation.getBreakdown().getSeats()) {
            BookingSeat bookingSeat = new BookingSeat();
            bookingSeat.setBookingId(bookingId);
            bookingSeat.setSeatId(seatDetail.getSeatId());
            bookingSeat.setSeatPrice(seatDetail.getTotalPrice());
            bookingSeat.setTicketCode(generateTicketCode(booking.getBookingCode(), seatDetail.getSeatCode()));
            bookingRepository.createBookingSeat(bookingSeat);
        }

        if (request.getCombos() != null && !request.getCombos().isEmpty()) {
            for (BookingCreateRequest.ComboItem comboItem : request.getCombos()) {
                Combo combo = comboRepository.findById(comboItem.getComboId());
                if (combo != null && combo.getPrice() != null) {
                    BookingConcession concession = new BookingConcession();
                    concession.setBookingId(bookingId);
                    concession.setComboId(combo.getId());
                    concession.setQuantity(comboItem.getQuantity());
                    concession.setPrice(combo.getPrice().multiply(new BigDecimal(comboItem.getQuantity())));
                    bookingRepository.createBookingConcession(concession);
                }
            }
        }

        BookingCreateResponse response = new BookingCreateResponse();
        response.setBookingId(bookingId);
        response.setBookingCode(booking.getBookingCode());
        response.setUserId(booking.getUserId());
        response.setShowtimeId(booking.getShowtimeId());
        response.setTotalPrice(booking.getTotalPrice());
        response.setDiscountAmount(booking.getDiscountAmount());
        response.setPaymentStatus(booking.getPaymentStatus().name());
        response.setPaymentMethod(booking.getPaymentMethod() != null ?
            booking.getPaymentMethod().name() : null);
        response.setCreatedAt(booking.getCreatedAt());
        response.setMessage("Booking created successfully with PENDING status");

        if (booking.getPaymentMethod() != null && booking.getPaymentMethod() != Booking.PaymentMethod.CASH) {
            String provider = booking.getPaymentMethod().name();
            String channel = request.getBankCode();
            logger.info("Generating payment URL for booking {} with provider {} channel={}", bookingId, provider, channel);
            try {
                String url = paymentService.createPaymentUrlForBooking(booking, provider, channel);
                if (url == null || url.isBlank()) {
                    throw new RuntimeException("Payment provider returned empty URL");
                }
                response.setPaymentUrl(url);
            } catch (Exception ex) {
                logger.error("Failed to create payment URL for booking {}: {}", bookingId, ex.getMessage(), ex);
                throw new RuntimeException("Failed to create payment URL: " + ex.getMessage());
            }
        }

        return response;
    }

    private String generateTicketCode(String bookingCode, String seatCode) {
        return bookingCode + "-" + seatCode;
    }

    public PageResponse<BookingHistoryResponse> getMyBookingHistory(
            int userId,
            String startDate, String endDate,
            Booking.PaymentStatus status, String movieTitle,
            int page, int perPage
    ) {
        if (page < 1) {
            page = 1;
        }
        if (perPage < 1) {
            perPage = 10;
        }
        if (startDate != null && !startDate.isBlank() && endDate != null && !endDate.isBlank()) {
            LocalDate start = LocalDate.parse(startDate);
            LocalDate end = LocalDate.parse(endDate);

            if (start.isAfter(end)) {
                throw new RuntimeException("Ngày bắt đầu phải trước ngày kết thúc!");
            }
        }

        return bookingRepository.searchBookings(
                userId, startDate, endDate, status, movieTitle, page, perPage
        );
    }

    public BookingDetailResponse getMyBookingByCode(int userId, String code) {
        var resp = bookingRepository.getMyBookingByCode(userId, code);
        if (resp == null || resp.getData() == null) {
            String msg = (resp != null && resp.getMessage() != null) ? resp.getMessage() : "Booking not found";
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, msg);
        }
        return resp.getData();
    }

    public BookingDetailResponse getBookingByCodeAdmin(String code) {
        var resp = bookingRepository.getBookingByCodeAdmin(code);
        if (resp == null || resp.getData() == null) {
            String msg = (resp != null && resp.getMessage() != null) ? resp.getMessage() : "Booking not found";
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, msg);
        }
        return resp.getData();
    }

    /**
     * Tạo đơn đặt vé trực tiếp tại quầy cho khách hàng vãng lai (CASH hoặc MOMO).
     */
    @Transactional
    public WalkInBookingResponse createWalkInBooking(WalkInBookingRequest request, User actor) {
        if (!request.getPaymentMethod().equals("CASH") && !request.getPaymentMethod().equals("MOMO")) {
            throw new RuntimeException("Walk-in customers can only use CASH or MOMO payment methods");
        }

        Showtime showtime = showtimeRepository.findBookableById(request.getShowtimeId());
        if (showtime == null) {
            throw new RuntimeException("Showtime không khả dụng");
        }

        for (Integer seatId : request.getSeatIds()) {
            if (bookingRepository.isSeatBooked(seatId, request.getShowtimeId())) {
                Seat seat = seatRepository.findById(seatId);
                throw new RuntimeException("Seat already booked: " +
                    (seat != null ? seat.getSeatCode() : seatId));
            }
        }

        BookingCalculateRequest calculateRequest = new BookingCalculateRequest();
        calculateRequest.setShowtimeId(request.getShowtimeId());
        calculateRequest.setSeatIds(request.getSeatIds());

        if (request.getCombos() != null && !request.getCombos().isEmpty()) {
            List<BookingCalculateRequest.ComboItem> calculateCombos = new ArrayList<>();
            for (WalkInBookingRequest.ComboItem walkInCombo : request.getCombos()) {
                if (walkInCombo.getComboId() == null || walkInCombo.getComboId() <= 0) {
                    continue;
                }
                BookingCalculateRequest.ComboItem calcCombo = new BookingCalculateRequest.ComboItem();
                calcCombo.setComboId(walkInCombo.getComboId());
                calcCombo.setQuantity(walkInCombo.getQuantity());
                calculateCombos.add(calcCombo);
            }
            if (!calculateCombos.isEmpty()) {
                calculateRequest.setCombos(calculateCombos);
            }
        }

        if (request.getProducts() != null && !request.getProducts().isEmpty()) {
            List<BookingCalculateRequest.ProductItem> calculateProducts = new ArrayList<>();
            for (WalkInBookingRequest.ProductItem walkInProduct : request.getProducts()) {
                if (walkInProduct.getProductId() == null || walkInProduct.getProductId() <= 0) {
                    continue;
                }
                BookingCalculateRequest.ProductItem calcProduct = new BookingCalculateRequest.ProductItem();
                calcProduct.setProductId(walkInProduct.getProductId());
                calcProduct.setQuantity(walkInProduct.getQuantity());
                calculateProducts.add(calcProduct);
            }
            calculateRequest.setProducts(calculateProducts);
        }

        calculateRequest.setVoucherCode(request.getVoucherCode());

        BookingCalculateResponse calculation = calculateBooking(calculateRequest);

        Booking booking = new Booking();
        booking.setBookingCode(bookingRepository.generateBookingCode());
        booking.setUserId(null);
        booking.setCreatedByStaffId(actor.getId());
        booking.setShowtimeId(request.getShowtimeId());
        booking.setTotalPrice(calculation.getTotalPrice());
        booking.setDiscountAmount(calculation.getDiscountAmount());
        booking.setPaymentMethod(Booking.PaymentMethod.valueOf(request.getPaymentMethod()));

        if (request.getPaymentMethod().equals("CASH")) {
            booking.setPaymentStatus(Booking.PaymentStatus.PAID);
            booking.setPaidAt(LocalDateTime.now());
        } else {
            booking.setPaymentStatus(Booking.PaymentStatus.PENDING);
        }

        if (request.getVoucherCode() != null && !request.getVoucherCode().isEmpty()) {
            Voucher voucher = voucherRepository.findByCode(request.getVoucherCode());
            if (voucher != null) {
                booking.setVoucherId(voucher.getId());
            }
        }

        int bookingId = bookingRepository.createBooking(booking);
        booking.setId(bookingId);

        List<WalkInBookingResponse.SeatInfo> seatInfos = new ArrayList<>();
        for (BookingCalculateResponse.PriceBreakdown.SeatDetail seatDetail :
             calculation.getBreakdown().getSeats()) {
            BookingSeat bookingSeat = new BookingSeat();
            bookingSeat.setBookingId(bookingId);
            bookingSeat.setSeatId(seatDetail.getSeatId());
            bookingSeat.setSeatPrice(seatDetail.getTotalPrice());
            bookingSeat.setTicketCode(generateTicketCode(booking.getBookingCode(), seatDetail.getSeatCode()));
            bookingRepository.createBookingSeat(bookingSeat);

            seatInfos.add(new WalkInBookingResponse.SeatInfo(
                seatDetail.getSeatId(),
                seatDetail.getSeatCode(),
                seatDetail.getSeatType(),
                seatDetail.getTotalPrice()
            ));
        }

        List<WalkInBookingResponse.ComboInfo> comboInfos = new ArrayList<>();
        if (request.getCombos() != null && !request.getCombos().isEmpty()) {
            for (WalkInBookingRequest.ComboItem comboItem : request.getCombos()) {
                if (comboItem.getComboId() == null || comboItem.getComboId() <= 0) {
                    continue;
                }
                Combo combo = comboRepository.findById(comboItem.getComboId());
                if (combo != null && combo.getPrice() != null) {
                    BookingConcession concession = new BookingConcession();
                    concession.setBookingId(bookingId);
                    concession.setComboId(combo.getId());
                    concession.setQuantity(comboItem.getQuantity());
                    concession.setPrice(combo.getPrice().multiply(new BigDecimal(comboItem.getQuantity())));
                    bookingRepository.createBookingConcession(concession);

                    comboInfos.add(new WalkInBookingResponse.ComboInfo(
                        combo.getId(),
                        combo.getName(),
                        comboItem.getQuantity(),
                        combo.getPrice()
                    ));
                }
            }
        }

        List<WalkInBookingResponse.ProductInfo> productInfos = new ArrayList<>();
        if (request.getProducts() != null && !request.getProducts().isEmpty()) {
            for (WalkInBookingRequest.ProductItem productItem : request.getProducts()) {
                Product product = productRepository.findById(productItem.getProductId());
                if (product != null && product.getPrice() != null) {
                    BookingConcession concession = new BookingConcession();
                    concession.setBookingId(bookingId);
                    concession.setProductId(product.getId());
                    concession.setQuantity(productItem.getQuantity());
                    concession.setPrice(product.getPrice().multiply(new BigDecimal(productItem.getQuantity())));
                    bookingRepository.createBookingConcession(concession);

                    productInfos.add(new WalkInBookingResponse.ProductInfo(
                        product.getId(),
                        product.getName(),
                        productItem.getQuantity(),
                        product.getPrice()
                    ));
                }
            }
        }

        WalkInBookingResponse response = new WalkInBookingResponse();
        response.setBookingId(bookingId);
        response.setBookingCode(booking.getBookingCode());
        response.setShowtimeId(booking.getShowtimeId());

        String movieTitle = "Unknown Movie";
        try {
            var movie = movieRepository.getMovieDetailById(showtime.getMovieId());
            if (movie != null && movie.getTitle() != null) {
                movieTitle = movie.getTitle();
            }
        } catch (Exception ex) {
            // Sử dụng tên mặc định nếu không truy vấn được thông tin phim
        }
        response.setMovieTitle(movieTitle);

        String roomName = "Unknown Room";
        String cinemaName = "Unknown Cinema";
        try {
            var room = roomRepository.findById(showtime.getRoomId());
            if (room != null) {
                if (room.getName() != null) {
                    roomName = room.getName();
                }
                try {
                    var cinema = cinemaRepository.findById(room.getCinemaId());
                    if (cinema != null && cinema.getName() != null) {
                        cinemaName = cinema.getName();
                    }
                } catch (Exception ex) {
                    // Sử dụng tên mặc định nếu không truy vấn được thông tin rạp
                }
            }
        } catch (Exception ex) {
            // Sử dụng tên mặc định nếu không truy vấn được thông tin phòng
        }
        response.setCinemaName(cinemaName);
        response.setRoomName(roomName);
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
            logger.info("Generating MOMO payment URL for walk-in booking {}", bookingId);
            try {
                String paymentUrl = paymentService.createPaymentUrlForBooking(booking, "MOMO");
                if (paymentUrl == null || paymentUrl.isBlank()) {
                    throw new RuntimeException("MOMO payment provider returned empty URL");
                }
                response.setPaymentUrl(paymentUrl);
                logger.info("Đã tạo URL thanh toán MoMo cho booking tại quầy {}", bookingId);
            } catch (Exception ex) {
                logger.error("Failed to create MOMO payment URL for walk-in booking {}: {}", bookingId, ex.getMessage(), ex);
                throw new RuntimeException("Failed to create MOMO payment URL: " + ex.getMessage());
            }
        }

        logger.info("Walk-in booking created successfully: {} by user: {}",
            booking.getBookingCode(), actor.getId());

        return response;
    }

    /**
     * Lấy thông tin giữ ghế và thời gian đếm ngược còn lại của booking.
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

        Showtime showtime = showtimeRepository.findById(booking.getShowtimeId());
        if (showtime != null) {
            Movie movie = movieRepository.findById(showtime.getMovieId());
            if (movie != null) {
                response.setMovieTitle(movie.getTitle());
            }

            Room room = roomRepository.findById(showtime.getRoomId());
            if (room != null) {
                response.setRoomName(room.getName());

                Cinema cinema = cinemaRepository.findById(room.getCinemaId());
                if (cinema != null) {
                    response.setCinemaName(cinema.getName());
                }
            }
        }

        List<BookingSeat> bookingSeats = bookingRepository.findBookingSeats(booking.getId());
        List<String> seatCodes = new ArrayList<>();
        LocalDateTime minExpiresAt = null;

        for (BookingSeat bs : bookingSeats) {
             Seat seat = seatRepository.findById(bs.getSeatId());
             if (seat != null) {
                 seatCodes.add(seat.getSeatCode());

                 LocalDateTime expiresAt = seatHoldRepository.getHoldExpiration(booking.getShowtimeId(), seat.getId());
                 if (expiresAt != null) {
                     if (minExpiresAt == null || expiresAt.isBefore(minExpiresAt)) {
                         minExpiresAt = expiresAt;
                     }
                 }
             }
        }

        response.setSeatCodes(String.join(", ", seatCodes));

        if (minExpiresAt != null) {
            response.setHoldExpiresAt(minExpiresAt);
            long diff = Duration.between(LocalDateTime.now(), minExpiresAt).getSeconds();
            response.setRemainingSeconds(diff > 0 ? diff : 0);
        } else {
            response.setRemainingSeconds(0);
        }

        return response;
    }
}

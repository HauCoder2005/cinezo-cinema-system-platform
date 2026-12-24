package com.cinezo.repositories;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.Date;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.transaction.TransactionStatus;
import org.springframework.transaction.support.DefaultTransactionDefinition;

import com.cinezo.dtos.movies.movie_review.admin.AdminReviewFilterDto;
import com.cinezo.dtos.pricing.AdminPriceAdjustmentFilterDto;
import com.cinezo.dtos.pricing.AdminPriceAdjustmentUpsertDto;
import com.cinezo.models.AuditLog;
import com.cinezo.models.Banner;
import com.cinezo.models.Booking;
import com.cinezo.models.BookingSeat;
import com.cinezo.models.Cinema;
import com.cinezo.models.Combo;
import com.cinezo.models.ComboItem;
import com.cinezo.models.Enum.DiscountType;
import com.cinezo.models.Enum.StaffScheduleStatus;
import com.cinezo.models.Enum.StaffScheduleSwapStatus;
import com.cinezo.models.Enum.StaffScheduleUrgentRequestStatus;
import com.cinezo.models.Enum.StaffScheduleUrgentRequestType;
import com.cinezo.models.Movie;
import com.cinezo.models.Otp;
import com.cinezo.models.Payment;
import com.cinezo.models.Post;
import com.cinezo.models.Product;
import com.cinezo.models.Room;
import com.cinezo.models.Seat;
import com.cinezo.models.StaffSchedule;
import com.cinezo.models.StaffScheduleSwapRequest;
import com.cinezo.models.StaffScheduleUrgentRequest;
import com.cinezo.models.User;
import com.cinezo.models.UserNotification;
import com.cinezo.models.Voucher;
import com.cinezo.models.WorkShift;
import com.cinezo.repositories.auth.OtpRepository;
import com.cinezo.repositories.auth.EmployeeSessionRepository;
import com.cinezo.repositories.booking.BookingRepository;
import com.cinezo.repositories.booking.BookingSeatRepository;
import com.cinezo.repositories.booking.SeatHoldRepository;
import com.cinezo.repositories.cinema.CinemaRepository;
import com.cinezo.repositories.cinema.RoomRepository;
import com.cinezo.repositories.cinema.SeatRepository;
import com.cinezo.repositories.concessions.ComboItemRepository;
import com.cinezo.repositories.concessions.ComboRepository;
import com.cinezo.repositories.concessions.ProductRepository;
import com.cinezo.repositories.content.BannerRepository;
import com.cinezo.repositories.content.PostRepository;
import com.cinezo.repositories.movies.MovieRepository;
import com.cinezo.repositories.movies.MovieReviewAdminRepository;
import com.cinezo.repositories.movies.MovieReviewRepository;
import com.cinezo.repositories.notification.UserNotificationRepository;
import com.cinezo.repositories.pricing.PriceAdjustmentAdminRepository;
import com.cinezo.repositories.pricing.VoucherRepository;
import com.cinezo.repositories.reporting.DashboardRepository;
import com.cinezo.repositories.reporting.InvoiceRepository;
import com.cinezo.repositories.showtime.ShowtimeRepository;
import com.cinezo.repositories.showtime.ShowtimeSchedulerAdminRepository;
import com.cinezo.repositories.showtime.ShowtimeSheetMapRepositories;
import com.cinezo.repositories.staff.ScheduleRepository;
import com.cinezo.repositories.staff.ShiftRepository;
import com.cinezo.repositories.staff.StaffScheduleSwapRequestRepository;
import com.cinezo.repositories.staff.StaffScheduleUrgentRequestRepository;
import com.cinezo.repositories.users.UserRepository;

@EnabledIfEnvironmentVariable(named = "PG_TEST_DB_URL", matches = "jdbc:postgresql://.*")
class PostgresRepositoryIntegrationTest {

    private static DriverManagerDataSource dataSource;
    private static DataSourceTransactionManager txManager;
    private static JdbcTemplate jdbc;

    private TransactionStatus txStatus;

    @BeforeAll
    static void initDataSource() {
        dataSource = new DriverManagerDataSource();
        dataSource.setDriverClassName("org.postgresql.Driver");
        dataSource.setUrl(System.getenv("PG_TEST_DB_URL"));
        dataSource.setUsername(System.getenv("PG_TEST_DB_USERNAME"));
        dataSource.setPassword(System.getenv("PG_TEST_DB_PASSWORD"));
        txManager = new DataSourceTransactionManager(dataSource);
        jdbc = new JdbcTemplate(dataSource);
    }

    @BeforeEach
    void beginTx() {
        txStatus = txManager.getTransaction(new DefaultTransactionDefinition());
    }

    @AfterEach
    void rollbackTx() {
        if (txStatus != null && !txStatus.isCompleted()) {
            txManager.rollback(txStatus);
        }
    }

    private int insertTestUser(String email, int roleId) {
        UserRepository userRepo = new UserRepository(jdbc);
        User user = new User();
        user.setRoleName(switch (roleId) { case 1 -> "ADMIN"; case 2 -> "CLIENT"; case 3 -> "STAFF"; case 4 -> "MANAGER"; default -> throw new IllegalArgumentException(); });
        user.setFullName("Test User");
        user.setEmail(email);
        user.setPassword("hashed_pw");
        user.setPhone("0901234567");
        user.setIsActive(1);
        assertEquals(1, userRepo.save(user));
        User loaded = userRepo.findByEmail(email);
        assertNotNull(loaded);
        return loaded.getId();
    }

    @Test
    void authAndUserRepositoriesWorkOnPostgres() {
        UserRepository userRepo = new UserRepository(jdbc);
        OtpRepository otpRepo = new OtpRepository(jdbc);
        EmployeeSessionRepository sessions = new EmployeeSessionRepository(jdbc);

        int userId = insertTestUser("pg_auth@test.local", 2);
        assertTrue(userRepo.existsByEmail("pg_auth@test.local"));
        assertNotNull(userRepo.findById(userId));
        assertNotNull(userRepo.findUserDetail(userId));
        assertFalse(userRepo.findUsers("CLIENT", null).isEmpty());
        userRepo.updateProfile(userId, "Updated Name", "0909999999");
        assertTrue(userRepo.countUsers(List.of("CLIENT"), null, "Updated") >= 1);
        assertFalse(userRepo.findPagedUsers(List.of("CLIENT"), null, "Updated", 0, 10).isEmpty());

        Otp otp = new Otp();
        otp.setEmail("pg_auth@test.local");
        otp.setCode("123456");
        otp.setPurpose(Otp.OtpPurpose.REGISTER);
        otp.setExpiresAt(LocalDateTime.now().plusMinutes(10));
        otpRepo.save(otp);
        assertTrue(otpRepo.findLatestValid("pg_auth@test.local", Otp.OtpPurpose.REGISTER).isPresent());
        assertEquals(1, otpRepo.countRecentRequests("pg_auth@test.local", 15, Otp.OtpPurpose.REGISTER));

        var now = java.time.Instant.now();
        sessions.insert(userRepo.findById(userId), "test-session-digest", now, now.plusSeconds(3600), "JUnit", "127.0.0.1");
        assertTrue(sessions.findValid("test-session-digest", now, now.minusSeconds(1800)).isPresent());
        sessions.delete("test-session-digest");
        assertEquals(0, sessions.deleteExpired(now, now.minusSeconds(1800)));
    }

    @Test
    void movieCinemaRoomSeatShowtimeAndBookingRepositoriesWorkOnPostgres() {
        int userId = insertTestUser("pg_booking@test.local", 2);

        MovieRepository movieRepo = new MovieRepository(jdbc);
        Movie movie = new Movie();
        movie.setTitle("Đường Về Nhà");
        movie.setShortDescription("Short");
        movie.setDescription("Desc");
        movie.setDurationMinutes(120);
        movie.setGenre(Movie.MovieGenre.DRAMA);
        movie.setLanguage("Vietnamese");
        movie.setFormat("2D");
        movie.setDirector("Director");
        movie.setCast("Actor A, Actor B");
        movie.setPosterUrl("movie/posters/test.jpg");
        movie.setAgeRating("T13");
        movie.setReleaseDate(new Date(System.currentTimeMillis() - 86_400_000L));
        movie.setEndDate(new Date(System.currentTimeMillis() + 864_000_000L));
        movie.setStatus(Movie.MovieStatus.NOW_SHOWING);

        int movieId = movieRepo.createNewMovieReturnId(movie);
        assertTrue(movieId > 0);
        assertNotNull(movieRepo.findById(movieId));
        assertNotNull(movieRepo.getMovieDetailById(movieId));
        assertEquals(1L, movieRepo.countMoviesAdmin("duong", Movie.MovieGenre.DRAMA));
        assertEquals(1, movieRepo.getAllMovieAdmin(1, 10, "duong", Movie.MovieGenre.DRAMA).size());
        assertEquals(1L, movieRepo.countMoviesComingSoonNowShowing("đường", null, Movie.MovieStatus.NOW_SHOWING));
        assertEquals(1, movieRepo.getAllMovieCommingSoon(1, 10, "đường", null, Movie.MovieStatus.NOW_SHOWING).size());
        assertTrue(movieRepo.updateMovieById(movieId, movie));

        // Verify Vietnamese genre parsing from raw DB string
        jdbc.update("UPDATE movie SET genre = 'Hài hước, Tình cảm' WHERE id = ?", movieId);
        Movie reloadedVn = movieRepo.findById(movieId);
        assertEquals(Movie.MovieGenre.COMEDY, reloadedVn.getGenre());

        CinemaRepository cinemaRepo = new CinemaRepository(jdbc);
        Cinema cinema = new Cinema();
        cinema.setName("Cinezo PG Test");
        cinema.setAddress("HCMC");
        cinema.setPhone("028123456");
        cinema.setDescription("Test cinema");
        assertEquals(1, cinemaRepo.insert(cinema));
        int cinemaId = cinemaRepo.findAllActive().get(0).getId();

        RoomRepository roomRepo = new RoomRepository(jdbc);
        Room room = new Room();
        room.setCinemaId(cinemaId);
        room.setName("Room 1");
        room.setType("2D");
        room.setTotalSeats(10);
        room.setStatus(1);
        room.setSeatLayout("{\"rows\":2,\"cols\":5}");
        int roomId = roomRepo.insert(room);
        assertTrue(roomId > 0);
        assertEquals(1, roomRepo.updateSeatLayout(roomId, "{\"rows\":2,\"cols\":6}", 12));

        SeatRepository seatRepo = new SeatRepository(jdbc);
        Seat seat = new Seat();
        seat.setRoomId(roomId);
        seat.setSeatCode("A1");
        seat.setSeatType(Seat.SeatType.STANDARD);
        seat.setExtraPrice(BigDecimal.ZERO);
        int seatId = seatRepo.insertSeat(seat);
        assertTrue(seatId > 0);

        ShowtimeSchedulerAdminRepository schedAdminRepo = new ShowtimeSchedulerAdminRepository(jdbc);
        LocalDateTime start = LocalDateTime.now().plusHours(2);
        LocalDateTime end = start.plusMinutes(120);
        int showtimeId = schedAdminRepo.insertShowtime(movieId, roomId, start, end, new BigDecimal("100000"));
        assertTrue(showtimeId > 0);
        assertFalse(schedAdminRepo.lockOverlaps(roomId, start, end, null).isEmpty());
        assertFalse(schedAdminRepo.findMovieOptions("Đường", "2D").isEmpty());

        ShowtimeRepository showtimeRepo = new ShowtimeRepository(jdbc);
        assertFalse(showtimeRepo.getShowtimesPublicGrouped(cinemaId, movieId, start.toLocalDate()).isEmpty());
        assertFalse(showtimeRepo.getCinemasWithShowtimesByMovieId(movieId, cinemaId).isEmpty());

        ShowtimeSheetMapRepositories sheetMapRepo = new ShowtimeSheetMapRepositories(jdbc);
        assertNotNull(sheetMapRepo.getShowtimeDetailWithSeatMap(showtimeId));

        SeatHoldRepository seatHoldRepo = new SeatHoldRepository(jdbc);
        assertTrue(seatHoldRepo.holdSeat(showtimeId, seatId, userId, "tok-pg-1", LocalDateTime.now().plusMinutes(5)));
        assertFalse(seatHoldRepo.holdSeat(showtimeId, seatId, userId, "tok-pg-blocked", LocalDateTime.now().plusMinutes(5)));
        jdbc.update("UPDATE seat_hold SET hold_expires_at = NOW() - INTERVAL '1 second' WHERE showtime_id = ? AND seat_id = ?",
                showtimeId, seatId);
        assertTrue(seatHoldRepo.holdSeat(showtimeId, seatId, userId, "tok-pg-renewed", LocalDateTime.now().plusMinutes(5)));
        assertEquals("tok-pg-renewed", jdbc.queryForObject(
                "SELECT hold_token FROM seat_hold WHERE showtime_id = ? AND seat_id = ?",
                String.class, showtimeId, seatId));
        assertEquals(1, jdbc.queryForObject(
                "SELECT COUNT(*) FROM seat_hold WHERE showtime_id = ? AND seat_id = ?",
                Integer.class, showtimeId, seatId));

        BookingRepository bookingRepo = new BookingRepository(jdbc);
        String code = bookingRepo.generateBookingCode();
        assertNotNull(code);
        assertTrue(code.startsWith("BK"));

        Booking booking = new Booking();
        booking.setBookingCode(code);
        booking.setUserId(userId);
        booking.setShowtimeId(showtimeId);
        booking.setDiscountAmount(BigDecimal.ZERO);
        booking.setTotalPrice(new BigDecimal("100000"));
        booking.setPaymentStatus(Booking.PaymentStatus.PENDING);
        booking.setPaymentMethod(Booking.PaymentMethod.VNPAY);
        int bookingId = bookingRepo.createBooking(booking);
        assertTrue(bookingId > 0);

        BookingSeat bs = new BookingSeat();
        bs.setBookingId(bookingId);
        bs.setSeatId(seatId);
        bs.setSeatPrice(new BigDecimal("100000"));
        bs.setTicketCode("TK-PG-001");
        bookingRepo.createBookingSeat(bs);

        var history = bookingRepo.searchBookings(
                userId,
                start.toLocalDate().minusDays(1).toString(),
                start.toLocalDate().plusDays(1).toString(),
                Booking.PaymentStatus.PENDING,
                "Đường",
                1,
                10
        );
        assertEquals(1, history.getData().size());
        assertEquals(1, history.getMeta().getTotal());
        assertEquals("A1", history.getData().get(0).getSeats());
        var sameDay = bookingRepo.searchBookings(userId, start.toLocalDate().toString(),
                start.toLocalDate().toString(), Booking.PaymentStatus.PENDING, null, 1, 10);
        assertEquals(1, sameDay.getMeta().getTotal());
        var previousDay = bookingRepo.searchBookings(userId, start.toLocalDate().minusDays(1).toString(),
                start.toLocalDate().minusDays(1).toString(), Booking.PaymentStatus.PENDING, null, 1, 10);
        assertEquals(0, previousDay.getMeta().getTotal());

        // Backdate created_at to test cancelExpiredPendingBookings (INTERVAL + DELETE USING)
        jdbc.update("UPDATE booking SET created_at = NOW() - INTERVAL '15 minutes' WHERE id = ?", bookingId);
        int canceled = bookingRepo.cancelExpiredPendingBookings(5);
        assertEquals(1, canceled);
        assertEquals(Booking.PaymentStatus.CANCELLED, bookingRepo.findById(bookingId).getPaymentStatus());

        // Payment, Invoice, Dashboard, AuditLog
        Payment payment = new Payment();
        payment.setBookingId(bookingId);
        payment.setAmount(new BigDecimal("100000"));
        payment.setMethod(com.cinezo.models.Enum.PaymentMethod.VNPAY);
        payment.setStatus(com.cinezo.models.Enum.PaymentStatus.SUCCESS);
        payment.setPaidAt(LocalDateTime.now());
        int paymentId = bookingRepo.createPayment(payment);
        assertTrue(paymentId > 0);

        InvoiceRepository invoiceRepo = new InvoiceRepository(jdbc);
        Map<String, Object> invoice = invoiceRepo.findInvoiceByBookingCode(code);
        assertNotNull(invoice);
        assertEquals(1, invoiceRepo.findSeatsByBookingId(bookingId).size());
        String today = LocalDate.now().toString();
        assertTrue(invoiceRepo.countInvoices(code, null, today, today, cinemaId) >= 1);
        assertFalse(invoiceRepo.searchInvoices(code, null, today, today, cinemaId, 1, 10).isEmpty());
        String yesterday = LocalDate.now().minusDays(1).toString();
        assertEquals(0, invoiceRepo.countInvoices(code, null, yesterday, yesterday, cinemaId));

        DashboardRepository dashboardRepo = new DashboardRepository(jdbc);
        AuditLog audit = new AuditLog();
        audit.setUserId(userId);
        audit.setAction("PG_TEST");
        audit.setResourceType("BOOKING");
        audit.setResourceId(String.valueOf(bookingId));
        audit.setDetails("{\"ok\":true}");
        audit.setCreatedAt(LocalDateTime.now());
        assertTrue(dashboardRepo.insertAuditLog(audit));
        dashboardRepo.findCinemaIdByEmail("pg_booking@test.local");
        dashboardRepo.findDailyRevenue(LocalDate.now().minusDays(1), LocalDate.now().plusDays(1), cinemaId, movieId);
        dashboardRepo.findMovieRevenueRanking(LocalDate.now().minusDays(1), LocalDate.now().plusDays(1), cinemaId, movieId);
        dashboardRepo.findCinemaRevenueRanking(LocalDate.now().minusDays(1), LocalDate.now().plusDays(1), cinemaId, movieId);

        BookingSeatRepository bookingSeatRepo = new BookingSeatRepository(jdbc);
        assertFalse(bookingSeatRepo.isSeatSold(showtimeId, seatId));
    }

    @Test
    void concessionsContentReviewsPricingStaffAndNotificationRepositoriesWorkOnPostgres() {
        int userId = insertTestUser("pg_misc@test.local", 2);
        int staffId = insertTestUser("pg_staff@test.local", 3);
        int staffId2 = insertTestUser("pg_staff2@test.local", 3);

        ProductRepository productRepo = new ProductRepository(jdbc);
        Product product = new Product();
        product.setName("Popcorn L");
        product.setDescription("Large");
        product.setPrice(new BigDecimal("50000"));
        product.setStock(100);
        product.setIsActive(1);
        product.setCreatedAt(LocalDateTime.now());
        int productId = productRepo.createReturningId(product);
        assertTrue(productId > 0);

        ComboRepository comboRepo = new ComboRepository(jdbc);
        Combo combo = new Combo();
        combo.setName("Combo Duo");
        combo.setDescription("2 Drinks + 1 Popcorn");
        combo.setPrice(new BigDecimal("99000"));
        combo.setIsActive(1);
        combo.setCreatedAt(LocalDateTime.now());
        int comboId = comboRepo.create(combo);
        assertTrue(comboId > 0);
        assertFalse(comboRepo.findAllActive().isEmpty());

        ComboItemRepository comboItemRepo = new ComboItemRepository(jdbc);
        ComboItem ci = new ComboItem();
        ci.setComboId(comboId);
        ci.setProductId(productId);
        ci.setQuantity(1);
        assertEquals(1, comboItemRepo.create(ci));
        assertFalse(comboItemRepo.findComboNamesByProductId(productId).isEmpty());

        BannerRepository bannerRepo = new BannerRepository(jdbc);
        Banner banner = new Banner();
        banner.setTitle("PG Banner");
        banner.setImageUrl("banner/test.jpg");
        banner.setLinkUrl("/movies");
        banner.setPosition(Banner.BannerPosition.HOME);
        banner.setIsActive(true);
        banner.setCreatedAt(LocalDateTime.now());
        assertEquals(1, bannerRepo.create(banner));
        assertFalse(bannerRepo.findActiveByPosition(Banner.BannerPosition.HOME, 5).isEmpty());

        PostRepository postRepo = new PostRepository(jdbc);
        Post post = new Post();
        post.setTitle("PG Post");
        post.setSlug("pg-post-test");
        post.setExcerpt("Excerpt");
        post.setContent("Content");
        post.setCategory("NEWS");
        post.setPublished(true);
        post.setPublishedAt(LocalDateTime.now().minusMinutes(1));
        post.setCreatedAt(LocalDateTime.now());
        int postId = postRepo.create(post);
        assertTrue(postId > 0);
        assertEquals(1L, postRepo.countAllPublished());
        assertTrue(postRepo.findPublishedById(postId).isPresent());
        assertEquals(1, postRepo.updateStatus(postId, false, null));

        PriceAdjustmentAdminRepository priceRepo = new PriceAdjustmentAdminRepository(jdbc);
        AdminPriceAdjustmentUpsertDto pa = new AdminPriceAdjustmentUpsertDto();
        pa.setName("Weekend Surcharge");
        pa.setAdjustmentType("AMOUNT");
        pa.setValue(new BigDecimal("15000"));
        pa.setApplyOnDays("Sat,Sun");
        pa.setIsActive(true);
        Integer paId = priceRepo.create(pa);
        assertNotNull(paId);
        assertTrue(priceRepo.existsActiveOverlapDays(null, "AMOUNT", "Sun"));
        AdminPriceAdjustmentFilterDto paFilter = new AdminPriceAdjustmentFilterDto();
        paFilter.setIsActive(true);
        assertFalse(priceRepo.findAll(paFilter).isEmpty());
        assertTrue(priceRepo.updateActive(paId, false));

        VoucherRepository voucherRepo = new VoucherRepository(jdbc);
        Voucher voucher = new Voucher();
        voucher.setCode("PGVOUCHER");
        voucher.setDescription("10% off");
        voucher.setDiscountType(DiscountType.PERCENT);
        voucher.setDiscountValue(new BigDecimal("10"));
        voucher.setMinOrderAmount(new BigDecimal("50000"));
        voucher.setStartAt(LocalDateTime.now());
        voucher.setEndAt(LocalDateTime.now().plusDays(10));
        voucher.setUsageLimit(100);
        voucher.setUsedCount(0);
        voucher.setCreatedAt(LocalDateTime.now());
        assertEquals(1, voucherRepo.create(voucher));
        assertNotNull(voucherRepo.findByCode("PGVOUCHER"));

        // Reviews (admin + client)
        MovieReviewAdminRepository reviewAdminRepo = new MovieReviewAdminRepository(jdbc);
        AdminReviewFilterDto revFilter = new AdminReviewFilterDto();
        revFilter.setHidden(false);
        assertEquals(0L, reviewAdminRepo.countAllReviews(revFilter));
        assertTrue(reviewAdminRepo.findAllReviews(revFilter, 1, 10).isEmpty());
        MovieReviewRepository reviewRepo = new MovieReviewRepository(jdbc);
        assertNotNull(reviewRepo.getAllReview());
        assertNotNull(reviewRepo.getAllRating(10, 0));

        // Staff & Notifications
        ShiftRepository shiftRepo = new ShiftRepository(jdbc);
        WorkShift shift = new WorkShift();
        shift.setName("Morning PG");
        shift.setStartTime(LocalTime.of(8, 0));
        shift.setEndTime(LocalTime.of(12, 0));
        shift.setCreatedAt(LocalDateTime.now());
        int shiftId = shiftRepo.create(shift);
        assertTrue(shiftId > 0);

        ScheduleRepository schedRepo = new ScheduleRepository(jdbc, true);
        StaffSchedule schedule = new StaffSchedule();
        schedule.setStaffId(staffId);
        schedule.setShiftId(shiftId);
        schedule.setWorkDate(LocalDate.now());
        schedule.setStatus(StaffScheduleStatus.ASSIGNED);
        int scheduleId = schedRepo.create(schedule);
        assertTrue(scheduleId > 0);
        assertFalse(schedRepo.findByCinemaAndRange(null, LocalDate.now().minusDays(1), LocalDate.now().plusDays(1), null, null).isEmpty());

        StaffScheduleSwapRequestRepository swapRepo = new StaffScheduleSwapRequestRepository(jdbc, true);
        StaffScheduleSwapRequest swap = new StaffScheduleSwapRequest();
        swap.setScheduleId(scheduleId);
        swap.setRequesterStaffId(staffId);
        swap.setTargetStaffId(staffId2);
        swap.setStatus(StaffScheduleSwapStatus.PENDING_ADMIN_APPROVAL);
        swap.setNote("Swap please");
        int swapId = swapRepo.create(swap);
        assertTrue(swapId > 0);
        assertFalse(swapRepo.findPendingReviewByCinema(null).isEmpty());

        StaffScheduleUrgentRequestRepository urgentRepo = new StaffScheduleUrgentRequestRepository(jdbc, true);
        StaffScheduleUrgentRequest urgent = new StaffScheduleUrgentRequest();
        urgent.setScheduleId(scheduleId);
        urgent.setRequesterStaffId(staffId);
        urgent.setType(StaffScheduleUrgentRequestType.LATE_ARRIVAL);
        urgent.setStatus(StaffScheduleUrgentRequestStatus.PENDING_ADMIN_APPROVAL);
        urgent.setReason("Traffic");
        urgent.setExpectedArrivalTime(LocalTime.of(8, 30));
        int urgentId = urgentRepo.create(urgent);
        assertTrue(urgentId > 0);
        assertFalse(urgentRepo.findByReviewCinema(null, StaffScheduleUrgentRequestStatus.PENDING_ADMIN_APPROVAL).isEmpty());

        UserNotificationRepository notifRepo = new UserNotificationRepository(jdbc, true);
        UserNotification notif = new UserNotification();
        notif.setRecipientUserId(userId);
        notif.setType("SYSTEM");
        notif.setTitle("Hello PG");
        notif.setMessage("Welcome");
        notif.setRead(false);
        notif.setCreatedAt(LocalDateTime.now());
        int notifId = notifRepo.create(notif);
        assertTrue(notifId > 0);
        assertEquals(1, notifRepo.countUnreadByRecipient(userId));
        assertEquals(1, notifRepo.markAsRead(notifId, userId, LocalDateTime.now()));
    }
}

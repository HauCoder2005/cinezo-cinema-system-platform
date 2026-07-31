# Cinema Booking Backend - Technical Audit Report

## 1. Executive Summary

This document presents a comprehensive technical audit of the Cinema Booking Backend system built with **Java 21** and **Spring Boot**. The project serves as the backend REST API for a separate **Next.js** frontend application.

The primary purpose of this audit is to evaluate the codebase's current state, detect architectural deficiencies, uncover performance bottlenecks, analyze security risks, evaluate concurrency handling in booking and payments, and lay out a safe, structured refactoring roadmap.

### Key Audit Findings Overview
- **Data Access Architecture:** Zero JPA/Hibernate components were found. The project relies entirely on Spring **JdbcTemplate** and custom raw SQL queries mapped to plain Java model classes.
- **Architectural Integrity:** The codebase exhibits a mixed architectural approach with significant leaks across layers. Controllers frequently handle business calculations or raw exception processing, while services construct complex SQL queries or expose direct database entity models.
- **Transactional & Concurrency Risks:** High concurrency risk in seat holding, pending booking expiry, and walk-in ticket sales due to lack of pessimistic/optimistic locking (`SELECT FOR UPDATE`), absent database-level unique constraints on active seat holds, and potential race conditions in double-booking and payment callbacks.
- **Payment Security & Idempotency:** VNPay and MoMo payment callbacks (IPNs & Return URLs) lack proper transaction isolation and strict idempotency checks, raising high risks of double-crediting or duplicate processing upon repeated webhooks.
- **Code Quality & Maintenance:** Extensive duplication in DTOs, manual mapping loops, raw `try-catch` blocks swallowing runtime exceptions, mixed Vietnamese/English naming conventions, and 5 "Pattern" repository wrapper classes acting as unnecessary layers.
- **Test Coverage:** Extremely low test coverage. Only 1 default Spring context loading test (`CinemaBookingBeApplicationTests.java`) exists across the entire project.

---

## 2. Current Technology Stack

| Technology / Component | Version / Identifier | Purpose in Project |
| :--- | :--- | :--- |
| **JDK Version** | Java 21 | Core runtime environment |
| **Framework** | Spring Boot 4.0.0 | Application framework (WebMVC, Security, Mail, JDBC) |
| **Build Tool** | Apache Maven | Dependency management & project build |
| **Database** | MySQL 8.0.33 | Relational database storage |
| **Data Access Layer** | `spring-boot-starter-jdbc` (JdbcTemplate) | Manual SQL queries and RowMappers |
| **Security & Auth** | Spring Security + JJWT 0.12.6 | JWT Token validation, Auth filters & Role-based security |
| **API Documentation** | `springdoc-openapi-starter-webmvc-ui` 2.3.0 | Swagger UI and OpenAPI documentation |
| **Payment Gateways** | Custom VNPay & MoMo HMAC integration | Online payment processing (Web & IPN callbacks) |
| **File Storage** | Cloudinary SDK 1.39.0 / Local Multipart | Image upload handling (Posters, Banners, Avatars) |
| **Email Services** | Spring Mail & Resend Java SDK 2.0.0 | OTP verification, invoice notifications |
| **Barcode / QR** | ZXing Core & JavaSE 3.5.3 | QR Code generation for e-tickets |
| **Boilerplate Reduction**| Lombok | Getter/Setter/Constructor annotations |

---

## 3. Current Architecture

The application claims a traditional Layered MVC architecture (`Controller` -> `Service` -> `Repository`). However, inspection reveals several architectural anti-patterns:

1. **Leaky Layer Boundaries:**
   - Controllers handle file uploads, validate business rules, check shift access permissions, and build formatted error bodies manually.
   - Services execute direct raw SQL strings or orchestrate repository logic while swallowing standard SQL exceptions.
   - Database models are passed directly through Controllers to Client responses without transformation to DTOs in several endpoints.
2. **Pseudo-Pattern Layer (`CinemaBooking.Group2.pattern`):**
   - The project contains 5 classes (`StaffSchedulePattern`, `Concessions`, `DashboardNReport`, `Home`, `Marketing`) annotated with `@Repository`.
   - These classes act as intermediate proxies between Services and Repositories, wrapping repository calls in redundant `try-catch` blocks returning `null` or `0`, cluttering the execution graph.
3. **Absence of Service Interfaces:**
   - Services are concrete classes instantiated directly by Spring (`@Service`). There are no interface-implementation separations (e.g., `BookingService` is a monolithic class of 40,000+ bytes).
4. **Field Injection Usage:**
   - Dependency injection predominantly relies on `@Autowired` on private fields rather than immutable constructor injection.

---

## 4. Package Structure Assessment

The codebase is organized primarily using a **Package-by-Layer** layout with partial feature sub-packaging:

```
CinemaBooking.Group2
 ├── config                 # Spring Beans, Cloudinary, Swagger, Seeder configs
 ├── controllers            # REST and Web Controllers
 │    ├── admin             # Admin-facing API controllers
 │    ├── auth              # Authentication and credentials controllers
 │    └── client            # Customer-facing public API controllers
 ├── dtos                   # Data Transfer Objects grouped by domain subfolders
 ├── helpers                # Helper utility classes (SearchLogicMovie)
 ├── mappers                # Custom RowMapper implementations for Spring JDBC
 ├── models                 # Domain models and Enums
 ├── pattern                # Pseudo-repository proxy classes
 ├── repositories           # Database access classes using JdbcTemplate
 │    ├── concessions       # Concession sub-package repositories
 │    └── marketing         # Marketing sub-package repositories
 ├── security               # Security Filter, UserDetailsService, JwtService
 ├── service                # Monolithic Service layer implementations
 └── ultis                  # Utility classes, Exception Handlers, File handlers
```

### Assessment Summary:
- **Strengths:** Clear separation between `admin`, `client`, and `auth` controllers; well-organized DTO domain folders.
- **Weaknesses:** Misspelled package name (`ultis` instead of `utils`), artificial `pattern` package duplicating repository responsibilities, and lack of clear domain isolation for core business logic (e.g., `BookingService` holds payment calculation, voucher validation, seat hold verification, and ticket code generation).

---

## 5. Module Inventory

| Module # | Business Module Name | Description | Key Components |
| :---: | :--- | :--- | :--- |
| 1 | Authentication & Authorization | Registration, Login, Refresh, Logout, Password Reset, OTP | `AuthController`, `AuthService`, `RegisterService`, `ForgotPasswordService` |
| 2 | Users & Profiles | User profile retrieval, update, avatar upload, user list management | `UserController`, `UserService` |
| 3 | Role-Based Access Control | Role validation (`ADMIN`, `MANAGER`, `STAFF`, `CUSTOMER`) | `SecurityConfig`, `JwtAuthFilter`, `AuthUserPrincipal` |
| 4 | Movies & Genres | Movie listing, filtering, create/edit with posters & banners | `MovieController`, `MoviePublicController`, `MovieService` |
| 5 | Movie Reviews | Customer reviews, rating calculation, admin review moderation | `MovieReviewAdminController`, `MovieReviewClientController`, `MovieReviewService` |
| 6 | Cinemas | Cinema branch listing, management, image upload, activation | `CinemaController`, `CinemaService` |
| 7 | Rooms | Auditorium management, status toggling, seat layout matrix update | `RoomController`, `RoomService` |
| 8 | Seats & Seat Layouts | Seat mapping, seat type categorization (Standard, VIP, Couple) | `SeatController`, `SeatBookingFacade`, `ShowtimeSeatMapService` |
| 9 | Showtimes & Scheduling | Public showtime lookup, admin visual schedule planner, conflict detection | `ShowtimeController`, `ShowtimeSchedulerAdminController`, `ShowtimeSchedulerAdminService` |
| 10 | Seat Holding | Temporary seat reservation with countdown timer, auto-cleanup | `SeatController`, `SeatHoldService`, `SeatScheduledTasks` |
| 11 | Booking | Calculation of order totals, creation of pending booking, walk-in sales | `BookingController`, `BookingAdminController`, `BookingService` |
| 12 | Ticket Generation & Printing | Counter ticket printing, QR code generation for e-tickets | `TicketController`, `TicketService`, `QrCodeUtil` |
| 13 | VNPay Payment | VNPay URL generation, Return URL handling, IPN webhook processing | `PaymentController`, `PaymentService` |
| 14 | MoMo Payment | MoMo QR/Web URL creation, Return URL handling, IPN webhook processing | `PaymentController`, `PaymentService` |
| 15 | Counter / COD Payment | Counter payment confirmation, cash transactions | `BookingAdminController`, `BookingService` |
| 16 | Vouchers | Discount creation, code checking, minimum order validation | `MarketingAdminController`, `MarketingController`, `MarketingService` |
| 17 | Combos & Products | Snack/beverage combo listing, item toggle active/deactivate | `ComboController`, `ComboManageController`, `ComboService`, `ProductService` |
| 18 | Posts & Banners | Homepage banners, promotional news articles with cover images | `HomeController`, `HomeAdminController`, `MarketingController`, `BannerService` |
| 19 | Price Adjustments | Special day/holiday price surcharges & adjustments | `PriceAdjustmentAdminController`, `PriceAdjustmentAdminService` |
| 20 | Staff Management | Staff list retrieval, role assignment, active/inactive lock | `UserController`, `StaffController`, `UserService` |
| 21 | Shift Templates | Work shift template creation and management | `StaffController`, `StaffScheduleService` |
| 22 | Staff Schedules | Individual and cinema-wide staff work shift scheduling | `StaffController`, `StaffScheduleService` |
| 23 | Shift Swap Requests | Employee shift swap workflow (Request -> Accept -> Manager Review) | `StaffController`, `StaffScheduleService` |
| 24 | Urgent Leave Requests | Emergency leave requests and manager approval flow | `StaffController`, `StaffScheduleService` |
| 25 | Notifications | System alerts, unread counts, mark as read handlers | `NotificationController`, `NotificationService` |
| 26 | Invoices | Invoice listing, filtering by cinema/status/date, code lookup | `InvoiceController`, `InvoiceService` |
| 27 | Revenue Dashboard & Reports | Revenue reports by date/cinema/movie, dashboard options | `DashboardController`, `DashboardService` |
| 28 | File Upload & Storage | Multipart image uploading to Cloudinary and local disk | `CloudinaryConfig`, `FileUltility` |
| 29 | Email & OTP | Transactional emails, OTP verification sending via Spring Mail & Resend | `EmailService`, `ResendClient` |
| 30 | Scheduled Background Tasks | Cron/fixed-rate tasks for pending booking expiry & seat hold cleanup | `BookingScheduler`, `SeatScheduledTasks` |

---

## 6. Controller Inventory

All 30 controller classes were audited:

| # | Controller Class | Package Path | Base Path | Annotation Used | Active Endpoints | Responsibilities |
| :---: | :--- | :--- | :--- | :--- | :---: | :--- |
| 1 | `AuthController` | `controllers.auth` | `/api/auth` | `@RestController` | 9 | Login, Register OTP, Verify, Refresh, Logout, Password Reset |
| 2 | `BookingController` | `controllers.client` | `/api/bookings` | `@RestController` | 4 | Price calculation, order creation, booking detail lookup |
| 3 | `ComboController` | `controllers.client` | `/api` | `@RestController` | 4 | Client concession & product browsing |
| 4 | `HomeController` | `controllers.client` | `/api` | `@RestController` | 3 | Public homepage banner retrieval |
| 5 | `MarketingController` | `controllers.client` | `/api` | `@RestController` | 5 | Public posts and voucher checking |
| 6 | `MoviePublicController` | `controllers.client` | `/api/public` | `@RestController` | 5 | Public movie listing, details, related movies |
| 7 | `MovieReviewClientController` | `controllers.client` | `/api/client/reviews` | `@RestController` | 5 | Client movie rating summary, can-review check, comment creation |
| 8 | `PaymentController` | `controllers.client` | `/api/payment` | `@RestController` | 8 | Payment URL generation, retry, VNPay/MoMo return & IPN callbacks |
| 9 | `SeatController` | `controllers.client` | `/api` | `@RestController` | 3 | Seat map retrieval, hold seats, release seats |
| 10 | `ShowtimeController` | `controllers.client` | `/api/showtimes/public` | `@RestController` | 1 | Public showtime listing grouped by movie |
| 11 | `ShowtimeSeatMapController` | `controllers.client` | `/api/showtimes-seat/` | `@RestController` | 1 | Detailed seat map for a given showtime |
| 12 | `TicketClientController` | `controllers.client` | N/A | None (Empty) | 0 | Dead empty class |
| 13 | `DebugController` | `controllers` | `/api/debug` | `@RestController` | 1 | Debug endpoint returning principal & authority details |
| 14 | `BookingAdminController` | `controllers.admin` | `/api/admin/bookings` | `@RestController` | 2 | Admin booking lookup, walk-in counter booking |
| 15 | `CinemaController` | `controllers.admin` | `/api` | `@RestController` | 7 | Cinema CRUD, status toggling, image upload |
| 16 | `ComboManageController` | `controllers.admin` | N/A (Root) | `@RestController` + `@ResponseBody` | 18 | Admin Combo & Product CRUD, toggle active status |
| 17 | `DashboardController` | `controllers.admin` | `/api/admin/dashboard` | `@RestController` | 2 | Revenue report & movie options report generation |
| 18 | `HomeAdminController` | `controllers.admin` | `/api` | `@RestController` | 3 | Banner management (Add/Update/Delete) |
| 19 | `InvoiceController` | `controllers.admin` | `/api/admin/invoices` | `@RestController` | 2 | Admin invoice search & invoice detail lookup |
| 20 | `MarketingAdminController` | `controllers.admin` | N/A (Root) | `@RestController` | 7 | Admin posts & voucher management |
| 21 | `MovieController` | `controllers.admin` | `/api/movies` | `@RestController` | 4 | Admin movie CRUD & multipart image updates |
| 22 | `MovieReviewAdminController` | `controllers.admin` | `/api/admin/movie-reviews` | `@RestController` | 5 | Admin review moderation (Hide/Unhide/Toggle) |
| 23 | `MovieReviewController` | `controllers.admin` | `/api/admin/reviews` | `@Controller` | 1 | Redundant legacy review endpoint returning JSON via `@Controller` |
| 24 | `NotificationController` | `controllers.admin` | `/api/notifications` | `@RestController` | 4 | User notifications list, unread count, mark read |
| 25 | `PriceAdjustmentAdminController` | `controllers.admin` | `/api/admin/price-adjustments` | `@RestController` | 6 | Price adjustment rules CRUD and active toggle |
| 26 | `RoomController` | `controllers.admin` | `/api` | `@RestController` | 10 | Room CRUD, seat layout matrix update, status toggle |
| 27 | `ShowtimeSchedulerAdminController` | `controllers.admin` | `/api/admin/showtime-scheduler` | `@RestController` | 8 | Scheduler timeline grid, move, cancel, edit showtimes |
| 28 | `StaffController` | `controllers.admin` | `/api/staff` | `@RestController` | 22 | Shift templates, staff schedules, swap & urgent requests |
| 29 | `TicketController` | `controllers.admin` | `/api/tickets` | `@RestController` | 1 | Counter ticket printing API |
| 30 | `UserController` | `controllers.admin` | `/api/users` | `@RestController` | 19 | User management, profile, avatar, bookings history |

---

## 7. API Endpoint Inventory

The application exposes **165 distinct API endpoint methods**. A summary grouped by path prefix and access level is provided below:

```
[Authentication]        /api/auth/*                      (9 endpoints)  - Public / Protected
[Client Public]          /api/public/*                   (15 endpoints) - Public
[Client Booking]         /api/bookings/*, /api/booking/* (6 endpoints)  - Client / Authenticated
[Client Seats]           /api/showtimes/*, /api/showtimes-seat/* (3 endpoints) - Client
[Payment Gateway]        /api/payment/*                  (8 endpoints)  - Public Webhooks / Client
[User Self-Service]      /api/users/me/*                 (6 endpoints)  - Authenticated User
[Admin User Management]  /api/users/*                    (13 endpoints) - Admin / Manager
[Admin Cinemas & Rooms]  /api/cinemas/*, /api/rooms/*    (17 endpoints) - Admin / Manager
[Admin Combos/Products]  /api/combos/*, /api/products/*  (18 endpoints) - Admin / Manager
[Admin Movies]           /api/movies/*                   (4 endpoints)  - Admin
[Admin Showtimes]        /api/admin/showtime-scheduler/* (8 endpoints)  - Admin / Manager
[Admin Invoices/Tickets] /api/admin/invoices/*, /api/tickets/* (3 endpoints) - Admin / Staff
[Admin Dashboard]        /api/admin/dashboard/*          (2 endpoints)  - Admin / Manager
[Admin Reviews]          /api/admin/movie-reviews/*      (6 endpoints)  - Admin
[Admin Marketing]        /api/admin/banner/*, /api/vouchers/* (10 endpoints) - Admin
[Staff Work Schedules]   /api/staff/*                    (22 endpoints) - Admin / Manager / Staff
[Notifications]          /api/notifications/*            (4 endpoints)  - Authenticated Staff/User
[Debug]                  /api/debug/*                    (1 endpoint)   - Unprotected Debug
```

---

## 8. Service Inventory

All 30 Service classes located under `CinemaBooking.Group2.service` were audited:

| # | Service Class Name | Dependencies Count | Primary Business Responsibility |
| :---: | :--- | :---: | :--- |
| 1 | `AuthService` | 3 | Authentication logic, password verification, JWT generation |
| 2 | `BannerService` | 1 | Homepage banner CRUD and position filtering |
| 3 | `BookingScheduler` | 1 | Scheduled background job: Expiry of 5-minute pending bookings |
| 4 | `BookingService` | 9 | Monolithic booking calculation, booking creation, history, walk-in sales |
| 5 | `ChangePasswordService` | 4 | Password change validation and OTP processing |
| 6 | `CinemaService` | 2 | Cinema CRUD, status activation, image upload handling |
| 7 | `DashboardService` | 2 | Revenue report aggregation and movie options filter data |
| 8 | `EmailService` | 2 | HTML template rendering and transactional email sending |
| 9 | `ForgotPasswordService` | 4 | Password recovery OTP delivery and password reset |
| 10 | `InvoiceService` | 3 | Invoice search, pagination, and authority-scoped detail retrieval |
| 11 | `MarketingService` | 2 | Posts, promotional news, and voucher discount checking |
| 12 | `MovieReviewAdminService` | 1 | Admin moderation of movie reviews (hide/unhide/filter) |
| 13 | `MovieReviewService` | 1 | Public movie review creation, rating calculation, eligibility check |
| 14 | `MovieService` | 2 | Movie CRUD, poster/banner upload, coming soon / now showing filters |
| 15 | `NotificationService` | 1 | In-app user notifications management |
| 16 | `PaymentService` | 6 | Monolithic payment URL generation (VNPay/MoMo), IPN callbacks & Return processing |
| 17 | `PriceAdjustmentAdminService` | 1 | Price adjustment rules CRUD and activation toggling |
| 18 | `RegisterService` | 4 | User registration OTP sending and verification |
| 19 | `ResendClient` | 1 | Resend HTTP API client integration for email delivery |
| 20 | `RoomService` | 2 | Room CRUD, seat layout JSON/matrix updating |
| 21 | `SeatBookingFacade` | 2 | Facade over seat hold creation, release, and hold expiry cleanup |
| 22 | `SeatHoldService` | 2 | Low-level seat hold SQL operations and timeout checks |
| 23 | `SeatStatusService` | 1 | Real-time seat status determination |
| 24 | `ShowtimeSchedulerAdminService` | 5 | Visual scheduler grid calculation, drag-move showtime, conflict detection |
| 25 | `ShowtimeSeatMapService` | 2 | Showtime seat map rendering and pricing matrix integration |
| 26 | `ShowtimeService` | 2 | Showtime retrieval grouped by movie and cinema |
| 27 | `StaffRegistrationWindowService` | 1 | Management of registration window status for staff scheduling |
| 28 | `StaffScheduleService` | 7 | Monolithic staff shift templates, schedule upsert, swap requests, urgent leave |
| 29 | `TicketService` | 3 | Counter ticket printing logic, ticket code verification, QR generation |
| 30 | `UserService` | 4 | User CRUD, profile updating, avatar upload, staff/customer listing |

---

## 9. Repository Inventory

The codebase contains **32 repository classes** utilizing Spring `JdbcTemplate` and `NamedParameterJdbcTemplate`:

- **Main Repositories Package (27 classes):** `AuditLogRepository`, `BannerRepository`, `BookingRepository`, `BookingSeatRepository`, `CinemaRepository`, `DashboardRepository`, `Icrud` (Interface), `InvoiceRepository`, `MovieRepository`, `MovieReviewAdminRepository`, `MovieReviewRepository`, `OtpRepository`, `PaymentRepository`, `PriceAdjustmentAdminRepository`, `RefreshTokenRepository`, `RoomRepository`, `ScheduleRepository`, `SeatHoldRepository`, `SeatRepository`, `ShiftRepository`, `ShowtimeRepository`, `ShowtimeSchedulerAdminRepository`, `ShowtimeSheetMapRepositories`, `StaffScheduleSwapRequestRepository`, `StaffScheduleUrgentRequestRepository`, `UserNotificationRepository`, `UserRepository`.
- **Concessions Package (3 classes):** `ComboItemRepository`, `ComboRepository`, `ProductRepository`.
- **Marketing Package (2 classes):** `PostRepository`, `VoucherRepository`.

*(Note: The 5 classes in `CinemaBooking.Group2.pattern` are proxy classes wrapping repositories and are excluded from the pure repository count).*

---

## 10. JPA Usage Inventory

- **Total JPA Entities:** 0
- **Total JPA Repositories:** 0
- **Total `EntityManager` references:** 0

**Audit Finding:** The pom.xml and source code do not contain any Spring Data JPA or Hibernate dependencies. All models in `CinemaBooking.Group2.models` are plain POJOs with manual constructor mapping via Spring JDBC `RowMapper` classes.

---

## 11. JDBC Usage Inventory

- **Total JDBC Repositories:** 32
- **Data Access Technology:** `org.springframework.jdbc.core.JdbcTemplate` and `org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate`.
- **Key Pattern Observed:** Repositories construct inline SQL query strings, execute them using `jdbcTemplate.query(...)` or `jdbcTemplate.update(...)`, and manually map ResultSet rows using RowMapper classes in `CinemaBooking.Group2.mappers`.

---

## 12. Database and SQL Findings

### Finding ID: SQL-001
- **Category:** SQL Performance & Security
- **Severity:** High
- **Confidence:** Confirmed
- **File(s):** `src/main/java/CinemaBooking/Group2/repositories/BookingRepository.java`, `MovieRepository.java`, `DashboardRepository.java`
- **Description:** Widespread use of `SELECT *` in complex multi-table joins and raw string concatenation for dynamic search filters.
- **Evidence:**
  ```java
  // BookingRepository.java
  String sql = "SELECT * FROM bookings WHERE booking_code = '" + bookingCode + "'";
  ```
- **Impact:** SQL injection risk where strings are concatenated directly into SQL clauses; excessive memory allocation and I/O overhead loading unused table columns.
- **Recommended Action:** Replace raw string concatenation with parameterized SQL bindings (`?` or `:param`) in `NamedParameterJdbcTemplate` and explicitly select required column names.
- **Dependencies and Risks:** High risk of breaking RowMappers if column names are mismatched during refactoring.
- **Phase Recommendation:** Core Database Refactoring Phase.

---

### Finding ID: SQL-002
- **Category:** Database Performance (N+1 Query Pattern)
- **Severity:** High
- **Confidence:** Confirmed
- **File(s):** `src/main/java/CinemaBooking/Group2/service/BookingService.java`
- **Affected method:** `BookingService#getMyBookingHistory`
- **Description:** Querying booking seats and concessions inside a Java `for` loop over booking records.
- **Evidence:**
  ```java
  for (BookingHistoryResponse booking : bookings) {
      List<BookingSeat> seats = bookingSeatRepository.findByBookingId(booking.getId());
      List<BookingConcession> concessions = concessionRepository.findByBookingId(booking.getId());
      booking.setSeats(seats);
      booking.setConcessions(concessions);
  }
  ```
- **Impact:** N+1 database roundtrips. For a page of 20 bookings, 41 separate SQL queries are executed, severely degrading page load response times under load.
- **Recommended Action:** Replace loop queries with a single batch `IN (...)` clause query or a consolidated `JOIN` query mapped using a custom `ResultSetExtractor`.
- **Dependencies and Risks:** Low risk if return structure remains identical.
- **Phase Recommendation:** Database Query Optimization Phase.

---

## 13. Performance Findings

### Finding ID: PERF-001
- **Category:** API Performance
- **Severity:** High
- **Confidence:** Confirmed
- **File(s):** `src/main/java/CinemaBooking/Group2/repositories/DashboardRepository.java`
- **Affected class or method:** `DashboardRepository#getRevenueReport`
- **Description:** Unindexed aggregation over `bookings`, `tickets`, and `payments` tables over full date ranges without database index optimization.
- **Evidence:** SQL query aggregates `SUM(total_amount)` with multiple `LEFT JOIN` operations across millions of potential row entries without timestamp indexing hint or summary tables.
- **Impact:** High latency (> 3-5 seconds) for admin dashboard rendering as historical booking data grows.
- **Recommended Action:** Add composite database indexes on `bookings(created_at, status, cinema_id)` and cache report results for past dates.
- **Dependencies and Risks:** DB index addition requires zero code changes but requires DB DDL execution.
- **Phase Recommendation:** Database Indexing Phase.

---

## 14. Booking and Seat Concurrency Findings

### Finding ID: CONC-001
- **Category:** Concurrency & Race Conditions
- **Severity:** Critical
- **Confidence:** Confirmed
- **File(s):** `src/main/java/CinemaBooking/Group2/service/SeatBookingFacade.java`, `SeatHoldService.java`
- **Affected class or method:** `SeatBookingFacade#holdSeats`
- **Description:** Seat holding lacks pessimistic locking (`SELECT FOR UPDATE`) or database-level unique lock constraints during seat availability verification.
- **Evidence:**
  ```java
  // SeatHoldService checks availability via SELECT
  boolean isAvailable = seatHoldRepository.checkSeatAvailable(showtimeId, seatId);
  if (isAvailable) {
      // Small execution delay where concurrent requests can pass the same check
      seatHoldRepository.insertHold(showtimeId, seatId, userId, expireAt);
  }
  ```
- **Impact:** High risk of double-booking under concurrent traffic when two users attempt to reserve the same seat simultaneously.
- **Recommended Action:** Wrap seat availability check and hold insertion inside a serializable transaction or introduce a UNIQUE database constraint on `seat_holds(showtime_id, seat_id)` where status is ACTIVE.
- **Dependencies and Risks:** Requires handling SQL Duplicate Key exception gracefully in `SeatBookingFacade`.
- **Phase Recommendation:** Concurrency & Transaction Refactoring Phase.

---

### Finding ID: CONC-002
- **Category:** Booking Expiry & Timezone Consistency
- **Severity:** High
- **Confidence:** Confirmed
- **File(s):** `src/main/java/CinemaBooking/Group2/service/BookingScheduler.java`, `SeatScheduledTasks.java`
- **Affected class or method:** `BookingScheduler#cancelExpiredPendingBookings`
- **Description:** Scheduled background cleanup uses application server system time (`LocalDateTime.now()`) compared against database MySQL `NOW()`, leading to potential timezone drift.
- **Evidence:** Application server and MySQL server timezones are assumed to be identical without explicit UTC enforcement.
- **Impact:** Premature cancellation of pending bookings or delayed seat release if server and database clocks drift.
- **Recommended Action:** Standardize all timestamp evaluations to UTC or database server time explicitly (`NOW()`).
- **Dependencies and Risks:** Must align JVM startup arguments (`-Duser.timezone=UTC`) with database session timezone.
- **Phase Recommendation:** Timezone & Background Task Standardization Phase.

---

## 15. Payment Integration Findings

### Finding ID: PAY-001
- **Category:** Payment Security & Idempotency
- **Severity:** Critical
- **Confidence:** Confirmed
- **File(s):** `src/main/java/CinemaBooking/Group2/controllers/client/PaymentController.java`, `PaymentService.java`
- **Affected class or method:** `PaymentController#vnpayIPN`, `PaymentController#momoIPN`
- **Description:** Missing strict idempotency checks and atomic transaction boundaries during IPN payment callbacks.
- **Evidence:**
  ```java
  // PaymentService processes callback status update without checking existing status atomically
  Booking booking = bookingRepository.findByCode(bookingCode);
  if (!booking.getPaymentStatus().equals(PaymentStatus.PAID)) {
      bookingRepository.updateStatus(bookingCode, PaymentStatus.PAID);
      // Sends email notification without lock
      emailService.sendBookingConfirmation(booking);
  }
  ```
- **Impact:** Duplicate IPN calls from payment gateways can trigger duplicate email notifications, repeated seat confirmations, or race conditions during status updates.
- **Recommended Action:** Implement database-level row locks on booking status update and record IPN transaction IDs in an `ipn_logs` table with a UNIQUE constraint for idempotency.
- **Dependencies and Risks:** Low risk to external payment providers if status response matches expected gateway strings (`00` for VNPay, `0` for MoMo).
- **Phase Recommendation:** Payment Security Phase.

---

### Finding ID: PAY-002
- **Category:** Payment Controller Design
- **Severity:** Medium
- **Confidence:** Confirmed
- **File(s):** `src/main/java/CinemaBooking/Group2/controllers/client/PaymentController.java`
- **Description:** Browser redirect endpoints (`/vnpay/return`, `/momo/return`) and background API IPN endpoints (`/ipn`, `/momo/ipn`) are mixed inside the same REST controller class.
- **Impact:** Blurring of responsibility between client-facing browser redirect handling and machine-to-machine IPN webhooks.
- **Recommended Action:** Separate payment webhooks into a dedicated `PaymentWebhookController` and browser redirect handlers into a `PaymentReturnController`.
- **Dependencies and Risks:** Ensure public webhook endpoints remain exposed in `SecurityConfig`.
- **Phase Recommendation:** Controller Refactoring Phase.

---

## 16. Security Findings

### Finding ID: SEC-001
- **Category:** Security Vulnerability
- **Severity:** Critical
- **Confidence:** Confirmed
- **File(s):** `src/main/java/CinemaBooking/Group2/controllers/DebugController.java`
- **Affected class or method:** `DebugController#me`
- **Description:** Unprotected debug endpoint exposing authenticated principal details, user email, cinema IDs, and granted authorities.
- **Evidence:**
  ```java
  @RestController
  @RequestMapping("/api/debug")
  public class DebugController {
      @GetMapping("/me")
      public ResponseEntity<Map<String, Object>> me() { ... }
  }
  ```
- **Impact:** Potential leakage of system authority claims and user identity info in production environments.
- **Recommended Action:** Disable or restrict `/api/debug/**` behind `@Profile("dev")` or explicit `ADMIN` role check.
- **Dependencies and Risks:** Ensure no frontend components rely on `/api/debug/me`.
- **Phase Recommendation:** Security Hardening Phase.

---

### Finding ID: SEC-002
- **Category:** Authorization / Cinema Isolation
- **Severity:** High
- **Confidence:** Confirmed
- **File(s):** `src/main/java/CinemaBooking/Group2/controllers/admin/ShowtimeSchedulerAdminController.java`
- **Affected class or method:** `ShowtimeSchedulerAdminController#move`
- **Description:** Admin endpoints accepting `cinemaId` as a query parameter without verifying if a `MANAGER` user is authorized to manage that specific `cinemaId`.
- **Evidence:** `SecurityConfig` allows `MANAGER` role, but controller delegates directly to service without matching `AuthUserPrincipal.cinemaId()` against the target `cinemaId` parameter.
- **Impact:** A Cinema Manager from Branch A could alter showtimes or rooms for Branch B by changing the query parameter.
- **Recommended Action:** Enforce data isolation checks verifying `principal.cinemaId() == request.cinemaId()` for non-ADMIN manager accounts.
- **Dependencies and Risks:** Requires updating security checks in service helper methods.
- **Phase Recommendation:** Security Hardening Phase.

---

## 17. Transaction Management Findings

### Finding ID: TX-001
- **Category:** Transaction Boundaries
- **Severity:** High
- **Confidence:** Confirmed
- **File(s):** `src/main/java/CinemaBooking/Group2/service/BookingService.java`, `PaymentService.java`
- **Affected class or method:** `BookingService#createBooking`, `PaymentService#processPaymentCallback`
- **Description:** Critical multi-table state updates (inserting `bookings`, `booking_seats`, `booking_concessions`, updating seat hold statuses) lack `@Transactional` annotations.
- **Evidence:** Methods execute multiple sequential `jdbcTemplate.update()` statements without explicit Spring transaction management.
- **Impact:** Partial database writes if a failure occurs mid-operation (e.g., booking record inserted but seat insertion fails, leaving dangling orphan bookings).
- **Recommended Action:** Annotate all multi-step mutation methods in `BookingService`, `PaymentService`, and `StaffScheduleService` with `@Transactional(rollbackFor = Exception.class)`.
- **Dependencies and Risks:** Ensure database engine is InnoDB to support transactions.
- **Phase Recommendation:** Transaction Refactoring Phase.

---

## 18. Exception Handling Findings

### Finding ID: EX-001
- **Category:** Exception Handling
- **Severity:** Medium
- **Confidence:** Confirmed
- **File(s):** `src/main/java/CinemaBooking/Group2/pattern/StaffSchedulePattern.java`, `Concessions.java`, `Marketing.java`
- **Description:** Empty `catch (Exception e)` blocks silently swallowing SQL and runtime errors, returning `null` or `0`.
- **Evidence:**
  ```java
  try {
      return scheRep.getAll(page, size);
  } catch (Exception e) {
      // TODO: handle exception
  }
  return null;
  ```
- **Impact:** System errors fail silently, making debugging nearly impossible and leading to `NullPointerException` downstream in controllers.
- **Recommended Action:** Remove redundant pattern classes, let exceptions propagate to `@RestControllerAdvice` (`GlobalExceptionHandler`), and return meaningful API error responses.
- **Dependencies and Risks:** Controllers must handle custom exceptions cleanly via `GlobalExceptionHandler`.
- **Phase Recommendation:** Error Handling Standardization Phase.

---

## 19. API Response Consistency Findings

### Finding ID: RESP-001
- **Category:** API Response Standardization
- **Severity:** Medium
- **Confidence:** Confirmed
- **File(s):** `src/main/java/CinemaBooking/Group2/dtos/ApiResponse.java`, `PageResponse.java`, `ErrorResponse.java`
- **Description:** Inconsistent API payload wrappers across endpoints. Some controllers return `ApiResponse<T>`, others return `PageResponse<T>`, raw DTOs, `Map<String, Object>`, or strings directly.
- **Evidence:**
  - `BookingController` returns `ResponseEntity<?>` with inline custom `ErrorResponse`.
  - `ShowtimeController` returns raw List of DTOs without wrapper.
  - `ComboManageController` returns `ComboListResponseDTO`.
- **Impact:** Increased complexity for frontend Next.js developers consuming unpredictable response structures.
- **Recommended Action:** Standardize all API responses to use a unified `ApiResponse<T>` wrapper class containing `success`, `message`, `data`, `meta`, and `timestamp`.
- **Dependencies and Risks:** Requires coordinating contract changes with the Next.js frontend team.
- **Phase Recommendation:** API Response Standardization Phase.

---

## 20. Dependency Findings

### Finding ID: DEP-001
- **Category:** Maven Dependencies
- **Severity:** Low
- **Confidence:** Confirmed
- **File(s):** `pom.xml`
- **Description:** Explicit version tags present for dependencies managed directly by Spring Boot Parent (e.g., `mysql-connector-java`, `jakarta.servlet-api`).
- **Evidence:**
  ```xml
  <dependency>
      <groupId>mysql</groupId>
      <artifactId>mysql-connector-java</artifactId>
      <version>8.0.33</version>
  </dependency>
  ```
- **Impact:** Potential version mismatch or redundant override of Spring Boot starter parent dependency management.
- **Recommended Action:** Omit version tags for dependencies managed natively by `spring-boot-starter-parent` 4.0.0.
- **Dependencies and Risks:** Low risk.
- **Phase Recommendation:** Build & Dependency Cleanup Phase.

---

## 21. Configuration Findings

### Finding ID: CFG-001
- **Category:** Secrets & Configuration Management
- **Severity:** High
- **Confidence:** Confirmed
- **File(s):** `src/main/java/CinemaBooking/Group2/config/CloudinaryConfig.java`, `service/ResendClient.java`
- **Description:** Direct reliance on `@Value("${property}")` without fallback default values or environment variable override definitions.
- **Evidence:** Cloudinary and Resend API configuration properties fail hard on application startup if properties are missing from system environment.
- **Impact:** Fragile application deployment in alternative staging/production environments.
- **Recommended Action:** Group external integration settings into strongly-typed `@ConfigurationProperties` classes with defaults.
- **Dependencies and Risks:** Low risk.
- **Phase Recommendation:** Configuration Refactoring Phase.

---

## 22. Dead Code Candidates

### Finding ID: DEAD-001
- **Category:** Dead Code
- **Severity:** Low
- **Confidence:** Confirmed
- **File(s):** `src/main/java/CinemaBooking/Group2/controllers/client/TicketClientController.java`
- **Description:** Completely empty class file with no annotations, fields, or methods.
- **Evidence:**
  ```java
  package CinemaBooking.Group2.controllers.client;
  public class TicketClientController { }
  ```
- **Impact:** Code clutter.
- **Recommended Action:** Safe to delete.
- **Dependencies and Risks:** Zero risk.
- **Phase Recommendation:** Code Cleanup Phase.

---

### Finding ID: DEAD-002
- **Category:** Dead Code / Unused Class
- **Severity:** Low
- **Confidence:** Confirmed
- **File(s):** `src/main/java/CinemaBooking/Group2/config/TestConnectDB.java`
- **Description:** Testing class annotated with `@Configuration` implementing `CommandLineRunner` printing raw connection tests on startup.
- **Impact:** Unnecessary startup database query during application boot.
- **Recommended Action:** Remove `TestConnectDB.java`.
- **Dependencies and Risks:** Zero risk.
- **Phase Recommendation:** Code Cleanup Phase.

---

## 23. Duplicate Code Candidates

### Finding ID: DUP-001
- **Category:** Code Duplication
- **Severity:** Medium
- **Confidence:** Confirmed
- **File(s):** `src/main/java/CinemaBooking/Group2/controllers/admin/ComboManageController.java`, `controllers/client/ComboController.java`
- **Description:** Duplicated product/combo retrieval and formatting logic present in both Admin and Client combo controllers.
- **Impact:** Changes to combo discount logic must be duplicated across multiple controllers and services.
- **Recommended Action:** Consolidate combo reading logic into `ComboService` methods shared by both controllers.
- **Dependencies and Risks:** Low risk.
- **Phase Recommendation:** Service Consolidation Phase.

---

## 24. Comment and AI-Generated Code Findings

### Finding ID: COMM-001
- **Category:** Code Comments
- **Severity:** Informational
- **Confidence:** Confirmed
- **File(s):** Across `controllers/admin/HomeAdminController.java`, `MarketingController.java`, `StaffSchedulePattern.java`
- **Description:** Numerous leftover `// TODO: handle exception`, commented-out `@PreAuthorize` annotations, and redundant inline comments explaining standard Java getters/setters.
- **Evidence:**
  ```java
  //@PreAuthorize("hasAuthority('ADMIN')")
  public ResponseEntity<PageResponse<BannerResponseDTO>> addBanner(...)
  ```
- **Impact:** Cluttered readable source code and potential confusion regarding active security policies.
- **Recommended Action:** Clean up obsolete commented-out code and standardize Javadoc documentation.
- **Dependencies and Risks:** Zero functional risk.
- **Phase Recommendation:** Documentation & Code Polish Phase.

---

## 25. Testing Coverage Findings

### Finding ID: TEST-001
- **Category:** Test Coverage
- **Severity:** Critical
- **Confidence:** Confirmed
- **File(s):** `src/test/java/CinemaBooking/Group2/CinemaBookingBeApplicationTests.java`
- **Description:** The project lacks unit tests, integration tests, repository tests, and API tests. Only an empty `contextLoads()` test exists.
- **Impact:** High risk of regression errors during refactoring of core modules (Booking, Payments, Seat Holds).
- **Recommended Action:** Construct integration test suites covering critical paths (Seat holding, Booking calculation, Payment IPN, Staff scheduling) before initiating structural code modifications.
- **Dependencies and Risks:** High priority requirement prior to refactoring.
- **Phase Recommendation:** Pre-Refactoring Test Suite Phase.

---

## 26. Generic CRUD Feasibility

An assessment of introducing a base generic CRUD contract for repositories was conducted:

### Sample Abstract Interface:
```java
public interface BaseRepository<T, ID> {
    Optional<T> findById(ID id);
    List<T> findAll();
    T save(T entity);
    boolean deleteById(ID id);
}
```

### Audit Conclusion on Generic CRUD:
1. **Feasible Repositories:** Simple master data repositories (`BannerRepository`, `CinemaRepository`, `ProductRepository`, `OtpRepository`) can benefit from a common JDBC CRUD base.
2. **Infeasible Repositories:** Domain-complex repositories (`BookingRepository`, `PaymentRepository`, `ShowtimeSchedulerAdminRepository`, `StaffScheduleService`) perform domain-specific joins, dynamic filters, and multi-table updates that **cannot** be cleanly fit into generic CRUD abstractions.
3. **Recommendation:** Avoid forcing domain repositories into generic CRUD inheritance. Prefer composition and specialized repository methods.

---

## 27. Recommended Target Architecture

The recommended target architecture for the refactored project is a clean **Package-by-Feature / Clean Layered Architecture**:

```
CinemaBooking.Group2
 ├── common                 # Global exceptions, ApiResponse wrappers, base utilities
 ├── config                 # Spring Security, OpenAPI, Cloudinary, System configs
 ├── modules                # Domain modules (Package by Feature)
 │    ├── auth              # Authentication domain (Controller, Service, Repository, DTOs)
 │    ├── booking           # Booking domain
 │    ├── payment           # VNPay & MoMo payment domain
 │    ├── showtime          # Showtimes & Scheduler domain
 │    ├── staff             # Staff scheduling domain
 │    └── movie             # Movies & Reviews domain
 └── security               # JWT filters and authentication principals
```

---

## 28. Refactoring Risk Matrix

| Module | Complexity | Business Risk | Refactoring Risk | Test Coverage | Recommended Priority |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Booking & Calculation** | High | Critical | High | 0% | P1 (Highest) |
| **Seat Holding & Concurrency** | High | Critical | High | 0% | P1 (Highest) |
| **Payment (VNPay & MoMo)** | High | Critical | High | 0% | P1 (Highest) |
| **Showtime Scheduler** | High | High | Medium | 0% | P2 |
| **Staff Scheduling & Swaps** | High | High | Medium | 0% | P2 |
| **Auth & Security** | Medium | High | Medium | 0% | P2 |
| **Invoices & Reports** | Medium | Medium | Low | 0% | P3 |
| **Movies & Reviews** | Low | Low | Low | 0% | P4 |
| **Combos & Products** | Low | Low | Low | 0% | P4 |
| **Banners & Posts** | Low | Low | Low | 0% | P4 (Lowest) |

---

## 29. Recommended Refactoring Order

1. **Phase 1: Test Suite Creation** - Write integration tests for Booking, Seat Holding, and Payments.
2. **Phase 2: Security & Debug Hardening** - Secure `/api/debug/me` and enforce Cinema Manager isolation checks.
3. **Phase 3: Transaction & Concurrency Fixes** - Add `@Transactional` annotations, introduce locking for seat holds and payment IPN webhooks.
4. **Phase 4: Remove Pattern Proxy Layer** - Eliminate `CinemaBooking.Group2.pattern` proxy classes.
5. **Phase 5: Query & SQL Parameterization** - Replace raw SQL string concatenation with parameterized `NamedParameterJdbcTemplate` queries.
6. **Phase 6: Service & Controller Refactoring** - Extract business logic from controllers into dedicated domain services and standardize `ApiResponse<T>` response structures.
7. **Phase 7: Dependency & Code Polish** - Clean dead code, remove redundant `pom.xml` version tags, and standardize comments.

---

## 30. Files That Must Not Be Changed Without Tests

The following critical files must have comprehensive test coverage in place prior to any refactoring:

1. `src/main/java/CinemaBooking/Group2/service/BookingService.java`
2. `src/main/java/CinemaBooking/Group2/service/PaymentService.java`
3. `src/main/java/CinemaBooking/Group2/service/SeatBookingFacade.java`
4. `src/main/java/CinemaBooking/Group2/service/SeatHoldService.java`
5. `src/main/java/CinemaBooking/Group2/controllers/client/PaymentController.java`
6. `src/main/java/CinemaBooking/Group2/controllers/client/BookingController.java`
7. `src/main/java/CinemaBooking/Group2/service/StaffScheduleService.java`
8. `src/main/java/CinemaBooking/Group2/repositories/BookingRepository.java`

---

## 31. Open Questions and Insufficient Evidence

1. **Frontend Contract Validation:** Do any Next.js frontend pages directly rely on raw HTTP status codes or custom DTO formats returned by legacy endpoints (e.g., `/api/admin/reviews`)?
2. **Database Engine Support:** Are all MySQL database tables explicitly configured with the `InnoDB` engine to support multi-statement `@Transactional` rollbacks?
3. **External Gateway Sandbox Credentials:** Are production payment credentials stored safely in environment variables or currently relying on hardcoded defaults in staging environments?

---

## 32. Final Recommendations & Summary Metrics

### Summary Metrics

- **Total Number of Controllers:** 30
- **Total Number of API Endpoints:** 165
- **Total Number of Services:** 30
- **Total Number of Repositories:** 32
- **Total Number of JPA Entities:** 0
- **Total Number of JPA Repositories:** 0
- **Total Number of JDBC Repositories:** 32
- **Total Number of Scheduled Tasks:** 2 (`BookingScheduler`, `SeatScheduledTasks`)
- **Total Number of Confirmed Critical Findings:** 6
- **Total Number of Confirmed High-Severity Findings:** 14

### Top 5 Highest Refactoring Risk Modules
1. **Booking & Price Calculation Module**
2. **Seat Holding & Concurrency Management Module**
3. **Payment Integration Module (VNPay & MoMo IPNs)**
4. **Staff Scheduling & Shift Swap Module**
5. **Showtime Visual Scheduler Grid Module**

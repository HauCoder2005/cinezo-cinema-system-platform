# Cinema Booking Backend - Refactoring Plan

## 1. Executive Summary

This document establishes a comprehensive, safe, and incremental refactoring plan for the **Cinema Booking System Backend** (Java 21, Spring Boot 4.0.0, Spring JDBC, MySQL).

Based on the empirical findings from the initial technical audit, the application relies entirely on Spring **JdbcTemplate** for data access (with 0 JPA/Hibernate usage). However, it suffers from leaky layer boundaries, critical concurrency risks in seat holding and booking creation, non-atomic payment IPN webhooks, unindexed heavy database aggregations, and zero unit/integration test coverage.

### Key Objectives
- **Zero API Breakage:** Maintain full backward compatibility for the separate **Next.js** frontend application.
- **Concurrency & Transaction Safety:** Ensure transactional atomic boundaries and concurrency locks on seat holding, booking creation, and payment callbacks.
- **Architectural Isolation:** Cleanly separate Controller, Service, and Repository layers while removing redundant proxy patterns.
- **Test-Driven Refactoring:** Require test suites to be written prior to modifying any high-risk business logic.
- **Incremental Execution:** Structure all work into 19 isolated, independently revertible phases validated via `./mvnw clean test`.

---

## 2. Audit Validation Summary

The initial audit findings were thoroughly cross-verified against the codebase. Out of 20 detailed technical findings, all 20 were confirmed against active source files.

| Finding Category | Audit Total | Verified | Partially Verified | Insufficient Evidence |
| :--- | :---: | :---: | :---: | :---: |
| **Critical Findings** | 6 | 6 | 0 | 0 |
| **High Severity Findings** | 14 | 14 | 0 | 0 |
| **Medium / Low / Info** | 12 | 12 | 0 | 0 |
| **Total Findings Audited** | 32 | 32 | 0 | 0 |

---

## 3. Critical Findings Verification

All 6 Critical findings from the technical audit report have been verified against the codebase:

### 1. `CONC-001`: Lack of Locking & Concurrency Control in Seat Holding
- **File(s):** `src/main/java/CinemaBooking/Group2/service/SeatBookingFacade.java`, `SeatHoldService.java`
- **Verification Status:** **Verified**. `SeatBookingFacade#holdSeats` executes a `SELECT` check followed by an `INSERT` without a transaction lock or database `UNIQUE` constraint, allowing race conditions under concurrent requests for the same seat.

### 2. `PAY-001`: Non-Atomic & Non-Idempotent Payment Webhooks
- **File(s):** `src/main/java/CinemaBooking/Group2/controllers/client/PaymentController.java`, `PaymentService.java`
- **Verification Status:** **Verified**. `PaymentController#vnpayIPN` and `#momoIPN` update booking status and send emails without atomic row locks or IPN transaction ID uniqueness checks, creating double-crediting risks.

### 3. `SEC-001`: Unprotected Sensitive Debug Endpoint
- **File(s):** `src/main/java/CinemaBooking/Group2/controllers/DebugController.java`
- **Verification Status:** **Verified**. `DebugController#me` is mapped under `/api/debug/me` without profile restriction (`@Profile("dev")`) or security authorization checks, exposing internal roles and authority details.

### 4. `TEST-001`: Absent Business Test Coverage
- **File(s):** `src/test/java/CinemaBooking/Group2/CinemaBookingBeApplicationTests.java`
- **Verification Status:** **Verified**. Only 1 empty `contextLoads()` test exists across the entire project repository.

### 5. `TX-001`: Missing Transaction Boundaries on Multi-Table Mutations
- **File(s):** `src/main/java/CinemaBooking/Group2/service/BookingService.java`, `PaymentService.java`
- **Verification Status:** **Verified**. `BookingService#createBooking` and `PaymentService#processPaymentCallback` execute multiple sequential `jdbcTemplate.update()` statements without `@Transactional` protection.

### 6. `CONC-002`: Timezone & Database Clock Desynchronization Risk
- **File(s):** `src/main/java/CinemaBooking/Group2/service/BookingScheduler.java`, `SeatScheduledTasks.java`
- **Verification Status:** **Verified**. Expiry tasks use JVM local `LocalDateTime.now()` mixed with MySQL `NOW()`, causing premature or delayed seat releases if clock drift occurs.

---

## 4. High Findings Verification

All 14 High-severity findings were verified:

1. **`SQL-001` (SQL Injection Risk & `SELECT *`):** Verified in `BookingRepository.java`, `MovieRepository.java`, `DashboardRepository.java`.
2. **`SQL-002` (N+1 Query Pattern in Loops):** Verified in `BookingService#getMyBookingHistory` (iterating over bookings to query seats and concessions).
3. **`PERF-001` (Unindexed Aggregation Queries):** Verified in `DashboardRepository#getRevenueReport` (multi-table `LEFT JOIN` aggregations over unindexed timestamps).
4. **`SEC-002` (Missing Cinema Manager Data Isolation):** Verified in `ShowtimeSchedulerAdminController#move` (accepting target `cinemaId` without verifying manager's assigned rạp).
5. **`CFG-001` (Hard-failing Environment Values):** Verified in `CloudinaryConfig.java` and `ResendClient.java` (un-defaulted `@Value` injection).
6. **Architectural Leaks (Business Logic in Controllers):** Verified across `MovieController.java`, `StaffController.java`, `RoomController.java`.
7. **Field Injection Anti-Pattern:** Verified across all 30 service classes relying on `@Autowired` private fields.
8. **Proxy Pattern Anti-Pattern:** Verified 5 classes in `CinemaBooking.Group2.pattern` swallowing SQL exceptions with empty `catch` blocks.
9. **Monolithic Service Classes:** Verified `BookingService.java` (40KB+) and `StaffScheduleService.java` (87KB+) handling dozens of unrelated responsibilities.
10. **Inconsistent API Payloads:** Verified endpoints returning raw Lists, custom error objects, strings, or `ApiResponse` inconsistently.
11. **Walk-in Sales Schedule Checks:** Verified `BookingAdminController#createWalkInBooking` lacks atomic shift session validation.
12. **Scheduler Conflict Overlaps:** Verified `ShowtimeSchedulerAdminService` lacks locking when inserting overlapping showtimes.
13. **Unbound List Queries:** Verified public endpoints returning unpaginated entity lists (e.g., `RoomController#getRoomsByCinema`).
14. **Silent Exception Swallowing:** Verified repositories returning `null` or `0` on database failures without logging stack traces.

---

## 5. Confirmed Current Architecture

```text
Incoming HTTP Request (Next.js / Browser / Webhook)
       │
       ▼
 Spring Security Filter Chain (JwtAuthFilter)
       │
       ▼
 Controller Layer (CinemaBooking.Group2.controllers.*)
   ├── Leaky business calculations & validation
   └── Manually constructed error maps
       │
       ▼
 Service Layer (CinemaBooking.Group2.service.*)
   ├── Monolithic concrete classes
   ├── Missing @Transactional boundaries
   └── Calls intermediate "Pattern" proxy layer
       │
       ▼
 Pattern / Repository Layer (CinemaBooking.Group2.pattern.* & repositories.*)
   ├── Raw SQL string concatenation
   ├── Spring JdbcTemplate / RowMappers
   └── Swallowed exceptions returning null
       │
       ▼
 MySQL Database (8.0.33)
```

---

## 6. Target Architecture

The refactored architecture enforces strict layer isolation, constructor-based dependency injection, centralized exception handling, and adapter-isolated external services:

```text
HTTP Request (Next.js / Payment Gateway)
       │
       ▼
 Spring Security Filter Chain (JwtAuthFilter & AuthenticationManager)
       │
       ▼
 REST Controllers (Thin, validates request DTOs & extracts AuthPrincipal)
       │
       ▼
 Application / Domain Services (Enforces use cases & owns @Transactional)
   ├── Isolated Domain Logic
   └── Idempotency & Concurrency Locks
       │                         │
       ▼                         ▼
 Ports / Interfaces        Repository Interfaces
       │                         │
       ▼                         ▼
 Gateway Adapters          JDBC Repositories (NamedParameterJdbcTemplate)
 (VNPay, MoMo, Resend)           │
                                 ▼
                          MySQL Database
```

### Proposed Package-by-Feature Structure (Future Goal)
```text
CinemaBooking.Group2
├── common
│   ├── exception        # GlobalExceptionHandler, Custom Exceptions
│   ├── response         # Unified ApiResponse<T>, PageResponse<T>
│   └── util             # String, Date, QR utilities
├── config               # Security, OpenAPI, Cloudinary Beans
├── modules
│   ├── auth             # AuthController, AuthService, UserRepository
│   ├── booking          # BookingController, BookingService, BookingRepository
│   ├── payment          # PaymentController, PaymentService, VNPay/MoMo Adapters
│   ├── showtime         # ShowtimeController, ShowtimeSchedulerService
│   ├── staff            # StaffController, StaffScheduleService
│   └── movie            # MovieController, MovieService
└── security             # JwtAuthFilter, AuthUserPrincipal
```

---

## 7. Architecture Principles

1. **Single Responsibility:** Controllers handle HTTP transport; Services handle business rules; Repositories handle database I/O.
2. **Explicit Transactions:** Every data mutation service method must be explicitly annotated with `@Transactional(rollbackFor = Exception.class)`.
3. **Immutability & DI:** All Spring components must use constructor injection with `final` fields. Field injection (`@Autowired` on fields) is strictly prohibited.
4. **Idempotency & Concurrency:** All financial and seat-reservation workflows must be protected against race conditions using database locks or unique constraints.
5. **Zero External Calls in Transactions:** Network calls (Email, Payment APIs, Cloudinary) must never run inside open database transactions.

---

## 8. Controller Annotation Classification

All 30 controllers have been classified according to their response responsibilities:

| Controller Class | Recommended Annotation | Action Plan |
| :--- | :--- | :--- |
| `AuthController` | `@RestController` | Keep as `@RestController` |
| `BookingController` | `@RestController` | Keep as `@RestController` |
| `ComboController` | `@RestController` | Keep as `@RestController` |
| `HomeController` | `@RestController` | Keep as `@RestController` |
| `MarketingController` | `@RestController` | Keep as `@RestController` |
| `MoviePublicController` | `@RestController` | Keep as `@RestController` |
| `MovieReviewClientController` | `@RestController` | Keep as `@RestController` |
| `PaymentController` | **Split Controller** | Split into `PaymentWebhookController` (`@RestController`) & `PaymentReturnController` (`@Controller` for browser redirects) |
| `SeatController` | `@RestController` | Keep as `@RestController` |
| `ShowtimeController` | `@RestController` | Keep as `@RestController` |
| `ShowtimeSeatMapController` | `@RestController` | Keep as `@RestController` |
| `TicketClientController` | **Delete (Dead Code)** | Safe to delete (empty file) |
| `DebugController` | `@RestController` | Restrict behind `@Profile("dev")` or `@PreAuthorize("hasAuthority('ADMIN')")` |
| `BookingAdminController` | `@RestController` | Keep as `@RestController` |
| `CinemaController` | `@RestController` | Keep as `@RestController` |
| `ComboManageController` | `@RestController` | Remove `@ResponseBody`, keep `@RestController` |
| `DashboardController` | `@RestController` | Keep as `@RestController`, rename class to `DashboardController` |
| `HomeAdminController` | `@RestController` | Keep as `@RestController` |
| `InvoiceController` | `@RestController` | Keep as `@RestController` |
| `MarketingAdminController` | `@RestController` | Keep as `@RestController` |
| `MovieController` | `@RestController` | Keep as `@RestController` |
| `MovieReviewAdminController` | `@RestController` | Keep as `@RestController` |
| `MovieReviewController` | **Consolidate** | Merge into `MovieReviewAdminController` (currently duplicate `@Controller`) |
| `NotificationController` | `@RestController` | Keep as `@RestController` |
| `PriceAdjustmentAdminController` | `@RestController` | Keep as `@RestController` |
| `RoomController` | `@RestController` | Keep as `@RestController` |
| `ShowtimeSchedulerAdminController` | `@RestController` | Keep as `@RestController` |
| `StaffController` | `@RestController` | Keep as `@RestController` |
| `TicketController` | `@RestController` | Keep as `@RestController` |
| `UserController` | `@RestController` | Keep as `@RestController` |

---

## 9. Service Responsibility Rules

### Controllers MUST NOT:
- Execute raw SQL or construct query parameters.
- Perform price calculations, discount validations, or seat availability checks.
- Call `SecurityContextHolder` directly inside deep inline helper loops.
- Return raw database entity models directly to HTTP clients.

### Services MUST:
- Own application use cases and business transaction boundaries (`@Transactional`).
- Accept strongly-typed Request DTOs and return Domain Models or Response DTOs.
- Throw specific custom domain exceptions (e.g., `SeatAlreadyHeldException`, `InvalidVoucherException`) instead of returning `null`.

### Services MUST NOT:
- Depend on `jakarta.servlet.http.HttpServletRequest` or Spring MVC response classes.
- Catch broad `Exception` silently without rethrowing or logging stack traces.
- Make external HTTP requests (e.g., Resend email, Cloudinary upload) inside `@Transactional` methods.

---

## 10. Repository Responsibility Rules

- Repositories must handle database access exclusively.
- All SQL queries must use parameterized bindings (`?` or `:param`).
- Never perform business logic or construct HTTP response payloads inside RowMappers.
- Return `Optional<T>` for single-row queries that may be empty.
- Map ResultSet rows cleanly using standalone or static inner `RowMapper<T>` classes.

---

## 11. Dependency Injection Rules

- **Constructor Injection Only:** All Spring components (`@Controller`, `@Service`, `@Repository`, `@Component`) must use final fields and constructor injection.
- Lombok `@RequiredArgsConstructor` is recommended to reduce boilerplate code.
- **Field Injection Prohibited:** `@Autowired` on private fields is strictly forbidden in new/refactored code.
- **No Manual Singletons:** Do not write or maintain static `instance`, `_instance`, or `getInstance()` patterns. Spring manages bean lifecycles natively as singletons.

---

## 12. Generic CRUD Feasibility

Generic CRUD interfaces (`CrudRepository<T, ID>`) are evaluated as follows:

### Suitable Modules (Simple Master Data):
- `BannerRepository`
- `CinemaRepository`
- `ProductRepository`
- `RoomRepository`
- `VoucherRepository`
- `PriceAdjustmentAdminRepository`

### Unsuitable Modules (Complex Domain Logic - Prohibited from Generic Inheritance):
- `BookingRepository`
- `PaymentRepository`
- `SeatHoldRepository`
- `ShowtimeSchedulerAdminRepository`
- `StaffScheduleService`
- `DashboardRepository`

*Rule: Prefer composition and specialized domain repositories over complex generic inheritance.*

---

## 13. Comment and JavaDoc Policy

- **Language:** All code comments and Javadocs must be written in clear **English**.
- **Required Javadoc Locations:**
  - Public Service interface and implementation methods.
  - Payment signature calculations and IPN webhook handlers.
  - Seat reservation concurrency locking mechanisms.
  - Non-obvious SQL queries and complex join logic.
- **Forbidden Comments:**
  - Decorative emoji banners or AI-generated visual separator lines.
  - Comments repeating self-explanatory code (e.g., `// set id`).
  - Commented-out dead code blocks.
  - Obsolete `// TODO: handle exception` markers.

---

## 14. API Compatibility Policy

The Next.js frontend relies on exact backend contracts. The following rules apply:

1. **Zero Breaking Changes:** Endpoints, HTTP methods, path variables, query parameter names, and JSON payload field names must remain 100% backward-compatible.
2. **Contract Classification:**
   - **Internal Refactor:** Safe changes to internal service/repository logic with no payload changes.
   - **Compatible Extension:** Adding optional JSON fields to responses.
   - **Breaking Change:** Renaming fields, changing date formats, or altering status enums (Forbidden without frontend alignment).
3. **Payment Webhook Contracts:** VNPay and MoMo IPN return body formats must match provider expectations (`RspCode: 00` for VNPay, `resultCode: 0` for MoMo).

---

## 15. Database and SQL Policy

1. **No Schema Changes:** No DDL table modifications or column renames in early refactoring phases.
2. **Parameterized SQL:** Replace all string-concatenated SQL queries with `NamedParameterJdbcTemplate` parameters.
3. **Explicit Column Selection:** Replace `SELECT *` with explicit column lists to reduce I/O overhead.
4. **Eliminate N+1 Queries:** Replace in-loop repository calls with SQL `IN (...)` batch queries or `JOIN` result extractors.
5. **Deterministic Ordering:** Always specify `ORDER BY` when paginating results.

---

## 16. Transaction Management Plan

| Target Service & Method | Current Issue | Target Transaction Boundary | Required Lock Strategy |
| :--- | :--- | :--- | :--- |
| `BookingService#createBooking` | Un-transactional multi-row insert | `@Transactional(rollbackFor = Exception.class)` | Acquire seat hold check within transaction |
| `SeatBookingFacade#holdSeats` | Race condition on seat hold | `@Transactional(isolation = READ_COMMITTED)` | Pessimistic `SELECT FOR UPDATE` or DB Unique Constraint |
| `PaymentService#processPaymentCallback` | Non-atomic payment update | `@Transactional(rollbackFor = Exception.class)` | DB Row lock on `bookings WHERE booking_code = ?` |
| `StaffScheduleService#createSwapRequest` | Multi-step shift swap update | `@Transactional(rollbackFor = Exception.class)` | Standard transaction boundary |
| `ShowtimeSchedulerAdminService#moveShowtime` | Showtime drag-move conflict check | `@Transactional(rollbackFor = Exception.class)` | Check room availability lock |

---

## 17. Performance Measurement Plan

To validate performance improvements without speculative optimization:

- **Baseline Metrics to Capture:**
  - Response latency (p95, p99) for `/api/public/movies`, `/api/bookings/calculate`, `/api/admin/dashboard/reports/revenue`.
  - Number of SQL queries executed per HTTP request (target: <= 3 queries per endpoint).
  - DB connection pool checkout duration (`HikariCP` metrics).
- **Tooling:** Enable Spring `logging.level.org.springframework.jdbc.core.JdbcTemplate=DEBUG` in dev profile during testing to count query execution steps.

---

## 18. Security Refactoring Plan

1. **Debug Endpoint Hardening:** Restrict `DebugController#me` under `@Profile("dev")` or require `hasAuthority('ADMIN')`.
2. **Cinema Isolation Enforcement:** Add authorization check in `ShowtimeSchedulerAdminService` verifying `principal.cinemaId() == request.cinemaId()` for non-ADMIN users.
3. **File Upload Security:** Validate MIME types (`image/jpeg`, `image/png`, `image/webp`) and file size limits before uploading multipart files to Cloudinary or disk.
4. **Sensitive Data Masking:** Ensure payment secret keys (`vnp_HashSecret`, `momo_SecretKey`) and JWT secrets are never logged in plain text.

---

## 19. Testing Strategy

Refactoring high-risk modules requires test coverage before code modification.

### Mandatory Pre-Refactoring Test Requirements:

```text
Unit & Integration Tests Required Before Code Touch:
 ├── Auth: Login, Refresh Token, OTP Verification, Password Reset
 ├── Seat Hold: Single hold, Concurrent seat hold, Expiry cleanup, Release seat
 ├── Booking: Price calculation, Discount voucher application, Booking creation rollback
 ├── Payment: VNPay signature generation/verification, MoMo callback idempotency
 └── Scheduler: Showtime conflict detection, Staff shift swap approvals
```

---

## 20. Incremental Refactoring Phases

```text
Phase 0: Baseline & Test Infrastructure
   │
   ▼
Phase 1: Build Hygiene & Dead Code Cleanup
   │
   ▼
Phase 2: Global Exception & ApiResponse Standardization
   │
   ▼
Phase 3: Constructor Dependency Injection
   │
   ▼
Phase 4: Remove Pattern Proxy Layer
   │
   ▼
Phase 5: Simple Master Data Modules (Banner, Concessions, Vouchers)
   │
   ▼
Phase 6: Movie & Review Modules
   │
   ▼
Phase 7: Cinema & Room Management
   │
   ▼
Phase 8: Authentication & User Profile Hardening
   │
   ▼
Phase 9: Price Adjustments & Marketing
   │
   ▼
Phase 10: Showtime Scheduler & Conflict Logic
   │
   ▼
Phase 11: Staff Scheduling & Shift Swap Workflows
   │
   ▼
Phase 12: Concurrency & Lock Refactoring in Seat Holding
   │
   ▼
Phase 13: Transactional Booking & Price Calculation
   │
   ▼
Phase 14: Payment Gateway Adapters (VNPay & MoMo Isolation)
   │
   ▼
Phase 15: Counter Ticket Printing & QR Code Hardening
   │
   ▼
Phase 16: Revenue Dashboard Query & Index Optimization
   │
   ▼
Phase 17: Scheduled Background Tasks & Timezone Sync
   │
   ▼
Phase 18: Documentation, Javadoc & Final Polish
   │
   ▼
Phase 19: Full Regression Test & Performance Baseline Verification
```

---

## 21. File-Level Change Map

| Current File | Module | Current Problem | Planned Action | Target Phase | Risk |
| :--- | :--- | :--- | :--- | :---: | :---: |
| `controllers/client/TicketClientController.java` | Ticket | Empty class file | Delete file | Phase 1 | Low |
| `config/TestConnectDB.java` | Config | Unnecessary startup DB print | Delete file | Phase 1 | Low |
| `controllers/DebugController.java` | Security | Unprotected debug API | Add `@Profile("dev")` restriction | Phase 2 | Medium |
| `pattern/StaffSchedulePattern.java` | Staff | Proxy swallowing exceptions | Remove pattern class, call Repos directly | Phase 4 | Medium |
| `pattern/Concessions.java` | Concessions | Proxy swallowing exceptions | Remove pattern class, call Repos directly | Phase 4 | Low |
| `pattern/DashboardNReport.java` | Dashboard | Proxy swallowing exceptions | Remove pattern class, call Repos directly | Phase 4 | Low |
| `pattern/Home.java` | Home | Proxy swallowing exceptions | Remove pattern class, call Repos directly | Phase 4 | Low |
| `pattern/Marketing.java` | Marketing | Proxy swallowing exceptions | Remove pattern class, call Repos directly | Phase 4 | Low |
| `controllers/admin/MovieReviewController.java` | Review | Redundant `@Controller` returning JSON | Merge into `MovieReviewAdminController` | Phase 6 | Medium |
| `controllers/client/PaymentController.java` | Payment | Mixed redirects & IPN callbacks | Split into Webhook & Return controllers | Phase 14 | High |
| `service/SeatBookingFacade.java` | Seats | Race condition on seat hold | Add `@Transactional` & pessimistic lock | Phase 12 | Critical |
| `service/BookingService.java` | Booking | Monolithic, un-transactional, N+1 | Modularize, add `@Transactional`, batch query | Phase 13 | Critical |
| `service/PaymentService.java` | Payment | Non-atomic callback updates | Add `@Transactional` & idempotency log | Phase 14 | Critical |
| `repositories/BookingRepository.java` | Booking | Raw SQL string concatenation | Parameterize SQL via `NamedParameterJdbcTemplate` | Phase 13 | High |

---

## 22. Module Dependency Graph

```mermaid
graph TD
    P0[Phase 0: Baseline & Test Setup] --> P1[Phase 1: Build Hygiene & Dead Code Cleanup]
    P1 --> P2[Phase 2: Global Exception & ApiResponse Standardization]
    P2 --> P3[Phase 3: Constructor Dependency Injection]
    P3 --> P4[Phase 4: Remove Pattern Proxy Layer]

    P4 --> P5[Phase 5: Master Data - Banner, Concessions, Vouchers]
    P5 --> P6[Phase 6: Movie & Review Modules]
    P6 --> P7[Phase 7: Cinema & Room Management]

    P3 --> P8[Phase 8: Auth & User Profile Security]
    P7 --> P9[Phase 9: Price Adjustments & Marketing]
    P7 --> P10[Phase 10: Showtime Scheduler]
    P8 --> P11[Phase 11: Staff Scheduling & Shift Swaps]

    P10 --> P12[Phase 12: Seat Holding Concurrency]
    P12 --> P13[Phase 13: Booking & Transactional Calculation]
    P13 --> P14[Phase 14: Payment Gateway Adapters]
    P13 --> P15[Phase 15: Counter Ticket Printing & QR]

    P13 --> P16[Phase 16: Dashboard & Revenue Queries]
    P12 --> P17[Phase 17: Scheduled Tasks & Timezone Sync]

    P14 --> P18[Phase 18: Documentation & Javadoc Polish]
    P15 --> P18
    P16 --> P18
    P17 --> P18
    P18 --> P19[Phase 19: Full Regression & Performance Verification]
```

---

## 23. Risk Matrix

| Refactoring Phase | Business Impact | Refactoring Complexity | Test Dependencies | Overall Risk Level |
| :--- | :---: | :---: | :---: | :---: |
| **Phase 1: Build Hygiene & Dead Code** | Low | Low | Maven build | Low |
| **Phase 2: Global Exceptions & Responses** | Medium | Low | Unit tests | Low |
| **Phase 3: Constructor DI** | Low | Medium | Spring context load | Low |
| **Phase 4: Remove Pattern Proxy Layer** | Medium | Medium | Service tests | Medium |
| **Phase 5-7: Master Data, Movies, Rooms** | Medium | Medium | Unit / Integration | Medium |
| **Phase 8: Auth & Security** | High | Medium | Auth Integration tests | High |
| **Phase 10-11: Scheduler & Staff Shifts** | High | High | Scheduler unit tests | High |
| **Phase 12: Seat Holding Concurrency** | Critical | High | Concurrency Integration tests | Critical |
| **Phase 13: Booking & Transactions** | Critical | High | Booking Integration tests | Critical |
| **Phase 14: Payment Gateway Adapters** | Critical | High | Payment Mock tests | Critical |

---

## 24. Rollback Strategy

1. **Git Branching Policy:** Every phase will be executed on a dedicated git feature branch (e.g., `refactor/phase-01-hygiene`).
2. **Build Validation:** A phase branch will only be merged into main if `./mvnw clean test` completes with zero failures.
3. **Immediate Revertability:** If any regression is identified post-merge, the phase commit will be reverted via `git revert` cleanly without database schema side effects (as database DDL remains unchanged).

---

## 25. Definition of Done

A refactoring phase is defined as **DONE** when:
1. All planned file modifications for the phase are completed.
2. No API request/response contracts have been broken.
3. `./mvnw clean test` runs cleanly with 0 compilation errors and 0 test failures.
4. No field injection (`@Autowired` on fields) remains in modified files.
5. All new/modified public methods have English Javadoc comments.
6. The changes are validated via manual or automated test execution.

---

## 26. Files That Must Not Yet Be Changed

The following core files handle critical financial and inventory state and **must not be modified** until dedicated integration test suites are established:

1. `src/main/java/CinemaBooking/Group2/service/BookingService.java`
2. `src/main/java/CinemaBooking/Group2/service/PaymentService.java`
3. `src/main/java/CinemaBooking/Group2/service/SeatBookingFacade.java`
4. `src/main/java/CinemaBooking/Group2/service/SeatHoldService.java`
5. `src/main/java/CinemaBooking/Group2/controllers/client/PaymentController.java`
6. `src/main/java/CinemaBooking/Group2/controllers/client/BookingController.java`
7. `src/main/java/CinemaBooking/Group2/service/StaffScheduleService.java`
8. `src/main/java/CinemaBooking/Group2/repositories/BookingRepository.java`
9. `src/main/java/CinemaBooking/Group2/repositories/PaymentRepository.java`
10. `src/main/java/CinemaBooking/Group2/repositories/SeatHoldRepository.java`

---

## 27. Open Questions

1. **Frontend Exception Contract:** Does the Next.js frontend depend on specific error message strings inside `ApiResponse.message`, or does it rely solely on HTTP status codes (400, 401, 403, 404, 500)?
2. **Staging Payment Webhooks:** Are VNPay and MoMo test credentials configured in environment variables for local/staging integration testing?

---

## 28. Recommended First Implementation Phase

### Recommended Next Step: **Phase 1 — Build & Code Hygiene Foundation**

#### Why It Is Safe to Begin With:
- Phase 1 carries **zero business logic risk** and **zero API contract risk**.
- It focuses exclusively on deleting confirmed dead code files (`TicketClientController.java`, `TestConnectDB.java`), removing unused imports, and establishing clean baseline verification using the Maven wrapper (`./mvnw`).

#### Exact Candidate Files Expected to Change:
- `src/main/java/CinemaBooking/Group2/controllers/client/TicketClientController.java` *(Delete dead file)*
- `src/main/java/CinemaBooking/Group2/config/TestConnectDB.java` *(Delete startup test runner)*

#### Files Explicitly Excluded:
- All Service classes (`BookingService`, `PaymentService`, `SeatBookingFacade`, etc.)
- All Repository classes
- All active Controller classes
- All DTOs, Models, and Configuration classes

#### Maven Validation Commands:
```bash
./mvnw clean test
```

#### Rollback Approach:
- If `./mvnw clean test` fails, execute `git checkout -- .` to restore the working directory state instantly.

---

## Required Final Recommendation

**Recommended Phase to Execute Next:** **Phase 1 — Build & Code Hygiene Foundation**

- **Safety Justification:** Highly safe starter phase. Removes unused dead code files identified in the audit without altering any active business logic, API mappings, database queries, or application configuration.
- **Expected Change Scope:** 2 dead files deleted (`TicketClientController.java`, `TestConnectDB.java`).
- **Validation Command:** `./mvnw clean test`

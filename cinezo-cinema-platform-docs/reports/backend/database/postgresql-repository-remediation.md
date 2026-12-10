# BÁO CÁO KỸ THUẬT: AUDIT TOÀN BỘ REPOSITORY & CHUẨN HÓA TƯƠNG THÍCH POSTGRESQL

> **Dự án:** Cinezo Cinema Platform  
> **Phạm vi:** `cinezo-cinema-platform-backend` (tầng Repository, SQL Constants, RowMapper & PostgreSQL Integration Testing)  
> **Database mục tiêu:** PostgreSQL 16.15 (`V1__baseline_schema.sql`, Flyway validated)  
> **Ngôn ngữ báo cáo:** Tiếng Việt  
> **Trạng thái tổng thể:** **COMPLETED (Backend & PostgreSQL Integration PASS; Browser UI verification dừng theo thao tác của người dùng)**

---

## 1. Executive Summary

### Hiện trạng trước khi sửa
Sau khi chuyển đổi cơ sở dữ liệu từ MySQL sang PostgreSQL 16.15 (với 39 phim thực tế đã import và Flyway baseline `V1__baseline_schema.sql`), tầng Repository (`JdbcTemplate`) của Backend vẫn còn tồn tại nhiều truy vấn và cơ chế JDBC đặc thù của MySQL:
- Lỗi runtime đã xác nhận tại `BookingRepository.cancelExpiredPendingBookings()` (được gọi mỗi phút bởi `BookingScheduler`) do cú pháp `DATE_SUB(NOW(), INTERVAL ? MINUTE)` gây `BadSqlGrammarException` / `PSQLException: ERROR: syntax error at or near "$1"`.
- Nhiều repository khác sử dụng cú pháp MySQL sẽ gây lỗi khi thực thi thực tế trên PostgreSQL: backtick identifiers (`` `cast` ``, `` `user` ``, `` `combo` ``, `` `combo_item` ``, `` `audit_log` ``), từ khóa bảo lưu không có dấu ngoặc kép (`FROM user`, `JOIN user`, `UPDATE user`, `AS cast`), `GROUP_CONCAT`, `FIND_IN_SET`, `TIME_FORMAT`, `LAST_INSERT_ID()`, `FROM DUAL`, `CURDATE()`, `DATE(...)`, `MONTH(...)`, `IFNULL`, `DELETE ... JOIN`, `COLLATE utf8mb4_0900_ai_ci`, so sánh/gán kiểu `boolean` cho cột `smallint`, truyền `String` không ép kiểu `jsonb` vào cột `jsonb`, và `Statement.RETURN_GENERATED_KEYS` kết hợp `GeneratedKeyHolder.getKey()`.

### Nguyên nhân gốc
1. **Khác biệt SQL Dialect giữa MySQL và PostgreSQL:** Hàm thời gian, tổng hợp chuỗi, tìm kiếm không dấu, xóa có join, khóa tự tăng (`LAST_INSERT_ID()`), bảng giả `DUAL`, và quy tắc chuẩn SQL cho `SELECT DISTINCT ... ORDER BY`.
2. **Reserved Keywords trong PostgreSQL:** `user` và `cast` là từ khóa bảo lưu của PostgreSQL, bắt buộc phải đặt trong dấu ngoặc kép (`"user"`, `"cast"`).
3. **Kiểu dữ liệu nghiêm ngặt của PostgreSQL:** Các cột cờ trạng thái trong `V1__baseline_schema.sql` có kiểu `smallint` (`0`/`1`), không cho phép so sánh hoặc gán trực tiếp kiểu `boolean` (`TRUE`/`FALSE`). Các cột JSON (`room.seat_layout`, `audit_log.details`) có kiểu `jsonb`, yêu cầu `CAST(? AS jsonb)` khi truyền chuỗi qua JDBC.
4. **Hành vi `GeneratedKeyHolder` của PostgreSQL JDBC:** `Statement.RETURN_GENERATED_KEYS` trả về toàn bộ cột của bản ghi vừa chèn khiến `keyHolder.getKey()` ném ngoại lệ; cần chỉ định rõ `new String[] { "id" }` hoặc dùng `RETURNING id`.
5. **Dữ liệu thể loại phim thực tế:** Bảng `movie` chứa cả thể loại tiếng Việt (`Hài hước, Tình cảm`, `Kinh dị`, `Hoạt hình, Phiêu lưu`, ...) và tiếng Anh (`Science Fiction`, ...), cần ánh xạ đầy đủ vào enum `Movie.MovieGenre` để không bị `null`.

### Phạm vi audit
- Toàn bộ **32 file** trong `src/main/java/com/cinezo/repositories/` (bao gồm 31 Repository + 1 helper `SearchLogicMovie`).
- File hằng số tên bảng `src/main/java/com/cinezo/ultis/StringValue.java`.
- Toàn bộ **18 RowMapper** trong `src/main/java/com/cinezo/mappers/`.
- Các Scheduled Tasks (`BookingScheduler`, `SeatScheduledTasks`), cấu hình datasource/Flyway (`application.yml`, `application-postgres.yml`, `V1__baseline_schema.sql`).

### Kết quả thực hiện
- Đã kiểm toán 100% các Repository và chuyển đổi toàn bộ SQL đang thực thi sang chuẩn PostgreSQL.
- Đã loại bỏ hoàn toàn các cú pháp MySQL không tương thích (xác minh bằng static scan trên toàn bộ `repositories/` và `ultis/`).
- Đã bổ sung bộ PostgreSQL Integration Test (`PostgresRepositoryIntegrationTest`) chạy trên database PostgreSQL 16.15 cô lập (`cinezo_test`), xác minh thực thi thực tế mọi Repository đã sửa và phát hiện + khắc phục thêm lỗi `SELECT DISTINCT ... ORDER BY` tại `ComboItemRepository`.
- Đã khởi động Backend kết nối PostgreSQL thực tế (`cinezo`, không xóa hay thay đổi dữ liệu): Flyway validate thành công, `BookingScheduler` chạy đúng lịch không phát sinh lỗi, toàn bộ 39 phim thực tế + tìm kiếm tiếng Việt không dấu + ảnh poster `/media/...` hoạt động ổn định.

---

## 2. Repository Inventory

| Repository | Methods Audited | Issues Found | Issues Fixed | Verification |
|---|---:|---:|---:|---|
| `auth/OtpRepository.java` | 4 | 1 | 1 | PASS (PG IT) |
| `auth/RefreshTokenRepository.java` | 7 | 2 | 2 | PASS (PG IT) |
| `booking/BookingRepository.java` | 22 | 8 | 8 | PASS (PG IT + Live Runtime) |
| `booking/BookingSeatRepository.java` | 2 | 0 | 0 | PASS (PG IT) |
| `booking/SeatHoldRepository.java` | 11 | 0 | 0 | PASS (PG IT) |
| `cinema/CinemaRepository.java` | 8 | 0 | 0 | PASS (PG IT) |
| `cinema/RoomRepository.java` | 9 | 3 | 3 | PASS (PG IT) |
| `cinema/SeatRepository.java` | 9 | 0 | 0 | PASS (PG IT) |
| `concessions/ComboItemRepository.java` | 13 | 2* | 2* | PASS (PG IT) |
| `concessions/ComboRepository.java` | 16 | 2* | 2* | PASS (PG IT + Live API) |
| `concessions/ProductRepository.java` | 11 | 1 | 1 | PASS (PG IT) |
| `content/BannerRepository.java` | 13 | 3 | 3 | PASS (PG IT + Live API) |
| `content/PostRepository.java` | 18 | 5 | 5 | PASS (PG IT + Live API) |
| `movies/MovieRepository.java` | 14 | 7 | 7 | PASS (PG IT + Live API + Unit) |
| `movies/MovieReviewAdminRepository.java` | 6 | 5 | 5 | PASS (PG IT) |
| `movies/MovieReviewRepository.java` | 9 | 3 | 3 | PASS (PG IT + Live API) |
| `movies/SearchLogicMovie.java` | 2 | 0 | 0 | PASS (Unit + Live API) |
| `notification/UserNotificationRepository.java` | 6 | 3 | 3 | PASS (PG IT) |
| `payment/PaymentRepository.java` | 8 | 1 | 1 | PASS (PG IT) |
| `pricing/PriceAdjustmentAdminRepository.java` | 9 | 7 | 7 | PASS (PG IT) |
| `pricing/VoucherRepository.java` | 12 | 2 | 2 | PASS (PG IT) |
| `reporting/AuditLogRepository.java` | 7 | 3 | 3 | PASS (PG IT) |
| `reporting/DashboardRepository.java` | 10 | 3 | 3 | PASS (PG IT) |
| `reporting/InvoiceRepository.java` | 6 | 3 | 3 | PASS (PG IT) |
| `showtime/ShowtimeRepository.java` | 8 | 2 | 2 | PASS (PG IT + Live API) |
| `showtime/ShowtimeSchedulerAdminRepository.java` | 17 | 2 | 2 | PASS (PG IT) |
| `showtime/ShowtimeSheetMapRepositories.java` | 1 | 0 | 0 | PASS (PG IT) |
| `staff/ScheduleRepository.java` | 19 | 3 | 3 | PASS (PG IT) |
| `staff/ShiftRepository.java` | 11 | 1 | 1 | PASS (PG IT) |
| `staff/StaffScheduleSwapRequestRepository.java` | 8 | 2 | 2 | PASS (PG IT) |
| `staff/StaffScheduleUrgentRequestRepository.java` | 9 | 2 | 2 | PASS (PG IT) |
| `users/UserRepository.java` | 18 | 19 | 19 | PASS (PG IT) |

*\*Ghi chú: Lỗi backtick `` `combo` `` và `` `combo_item` `` được sửa tập trung tại `StringValue.java`.*

Ngoài ra, đã chuẩn hóa thêm **4 RowMapper** (`BannerMapper`, `PostMapper`, `PaymentMapper`, `VoucherMapper`) để đọc `smallint` an toàn (`rs.getInt(...) != 0`) và chống `NullPointerException` với các cột `timestamp`/`date` có thể `NULL`.

---

## 3. Issue Details

| Issue ID | File | Method | Root Cause | Old SQL / Code | New SQL / Code | Status |
|---|---|---|---|---|---|---|
| PG-01 | `StringValue.java` | Constants | MySQL backticks trong tên bảng | ``"`combo`"``, ``"`combo_item`"`` | `"combo"`, `"combo_item"` | FIXED |
| PG-02 | `OtpRepository.java` | `countRecentRequests` | MySQL `DATE_SUB` | `DATE_SUB(NOW(), INTERVAL ? MINUTE)` | `NOW() - (? * INTERVAL '1 minute')` | FIXED |
| PG-03 | `RefreshTokenRepository.java` | `saveTokenHash` | `RETURN_GENERATED_KEYS` trả nhiều cột trên PG | `prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)` | `prepareStatement(sql, new String[] { "id" })` | FIXED |
| PG-04 | `RefreshTokenRepository.java` | `deleteExpiredTokens` | MySQL `DATE_SUB` | `DATE_SUB(NOW(), INTERVAL 7 DAY)` | `NOW() - INTERVAL '7 days'` | FIXED |
| PG-05 | `BookingRepository.java` | `cancelExpiredPendingBookings` | MySQL `DATE_SUB` (lỗi runtime xác nhận) | `DATE_SUB(NOW(), INTERVAL ? MINUTE)` | `NOW() - (? * INTERVAL '1 minute')` | FIXED |
| PG-06 | `BookingRepository.java` | `cancelExpiredPendingBookings` | MySQL `DELETE ... JOIN` | `DELETE sh FROM seat_hold sh JOIN booking_seat bs ON ...` | `DELETE FROM seat_hold sh USING booking_seat bs WHERE ...` | FIXED |
| PG-07 | `BookingRepository.java` | `generateBookingCode` | MySQL `IFNULL` & `LPAD` trên số nguyên | `LPAD(IFNULL(MAX(id), 0) + 1, 8, '0')` | `LPAD(CAST(COALESCE(MAX(id), 0) + 1 AS VARCHAR), 8, '0')` | FIXED |
| PG-08 | `BookingRepository.java` | `getUserEmail` | MySQL backtick `` `user` `` | ``FROM `user` `` | `FROM "user"` | FIXED |
| PG-09 | `BookingRepository.java` | `searchBookings` | MySQL `DATE()`, `GROUP_CONCAT`, so sánh date với String | `DATE(st.start_time) >= ?`, `GROUP_CONCAT(DISTINCT ... SEPARATOR ', ')` | `CAST(st.start_time AS DATE) >= CAST(? AS DATE)`, `STRING_AGG(DISTINCT ..., ', ' ORDER BY ...)` | FIXED |
| PG-10 | `BookingRepository.java` | `createBooking`, `createPayment` | `RETURN_GENERATED_KEYS` trên PG | `Statement.RETURN_GENERATED_KEYS` | `new String[] { "id" }` | FIXED |
| PG-11 | `RoomRepository.java` | `insert`, `update`, `updateSeatLayout` | Cột `seat_layout` kiểu `jsonb` nhận `varchar` | `seat_layout = ?` | `seat_layout = CAST(? AS jsonb)` | FIXED |
| PG-12 | `ComboItemRepository.java` | `findComboNamesByProductId` | PG cấm `SELECT DISTINCT` với `ORDER BY` ngoài select list | `SELECT DISTINCT c.name ... ORDER BY c.created_at DESC, c.id DESC` | `SELECT c.name ... GROUP BY c.id, c.name, c.created_at ORDER BY c.created_at DESC, c.id DESC` | FIXED |
| PG-13 | `ComboRepository.java`, `ProductRepository.java` | `create`, `createReturningId` | `RETURN_GENERATED_KEYS` trên PG | `Statement.RETURN_GENERATED_KEYS` | `new String[] { "id" }` | FIXED |
| PG-14 | `BannerRepository.java` | `create`, `update`, `findActiveByPosition` | Cột `is_active` kiểu `smallint` nhận `Boolean`/`true` | `banner.getIsActive()`, `true` | `Boolean.TRUE.equals(...) ? 1 : 0`, `1` | FIXED |
| PG-15 | `PostRepository.java` | `PUBLISHED_CONDITION`, `create`, `update`, `updateStatus` | `is_published = TRUE` & `boolean` trên `smallint`, `RETURN_GENERATED_KEYS` | `is_published = TRUE`, `setBoolean(7, ...)`, `RETURN_GENERATED_KEYS` | `is_published = 1`, `setInt(7, ... ? 1 : 0)`, `new String[] { "id" }` | FIXED |
| PG-16 | `MovieRepository.java` | `SEARCHABLE_TITLE`, `titleSearchOrder` | MySQL `COLLATE utf8mb4_0900_ai_ci` / `as_ci` | `REPLACE(LOWER(m.title), 'đ', 'd') COLLATE utf8mb4_0900_ai_ci` | `translate(LOWER(m.title), 'àá...đ', 'aa...d')` & `LOWER(m.title)` | FIXED |
| PG-17 | `MovieRepository.java` | `effectiveStatusExpr` | MySQL `DATE()`, `CURDATE()` | `DATE(m.end_date) < CURDATE()` | `CAST(m.end_date AS DATE) < CURRENT_DATE` | FIXED |
| PG-18 | `MovieRepository.java` | 6 methods SELECT/INSERT/UPDATE | MySQL backtick `` `cast` `` & unquoted `AS cast` | ``m.`cast` AS cast``, `` `cast` `` | `m."cast" AS "cast"`, `"cast"` | FIXED |
| PG-19 | `MovieRepository.java` | `createNewMovieReturnId`, `mapGenreAlias` | `RETURN_GENERATED_KEYS` & thiếu alias thể loại tiếng Việt / `Science Fiction` | `RETURN_GENERATED_KEYS`; thiếu mapping VN genres | `new String[] { "id" }`; bổ sung mapping đầy đủ cho toàn bộ 39 phim | FIXED |
| PG-20 | `MovieReviewAdminRepository.java` | `findAllReviews`, `countAllReviews`, `setHidden`, `getHidden` | Unquoted `JOIN user`, `Boolean` trên `smallint` `is_hidden` | `JOIN user`, `params.add(hidden)`, `queryForObject(..., Boolean.class)` | `JOIN "user"`, `hidden ? 1 : 0`, `queryForObject(..., Integer.class)` | FIXED |
| PG-21 | `MovieReviewRepository.java` | 5 methods + `createReviewAtomic` | Backtick `` `user` ``, `FROM DUAL`, `RETURN_GENERATED_KEYS` | ``JOIN `user` ``, `FROM DUAL`, `RETURN_GENERATED_KEYS` | `JOIN "user"`, bỏ `FROM DUAL`, `new String[] { "id" }` | FIXED |
| PG-22 | `UserNotificationRepository.java` | `create`, `mapRow` | `RETURN_GENERATED_KEYS` & `setBoolean` trên `smallint` `is_read` | `RETURN_GENERATED_KEYS`, `setBoolean(9, ...)` | `new String[] { "id" }`, `setInt(9, ... ? 1 : 0)` | FIXED |
| PG-23 | `PaymentRepository.java` | `getRevenueByMonth` | MySQL `MONTH()` | `where month(paid_at)=?` | `where EXTRACT(MONTH FROM paid_at) = ?` | FIXED |
| PG-24 | `PriceAdjustmentAdminRepository.java` | `findAll`, `create`, `update`, `updateActive`, `existsActiveOverlapDays` | MySQL `FIND_IN_SET`, `Boolean` trên `smallint`, `RETURN_GENERATED_KEYS` | `FIND_IN_SET(?, apply_on_days) > 0`, `Boolean`, `RETURN_GENERATED_KEYS` | `? = ANY(STRING_TO_ARRAY(REPLACE(apply_on_days, ' ', ''), ','))`, `1/0`, `new String[] { "id" }` | FIXED |
| PG-25 | `VoucherRepository.java` | `create`, `update` | Truyền `LocalDate` trực tiếp vào cột `timestamp` | `item.getStartAt()` | `Timestamp.valueOf(item.getStartAt().atStartOfDay())` | FIXED |
| PG-26 | `AuditLogRepository.java` | `getAll`, `findByIdValue`, `search`, `create`, `delete` | Backticks `` `audit_log` ``, sai tên cột `resouce_type`, `details` kiểu `jsonb` | `` `audit_log` ``, `resouce_type`, `?` | `audit_log`, `resource_type`, `CAST(? AS jsonb)` | FIXED |
| PG-27 | `DashboardRepository.java` | `insertAuditLog`, `findCinemaIdBy*`, `findDailyRevenue`, `find*Ranking`, `buildRevenueFilter` | `details` kiểu `jsonb`, unquoted `FROM user`, MySQL `DATE()` | `?`, `FROM user`, `DATE(b.paid_at)` | `CAST(? AS jsonb)`, `FROM "user"`, `CAST(b.paid_at AS DATE)` | FIXED |
| PG-28 | `InvoiceRepository.java` | `findInvoiceByBookingCode`, `findSeatsByBookingId`, `countInvoices`, `searchInvoices`, `buildWhereClause` | Backtick `` `user` ``, `GROUP_CONCAT`, `DATE()` với String | ``LEFT JOIN `user` ``, `GROUP_CONCAT`, `DATE(b.created_at) >= ?` | `LEFT JOIN "user"`, `STRING_AGG`, `CAST(b.created_at AS DATE) >= CAST(? AS DATE)` | FIXED |
| PG-29 | `ShowtimeRepository.java` | `effectiveMovieStatusExpr`, `getShowtimesPublicGrouped` | MySQL `DATE()`, `CURDATE()`, `TIME_FORMAT` | `DATE(...)`, `CURDATE()`, `TIME_FORMAT(s.start_time, '%H:%i')` | `CAST(... AS DATE)`, `CURRENT_DATE`, `TO_CHAR(s.start_time, 'HH24:MI')` | FIXED |
| PG-30 | `ShowtimeSchedulerAdminRepository.java` | `effectiveMovieStatusExpr`, `insertShowtime` | MySQL `DATE()`, `CURDATE()`, `LAST_INSERT_ID()` | `SELECT LAST_INSERT_ID()` | `INSERT INTO showtime (...) VALUES (...) RETURNING id` | FIXED |
| PG-31 | `ScheduleRepository.java`, `ShiftRepository.java`, `StaffScheduleSwapRequestRepository.java`, `StaffScheduleUrgentRequestRepository.java` | `create`, `find*`, `getAllStaff`, `findStaffById` | Unquoted `user` table & `RETURN_GENERATED_KEYS` | `join user u`, `from user u`, `RETURN_GENERATED_KEYS` | `join "user" u`, `from "user" u`, `new String[] { "id" }` | FIXED |
| PG-32 | `UserRepository.java` | Toàn bộ 18 method | Unquoted reserved table name `user` | `FROM user`, `INSERT INTO user`, `UPDATE user` | `FROM "user"`, `INSERT INTO "user"`, `UPDATE "user"` | FIXED |

---

## 4. Verification Results

| Test | Status | Evidence |
|---|---|---|
| Static Verification Scan (MySQL syntax) | **PASS** | `grep` toàn bộ `repositories/` và `ultis/`: 0 câu SQL thực thi còn MySQL dialect (chỉ còn comment Javadoc và DDL `@PostConstruct` bị bỏ qua khi `spring.flyway.enabled=true`). |
| Maven Compile (`./mvnw test-compile`) | **PASS** | Biên dịch sạch 299 main classes + 29 test classes bằng JDK 25 (`JBR-25.0.4.1`). |
| Unit & Characterization Tests (`./mvnw test`) | **FAIL (Pre-existing)** | 100/102 tests PASS (`MovieSearchTest`, `CommentCleanlinessTest`, `Phase06CookieAuthIntegrationTest`, `CinemaBookingBeApplicationTests`, v.v.). 2 test thất bại có sẵn trong `BackendArchitectureTest` (`com.cinezo.modules.*` chưa được tạo ở cấu trúc hiện tại, không liên quan PostgreSQL). |
| PostgreSQL 16.15 Integration Tests (`PostgresRepositoryIntegrationTest`) | **PASS** | 3/3 test suite PASS trên database cô lập `cinezo_test` (Flyway `V1` migrated, transaction rollback sau mỗi test), kiểm chứng thực thi thật toàn bộ 28+ repository. |
| Backend Startup & Flyway Validation (Live `cinezo` DB) | **PASS** | Khởi động trên port 8081 với profile `dev,postgres`: `HikariPool-1` kết nối PostgreSQL 16.15 thành công, `Flyway: Successfully validated 1 migration`, `Schema "public" is up to date`. |
| `BookingScheduler` Runtime Check | **PASS** | Log lúc `01:21:00`: `Running scheduled task to cancel expired pending bookings...` hoàn tất không phát sinh `BadSqlGrammarException` hay `PSQLException`. |
| Live Movie & Media APIs | **PASS** | `GET /api/public/movies?page=1&perPage=50` trả đủ 39/39 phim, `Null genres: 0`; `title=trai giam` tìm đúng `Trại Giam Hạnh Phúc`; `status=COMING_SOON` (16) & `NOW_SHOWING` (23); `/api/public/movie-detail/1`, `/movies/status`, `/movies/related`, `/public/banner`, `/public/posts`, `/public/combo`, `/client/reviews/1/rating`, `/client/reviews/1/comment` đều HTTP 200; `HEAD /media/movie/posters/ff4cbd10-55ab-487b-924f-8339a65a1e98.jpg` HTTP 200. |
| Frontend Browser E2E Verification (`http://localhost:3000`) | **PARTIAL / NOT RUN TO COMPLETION** | Trang chủ `http://localhost:3000` tải thành công và hiển thị phim thực tế (`Món Gà Của Linda`), tuy nhiên người dùng đã nhấn "Stop" (user takeover) trên cửa sổ trình duyệt trước khi hoàn tất kiểm tra trang chi tiết `/movies/24`. |

---

## 5. Remaining Issues

1. **Pre-existing Architecture Tests (`BackendArchitectureTest`):** 2 test kiểm tra package `com.cinezo.modules.*` thất bại từ trước khi thực hiện nhiệm vụ này vì codebase hiện tại tổ chức theo `com.cinezo.repositories.*` / `com.cinezo.service.*`. Không nằm trong phạm vi PostgreSQL remediation.
2. **DDL `@PostConstruct` khi `spring.flyway.enabled=false`:** 4 repository (`UserNotificationRepository`, `ScheduleRepository`, `StaffScheduleSwapRequestRepository`, `StaffScheduleUrgentRequestRepository`) vẫn giữ khối DDL MySQL trong `@PostConstruct` nhưng đã được bảo vệ bởi `if (flywayEnabled) return;`. Khi chạy với profile `postgres` (`spring.flyway.enabled=true`), các khối này không thực thi.
3. **Legacy unused broken SQL:** `PaymentRepository.search(String key)` (`where like ?`) và `AuditLogRepository.search(String key)` (`where name`) là code mẫu cũ không hợp lệ ở cả MySQL lẫn PostgreSQL và không được gọi trong luồng nghiệp vụ hiện tại; giữ nguyên phạm vi không tự ý thay đổi nghiệp vụ.
4. **Cơ sở dữ liệu test cô lập `cinezo_test`:** Đã được tạo riêng trên PostgreSQL cục bộ để phục vụ integration test mà không đụng chạm dữ liệu thật trong `cinezo`.
5. **Khởi động lại tiến trình Backend trên port 8080:** Hiện có tiến trình Backend đang lắng nghe trên port 8080 trước khi sửa; người dùng cần restart tiến trình đó (nếu chưa tự hot-reload qua DevTools) để áp dụng toàn bộ thay đổi mới trên port 8080.

---

## 6. Final Statistics

- **Tổng số Repository đã audit:** 32 file (31 Repository + `SearchLogicMovie`)
- **Tổng số method đã audit:** 303 methods (cùng 18 RowMappers và `StringValue`)
- **Tổng số câu SQL đã kiểm tra:** ~210+ câu SQL (static + dynamic)
- **Tổng số nhóm lỗi PostgreSQL phát hiện:** 32 nhóm lỗi (96 điểm sửa SQL/JDBC)
- **Tổng số nhóm lỗi đã sửa:** 32/32 (100% SQL đang thực thi)
- **Tổng số file thay đổi / tạo mới:** 32 file (26 file Repository/Utils, 4 file Mapper, 1 file Integration Test mới, 1 file Báo cáo kỹ thuật)
- **Tổng số test đã chạy:** 105 test (102 test có sẵn + 3 PostgreSQL Integration Test suites)
- **Tổng số test PASS:** 103 PASS (100/102 unit/characterization + 3/3 PostgreSQL Integration Tests)
- **Tổng số test FAIL:** 2 FAIL (đều là lỗi có sẵn ở `BackendArchitectureTest`)
- **Tổng số blocker:** 0

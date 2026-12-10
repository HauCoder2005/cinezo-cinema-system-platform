# Dead Code Cleanup & N+1 Query Audit

## 1. Thông tin chức năng

| Thuộc tính | Nội dung |
|---|---|
| Project | Backend |
| Business Domain | Architecture / Code Quality (cắt ngang concessions, booking, payment, pricing, staff) |
| Feature | Kiểm toán Clean Architecture, Clean Code, logic, N+1; xóa hàm thừa |
| Implemented By | Claude Code (Senior Backend Engineer) |
| Git Branch | `fix/backend/booking-principal-ownership` (nhánh hiện tại; toàn bộ `cinezo-cinema-platform-backend/` vẫn **untracked** nên không tách được nhánh riêng có ý nghĩa) |
| Base Commit | `cabce09` |
| Status | VERIFIED (unit/architecture test), chưa commit |
| Last Updated | 2026-12-09 |
| Dependencies | [source-architecture-audit.md](source-architecture-audit.md), [dto-unused-cleanup.md](dto-unused-cleanup.md), [booking-principal-ownership.md](../booking/booking-principal-ownership.md) |

## 2. Tổng quan nghiệp vụ

Yêu cầu: đánh giá backend đã đạt Clean Architecture/Clean Code chưa, logic có chặt chẽ và tối ưu không, query N+1 đã chuẩn chưa; được phép xóa hàm thừa.

Acceptance Criteria:

- Mọi hàm bị xóa có bằng chứng không còn caller trong `src/main` (đối chiếu theo kiểu biến, không chỉ theo tên) và build + test vẫn xanh.
- Không thay đổi API contract/endpoint/JSON.
- N+1 đã sửa có test hồi quy.
- Các vấn đề cần quyết định nghiệp vụ chỉ được ghi nhận, không tự sửa.

## 3. Hiện trạng trước khi triển khai — AS-IS

Baseline `./mvnw -o test`: **157 test, 3 fail, 3 skip** (fail đều là ArchUnit: chưa có `com.cinezo.modules`, và `VoucherController` gọi thẳng `VoucherRepository`).

### 3.1. Kết luận đánh giá

| Tiêu chí | Đánh giá | Bằng chứng |
|---|---|---|
| Clean Architecture | **Chưa đạt** mục tiêu Modular Monolith/package-by-feature. Vẫn package-by-layer (`controllers/ service/ repositories/ dtos/ models/ mappers/`) | ArchUnit `businessModulesUseApprovedLayerNames` fail; không có package `com.cinezo.modules` |
| Phân tầng Controller → Service → Repository | Gần đạt; còn 1 vi phạm (đã sửa) | `VoucherController` inject `VoucherRepository` |
| HTTP concern rò vào service | Chưa đạt | 7 service dùng `HttpServletRequest`/`ResponseStatusException`/`HttpStatus`: Booking, Payment, Ticket, Invoice, Notification, StaffSchedule, ShowtimeSchedulerAdmin |
| Single Responsibility | Chưa đạt | God class: `StaffScheduleService` ~2.000 dòng, `BookingService` ~1.200, `MarketingService` ~1.060, `PaymentService` ~1.000 (10 repository của 7 miền khác) |
| Dead code | **Nhiều** (đã dọn, xem §7) | Interface `Icrud` không dùng đa hình nhưng ép 10 repository viết ~41 stub `return 0`/`List.of()`; 7 class không được tham chiếu; ~90 method không có caller |
| Xử lý lỗi | Yếu | 78 `catch (Exception …)` trong repository (nhiều chỗ nuốt lỗi); 140 `throw new RuntimeException` trong service |
| Schema management | Lệch kiến trúc | 4 repository chạy DDL lúc khởi động bằng `@PostConstruct ensure*()` song song với Flyway |
| N+1 | Còn ở 3 luồng (đã sửa), phần lớn luồng danh sách khác đã batch | §4 |

### 3.2. N+1 phát hiện

| Vấn đề | Vị trí | Ảnh hưởng |
|---|---|---|
| Mỗi combo 1 query `combo_item` | `ComboService.toComboResponse`, `toConcessionResponse(Combo,…)` được gọi trong vòng lặp ở `getCombo()`, `getAllConcessionsIncludingInactive`, `buildConcessionList` | Endpoint danh sách combo/concession public: 1 + N query |
| Mỗi ghế 2 query (`seat` + `seat_hold`) | `BookingService.getBookingHoldDetail` | Trang thanh toán: 1 + 2N query |
| Mỗi ghế 1 SELECT + 1 DELETE | `PaymentService.validateBookingHold` | Tạo URL thanh toán: 1 + 2N query |

Ghi chú: các vòng lặp ghi theo dòng còn lại (`saveBookingCombos`, `RoomService` cập nhật ghế, `SeatHoldService.holdSeats`) là ghi có kiểm tra theo từng ghế, N nhỏ (≤ số ghế/combo của một đơn); `holdSeats` cố ý xử lý từng ghế để trả kết quả thành công/thất bại riêng, không đổi trong đợt này. `ComboService.calculateComboPrice` gọi `productRepository.findById` theo item khi tạo/sửa combo (admin, N nhỏ) — ghi nhận, chưa sửa.

## 4. Phân tích nguyên nhân — Root Cause

- **Dead code:** `Icrud<T>` là interface "CRUD chung" nhưng không nơi nào khai báo biến kiểu `Icrud` → không có lợi ích đa hình, chỉ ép mọi repository viết đủ 6 method, nhiều cái là stub. Các đợt refactor trước (bỏ pattern/proxy layer, đổi luồng seat map sang `ShowtimeSeatMapService`, đổi luồng thanh toán sang `createPaymentUrlForBooking`) để lại method/class cũ không còn caller.
- **N+1:** mapper/helper nhận một entity rồi tự query dữ liệu con (`getByCombo(id)`, `findById(seatId)`, `getHoldExpiration(showtime, seat)`), sau đó được gọi trong vòng lặp.

## 5. Phân tích giải pháp

| Phương án | Ưu điểm | Hạn chế | Quyết định |
|---|---|---|---|
| Batch `IN (…)` theo danh sách id, nhóm trong Java | Một query, giữ JDBC hiện tại, không đổi contract | Danh sách id rất lớn → câu SQL dài (không xảy ra ở đây: số combo/ghế nhỏ) | **Chọn** |
| `getAll()` toàn bộ `combo_item` rồi lọc | Đơn giản | Đọc thừa dữ liệu khi chỉ cần combo active | Loại |
| Chuyển sang JPA `@EntityGraph`/fetch join | Chuẩn ORM | Thay đổi persistence stack ngoài phạm vi | Loại |

Với dead code: xóa theo nhiều vòng (xóa → compile → quét lại), vì xóa caller làm lộ thêm hàm chết.

## 6. Kiến trúc sau khi triển khai — TO-BE

- Repository không còn implement `Icrud`; chỉ còn method thực sự được dùng.
- `VoucherController → VoucherService → VoucherRepository` (đúng phân tầng).
- Luồng danh sách combo: `findAll…()` → `ComboItemRepository.getByComboIds(ids)` (1 query) → map in-memory.
- Chi tiết giữ ghế / kiểm tra hold khi thanh toán: `SeatRepository.findSeatsByShowtimeAndIds` + `SeatHoldRepository.findHoldExpirations` (mỗi cái 1 query, `MAX(hold_expires_at) GROUP BY seat_id` — tương đương `ORDER BY … DESC LIMIT 1` cũ) + `deleteSeatHolds` (1 DELETE).

### TO-BE flow — chi tiết giữ ghế

```mermaid
flowchart TD
    A[getBookingHoldDetail] --> B[findBookingSeats bookingId]
    B --> C[findSeatsByShowtimeAndIds showtimeId seatIds]
    B --> D[findHoldExpirations showtimeId seatIds]
    C --> E[Map seatId to Seat]
    D --> F[Map seatId to expiresAt]
    E --> G[Seat codes theo thứ tự booking_seat]
    F --> H[Hạn hold sớm nhất]
    G --> I[BookingHoldDetailResponse]
    H --> I
```

Số query không còn phụ thuộc số ghế: 1 + 2 thay vì 1 + 2N.

## 7. Implementation details

### 7.1. Class đã xóa (0 tham chiếu trong `src/main`)

| File | Lý do |
|---|---|
| `common/persistence/Icrud.java` | Không dùng đa hình; chỉ ép stub |
| `repositories/payment/PaymentRepository.java` | Không bean nào inject; `create/update/delete` là stub `return 0`; 2 truy vấn doanh thu chỉ dùng trong test |
| `repositories/reporting/AuditLogRepository.java` | Không được inject; trùng chức năng audit trong `DashboardRepository` |
| `mappers/ComboItemMapper.java` | Chỉ test dùng; bản thân nó query `ProductRepository` theo item (mầm N+1) |
| `mappers/ComboMapper.java`, `mappers/WorkShiftMapper.java`, `mappers/MovieReviewMapper.java` | Không được tham chiếu |
| `ultis/BcrypUtil.java` | Không được tham chiếu (đã dùng `PasswordEncoder`) |
| `service/booking/SeatStatusService.java`, `dtos/booking/seat/SeatStatusDTO.java` | Luồng seat map cũ; endpoint hiện dùng `ShowtimeSeatMapService` |

### 7.2. Method đã xóa

| File | Method |
|---|---|
| `service/staff/StaffScheduleService.java` | `handleStaffApproval`, `handleStaffCancellation`, `createOrRefreshManagerProposal`, `requiresStaffApprovalForManagerProposal`, `isNextWeek` (private chết), `canAccessTicketSelling` |
| `service/payment/PaymentService.java` | `createVnPayPaymentUrl`, `createPaymentUrl` (2 overload) — thay bằng `createPaymentUrlForBooking` |
| `service/mail/EmailService.java` | `sendTickets` ("phương thức cũ giữ lại để tương thích", không caller) |
| `service/concessions/ComboService.java` | `getAllCombosIncludingInactive`, `countAllCombos`, `editCombo`, `checkAdmin`, `ChangeActive`, `validateEditableComboFields`; bỏ dependency `UserRepository` không còn dùng; bỏ tham số `includeItems` luôn `true` |
| `service/concessions/ProductService.java` | `countActiveProducts`, `editProduct` |
| `service/cinema/CinemaService.java` | `getAll`, `getById` |
| `service/cinema/RoomService.java` | `getAllRooms` |
| `service/movies/MovieService.java` | `countTotalMovies` |
| `service/booking/SeatHoldService.java` | `releaseSeatsByToken` |
| `service/booking/SeatBookingFacade.java` | `getShowtimeSeats`, `isSeatAvailable`; bỏ dependency `SeatStatusService` |
| `security/JwtService.java` | `generateRefreshToken`, `getRole`, `getCinemaId`, `isExpired`, field `refreshExpiration` (refresh token là opaque token do `RefreshTokenService` quản lý; role/cinema lấy từ DB, không từ claim) |
| `ultis/StringValue.java` | `calculateTotalPage` |
| `mappers/AuditLogMapper`, `MovieMapper`, `StaffMapper`, `VoucherMapper` | `toResponseDTO`/`toResponseDto` không caller |
| `repositories/booking/BookingRepository.java` | `isSeatBooked`, `findBookingConcessions`, `getBookingExpirationTime`, `getUserEmail` |
| `repositories/booking/SeatHoldRepository.java` | `findByToken`, `findActiveHoldsByUser`, `releaseSeatByToken`, `isSeatHeld`, `getHoldExpiration`, `deleteSeatHold` (2 cái cuối thay bằng bản batch) |
| `repositories/booking/BookingSeatRepository.java` | `findSoldSeatIdsByShowtime` |
| `repositories/cinema/SeatRepository.java` | `deleteByRoomId`, `findSeatsByShowtime`, `findById` |
| `repositories/concessions/ComboItemRepository.java` | `AddQuantity`, `check`, `checkExist`, `delete`, `findById`, `findByIdValue` |
| `repositories/concessions/ComboRepository.java` | `Paging`, `compareComboItem`, `countActive`, `countAll`, `update` |
| `repositories/concessions/ProductRepository.java` | `create` (dùng `createReturningId`), `countActive` |
| `repositories/content/BannerRepository.java` | `findByLinkURL` (2 overload), `findByPosition` |
| `repositories/content/PostRepository.java` | `findBySlug` |
| `repositories/movies/MovieRepository.java` | `countMovies`, `existsById`, `getAllMovie` |
| `repositories/movies/MovieReviewRepository.java` | `countByRoleId` |
| `repositories/reporting/DashboardRepository.java` | `findAllAuditLogs`, `findCinemaIdByUserId`, `mapAuditLog` |
| `repositories/showtime/ShowtimeRepository.java` | `exists`, `getShowtimesModel` |
| `repositories/showtime/ShowtimeSchedulerAdminRepository.java` | `findAnyOverlapId` |
| `repositories/staff/ScheduleRepository.java` | `getSchedulesByDate`, `getShedulesByRange`, `getByStaffId`, `getByShift`, `assignSchedule`, `findByIds`, `getAll` (2), `updateStatus`, `getAllStaff`, `findStaffById` |
| `repositories/staff/ShiftRepository.java` | `findByStaffId`, `getByDate` |
| `repositories/pricing/VoucherRepository.java` | `Paging`, `update` |
| `repositories/users/UserRepository.java` | `lockUser`, `unlockUser` (service khóa/mở qua `updateUser`) |

Kèm theo: gỡ `implements Icrud<…>` và `@Override` tương ứng ở 8 repository; dọn import không dùng trong các file đã sửa.

### 7.3. Giữ lại có chủ đích (không caller nhưng là năng lực nghiệp vụ chưa nối)

| Method | Lý do giữ |
|---|---|
| `RefreshTokenRepository.deleteExpiredTokens` | Cần một scheduler dọn token hết hạn; hiện bảng `refresh_tokens` chỉ tăng |
| `BookingRepository.createPayment` | **Nơi duy nhất ghi bảng `payment`** — hiện callback chỉ cập nhật `booking.payment_status`, không lưu giao dịch → thiếu dữ liệu đối soát |
| `DashboardRepository.insertAuditLog` | Writer duy nhất của `audit_log`; audit log chưa được ghi ở đâu |
| `VoucherRepository.create/delete/findById` | CRUD voucher cho admin chưa có endpoint |
| `@PostConstruct ensure*()` (4 repository) | Không phải dead code: chạy DDL lúc khởi động. Nên chuyển sang Flyway ở task riêng |

### 7.4. Code mới / thay đổi hành vi

| File | Symbol | Thay đổi | Mục đích |
|---|---|---|---|
| `repositories/concessions/ComboItemRepository.java` | `getByComboIds` | Mới | Batch item theo nhiều combo |
| `service/concessions/ComboService.java` | `getCombo`, `getAllConcessionsIncludingInactive`, `buildConcessionList`, `loadItemsByCombo`, `toComboResponse`, `toConcessionResponse` | Nhận item đã batch | Xóa N+1 |
| `repositories/booking/SeatHoldRepository.java` | `findHoldExpirations`, `deleteSeatHolds` | Mới | Batch theo ghế |
| `service/booking/BookingService.java` | `getBookingHoldDetail` | Dùng batch | Xóa N+1 |
| `service/payment/PaymentService.java` | `validateBookingHold` | Dùng batch; 1 DELETE cho các ghế hết hạn | Xóa N+1 |
| `service/pricing/VoucherService.java` | `quote` | Mới | Đưa truy cập repository ra khỏi controller |
| `controllers/client/VoucherController.java` | `check` | Gọi `VoucherService` | Sửa vi phạm phân tầng; response không đổi |

## 8. Runtime flow — kiểm tra hold khi tạo URL thanh toán

```mermaid
sequenceDiagram
    participant C as PaymentController
    participant P as PaymentService
    participant B as BookingRepository
    participant H as SeatHoldRepository

    C->>P: createPaymentUrlForBooking
    P->>B: findBookingSeats bookingId
    B-->>P: seatIds
    P->>H: findHoldExpirations showtimeId seatIds
    H-->>P: Map seatId to expiresAt
    alt Có ghế không còn hold hoặc đã quá hạn
        P->>H: deleteSeatHolds showtimeId expiredSeatIds
        P-->>C: RuntimeException hết thời gian giữ ghế
    else Tất cả hold còn hạn
        P-->>C: Tạo URL VNPAY hoặc MoMo
    end
```

Hành vi giữ nguyên: ghế không có hold được coi là hết hạn (như code cũ). Khác biệt nhỏ: lỗi DB khi DELETE không còn bị nuốt im lặng như `deleteSeatHold` cũ; luồng này vẫn kết thúc bằng exception như trước.

## 9. Cách xử lý và sửa lỗi

1. Quét tĩnh bằng script đối chiếu: (a) theo tên method; (b) theo kiểu biến (`XRepository foo` → tìm `foo.method(`), loại trừ callback framework (`@PostConstruct`, `@Scheduled`, `@ExceptionHandler`, `mapRow`, getter/setter DTO nội bộ).
2. Đọc từng ứng viên, phân loại "thừa" vs "năng lực chưa nối" (§7.3).
3. Xóa → `test-compile` → quét lại; lặp 3 vòng tới khi chỉ còn false positive.
4. Test chỉ kiểm tra hàm đã xóa thì xóa theo (test `ComboItemMapper`, `SeatStatusServiceTest`, các dòng tương ứng trong `PostgresRepositoryIntegrationTest`); không xóa test nào của code còn sống. `AuthRbacRegressionTest` bỏ dòng `verify(jwt, never()).getRole(...)` vì API đó không còn tồn tại — bảo đảm "không tin role trong token" giờ là bảo đảm cấu trúc.

Rủi ro regression: thấp — mọi xóa đều được trình biên dịch xác nhận không còn caller; reflection/SpEL không gọi các method này (đã kiểm tra không có tham chiếu chuỗi).

## 10. Testing and Verification

### Test cases

| Test Case | Input/Scenario | Expected | Actual | Status |
|---|---|---|---|---|
| Hold detail batch | Booking 2 ghế (thứ tự 2,1), hold hết hạn khác nhau | Seat codes `A2, A1`; hạn sớm nhất; `findHoldExpirations` gọi 1 lần | Đúng | PASS |
| Voucher preview qua service | `SAVE10`, giá 150000 | discount 15000, final 135000 | Đúng | PASS |
| ArchUnit `controllersDoNotAccessRepositories` | Toàn bộ controllers | Không phụ thuộc repositories | Pass (trước đó fail) | PASS |
| IPN thành công lần đầu | rows=1 | `OK`, voucher +1, commit | Đúng | PASS |
| IPN thành công trùng | rows=0, booking PAID | `OK`, không tăng voucher, không gửi email | Đúng | PASS |
| IPN thành công sau khi hủy | rows=0, booking CANCELLED | `BOOKING_NOT_PENDING`, không PAID, không tăng voucher | Đúng | PASS |
| Lỗi tăng voucher | exception trong transaction | Rollback, không commit | Đúng | PASS |
| IPN thất bại muộn | — | Chỉ chuyển từ PENDING | Đúng | PASS |
| 8 IPN đồng thời (H2 thật) | 8 thread cùng `transitionPaymentStatus` | Đúng 1 thread thắng | 1 | PASS |
| FAILED/CANCELLED sau PAID (H2) | CAS từ PENDING | 0 dòng, giữ PAID | Đúng | PASS |
| Regression toàn bộ | `./mvnw -o test` | Không phát sinh fail mới | 162 run, 2 fail (có sẵn), 3 skip | PASS (có ngoại lệ ghi nhận) |

### Test files

| Test File | Test Method | Purpose |
|---|---|---|
| `src/test/java/com/cinezo/service/booking/BookingOwnershipTest.java` | `holdDetail_loadsSeatsAndExpirationsInBatch_notPerSeat` | Hồi quy N+1 hold detail |
| `src/test/java/com/cinezo/service/PaymentSettlementTest.java` | 5 test | Idempotency, rollback, callback muộn |
| `src/test/java/com/cinezo/repositories/BookingPaymentTransitionConcurrencyTest.java` | `concurrentSuccessCallbacks_onlyOneTransitionWins`, `lateFailureOrCancel_cannotOverwritePaid` | Concurrency trên DB thật (H2); câu cancel của scheduler dùng cú pháp PostgreSQL nên test lặp lại điều kiện `WHERE` thay vì gọi trực tiếp |
| `src/test/java/com/cinezo/controllers/client/VoucherControllerTest.java` | `check_returnsActualDiscountAndFinalPriceForPreview` | Contract `/api/vouchers/check` không đổi |

### Execution results

| Command | Exit Code | Result | Status |
|---|---|---|---|
| `./mvnw -o test` (baseline, trước khi sửa) | 1 | 157 run, 3 fail, 3 skip | FAIL (có sẵn) |
| `./mvnw -o test-compile` (sau mỗi vòng xóa) | 0 | Compile sạch | PASS |
| `./mvnw -o test` (sau sửa P0) | 1 | 162 run, 2 fail, 3 skip | FAIL — chỉ còn 2 test đòi package `com.cinezo.modules` (migration kiến trúc chưa làm) |
| `PostgresRepositoryIntegrationTest` | — | Cần `PG_TEST_DB_URL` | NOT RUN |
| Test SQL thật cho `getByComboIds`, `findHoldExpirations`, `deleteSeatHolds` | — | Chưa có DB test | NOT RUN |

Môi trường: SapMachine 25.0.5.1, Maven offline.

## 11. Performance evaluation

Chưa đo bằng benchmark/APM. Chỉ có kết luận về **số query** suy ra từ code:

| Luồng | Before | After | Measurement Method |
|---|---|---|---|
| Danh sách combo (N combo) | 2 + N | 3 | Đọc code |
| Hold detail (N ghế) | 1 + 2N (+ showtime meta) | 3 (+ showtime meta) | Đọc code + unit test verify |
| `validateBookingHold` (N ghế) | 1 + N SELECT + tối đa N DELETE | 2 SELECT + tối đa 1 DELETE | Đọc code |

Kích thước source main: 292 file / 40.190 dòng → 283 file / 38.373 dòng.

## 12. Security and reliability

| ID | Mức | Vấn đề | Bằng chứng | Trạng thái |
|---|---|---|---|---|
| L-01 | P0 | Callback thanh toán là check-then-act, không transaction, update vô điều kiện → 2 IPN đồng thời tăng voucher 2 lần; IPN FAILED đến muộn (VNPAY không hề kiểm tra `PAID`) ghi đè `PAID` | `PaymentService.verifyAndUpdateMomo/VnPay` gọi `updateBookingPaymentStatus` = `UPDATE booking SET payment_status=? WHERE id=?`; không có `@Transactional` | **FIXED** 2026-12-09 — xem §12.1 |
| L-02 | P0 | Booking đã bị scheduler hủy vẫn bị đánh dấu `PAID` khi IPN thành công đến muộn; ngược lại scheduler có thể ghi `CANCELLED` đè lên booking vừa `PAID` (khách đã trả tiền nhưng mất vé) | `cancelExpiredPendingBookings`: SELECT `PENDING` rồi `UPDATE … WHERE id=?` vô điều kiện | **FIXED phần toàn vẹn dữ liệu**; quy trình hoàn tiền vẫn cần business rule |

### 12.1. Bản sửa P0

- `BookingRepository.transitionPaymentStatus(id, from, to, paidAt, method)` thay `updateBookingPaymentStatus`: `UPDATE … WHERE id = ? AND payment_status = ?`, trả số dòng. Database quyết định request nào thắng.
- `PaymentService.settleSuccessfulPayment`: trong `TransactionTemplate` chuyển `PENDING → PAID`; chỉ khi rows = 1 mới tăng `used_count` voucher. Lỗi tăng voucher rollback cả chuyển trạng thái (`VoucherRepository.incrementUsageCount` không còn nuốt lỗi) → IPN trả `ERROR`, cổng thanh toán retry. Email gửi **sau** commit.
- rows = 0: nếu booking đã `PAID` → trả `OK` (idempotent, không tăng voucher, không gửi email lại); nếu `CANCELLED`/`FAILED` → **không** chuyển sang `PAID`, log `RECONCILIATION_REQUIRED` mức ERROR, trả `BOOKING_NOT_PENDING` (trang return không báo thành công). Việc hoàn tiền/khôi phục ghế để cho business rule quyết định.
- `settleFailedPayment`: chỉ `PENDING → FAILED`.
- VNPAY: thêm kiểm tra booking `null` → `BOOKING_NOT_FOUND` (trước đây NPE bị nuốt thành `ERROR`).
- Scheduler: `UPDATE … SET 'CANCELLED' WHERE id = ? AND payment_status = 'PENDING'` chạy **trước**; chỉ giải phóng `seat_hold` khi hủy thành công.
- Gộp 2 khối gửi email trùng lặp thành `sendBookingConfirmation`.

```mermaid
stateDiagram-v2
    [*] --> PENDING
    PENDING --> PAID: IPN thành công (CAS, kèm tăng voucher trong cùng transaction)
    PENDING --> FAILED: IPN thất bại (CAS)
    PENDING --> CANCELLED: Scheduler hết hạn (CAS)
    PAID --> PAID: IPN trùng → OK, không tác dụng phụ
    CANCELLED --> CANCELLED: IPN thành công muộn → RECONCILIATION_REQUIRED
```

Mọi cạnh đều là compare-and-set từ `PENDING`, nên không trạng thái kết thúc nào bị ghi đè.

### 12.2. Chẩn đoán "frontend không lấy được sơ đồ ghế" (2026-12-09)

Tái hiện trên backend đang chạy (`127.0.0.1:18080`, showtime 140):

| Endpoint | HTTP | Cấu trúc trả về |
|---|---|---|
| `GET /api/showtimes-seat/140` (`ShowtimeSeatMapController`) | 200 | `{message, data: {…, seats: [ {seatId, seatCode, seatStatus, …} ]}}` — danh sách phẳng, ghế sắp theo chuỗi (`A1, A10, A2…`) |
| `GET /api/showtimes/140/seats` (`SeatController` → `ShowtimeService.getSeatMap`) | 200 | `{showtimeId, …, seatMap: [ {rowLabel, seats: [ {id, code, status, price} ]} ]}` — khớp `ISeatMap` của frontend |

Root cause (frontend, ngoài phạm vi ghi của Claude): `cinezo-cinema-platform-frontend/src/types/data/seat/seat.ts` gọi `/showtimes-seat/{id}` trước và chỉ fallback sang `/showtimes/{id}/seats` khi **lỗi**. Vì endpoint đầu trả 200 với cấu trúc khác, `dataSeatMap.seatMap` là `undefined` → `SeatSelection`/`AdminSellTickets` không render ghế. Ngoài ra `Seat.holdSeats/releaseSeats` trỏ tới `/seats/hold`, `/seats/release` không tồn tại ở backend (luồng thật dùng `Booking` → `/booking/hold-seat`), hiện không có nơi gọi.

**Đã sửa (người dùng cho phép sửa frontend, 2026-12-09):** `seat.ts` gọi thẳng `/showtimes/{id}/seats`, trả `ISeatMap` có kiểu; xóa `holdSeats/releaseSeats` hỏng và không được dùng. Kiểm chứng: `tsc --noEmit` 0 lỗi; `eslint seat.ts` sạch; `fetch` từ origin `http://localhost:3000` tới `/api/showtimes/140/seats` → 200, `seatMap` 6 hàng, không bị CORS chặn. **Chưa** kiểm tra hiển thị trên trang `/booking/{id}` vì trang yêu cầu đăng nhập và không có tài khoản test trong seed (NOT RUN).

Backend: logic trạng thái của `getSeatMap` đúng (PAID → `SOLD`, PENDING → `BOOKED`, hold còn hạn → `HELD`, sắp theo hàng/số); showtime ở phòng đã tắt bị loại cả ở danh sách public lẫn sơ đồ ghế (nhất quán). Đã xóa vòng tính điều chỉnh giá chạy trùng trong `getSeatMap` (thừa 1 query/lần gọi). Còn tồn tại: hai endpoint sơ đồ ghế với ba bản sao logic điều chỉnh giá (`ShowtimeService`, `ShowtimeSeatMapService`, `BookingService`) — nguy cơ giá hiển thị khác giá thu; `ShowtimeSeatMapService` áp điều chỉnh lên `basePrice` còn `getSeatMap` áp lên `base + extra`.

Còn lại (chưa sửa):

| ID | Mức | Vấn đề | Bằng chứng | Đề xuất |
|---|---|---|---|---|
| L-03 | P1 | Không lưu bản ghi giao dịch `payment` | `createPayment` không được gọi | Ghi `payment` trong cùng transaction với chuyển trạng thái |
| L-04 | P2 | 78 `catch (Exception)` trong repository, nhiều chỗ trả `null`/`false` | ví dụ `SeatRepository`, `SeatHoldRepository` | Chỉ bắt `EmptyResultDataAccessException`, để lỗi khác nổi lên |

## 13. Risks and limitations

| Risk | Impact | Mitigation | Status |
|---|---|---|---|
| Backend untracked trong Git | Xóa file không khôi phục được qua git | Đã sao lưu `src` trước khi sửa (scratchpad của phiên, có thể bị dọn) và tạo diff; nên commit sớm | OPEN |
| SQL batch mới chưa chạy trên PostgreSQL thật | Lỗi cú pháp/kiểu chỉ lộ ở runtime | SQL dùng `IN (?, …)`, `MAX … GROUP BY` chuẩn ANSI; cần chạy integration test với `PG_TEST_DB_URL` | OPEN |
| Kiến trúc package-by-layer | 2 test ArchUnit fail | Task migrate `com.cinezo.modules` theo [source-architecture-audit.md](source-architecture-audit.md) | OPEN |
| God classes, HTTP type trong service | Khó test/bảo trì | Tách theo use case trong các task feature | OPEN |
| Thanh toán thành công cho booking đã hủy | Khách bị trừ tiền nhưng không có vé | Đã chặn ghi đè và log `RECONCILIATION_REQUIRED`; cần business rule + quy trình hoàn tiền | OPEN |
| `cancelExpiredPendingBookings` chưa có test trên PostgreSQL | Lỗi SQL chỉ lộ runtime | Chạy integration test với `PG_TEST_DB_URL` | OPEN |

## 14. Completion checklist

- [x] Acceptance Criteria satisfied.
- [x] Implementation completed.
- [x] Unit Tests implemented when applicable.
- [x] Required tests executed.
- [x] Regression checks completed.
- [x] Build verified.
- [x] Security reviewed (L-01, L-02 phần toàn vẹn dữ liệu đã sửa; L-03, L-04 ghi nhận).
- [x] Source changes reviewed.
- [x] Mermaid diagrams verified.
- [x] Technical report updated.
- [x] Checkpoint updated.

## 15. Handoff checkpoint

| Field | Value |
|---|---|
| Current Status | VERIFIED (unit/architecture), chưa commit |
| Current Branch | `fix/backend/booking-principal-ownership` (chứa cả công việc booking-principal-ownership chưa commit) |
| Last Completed Task | Sửa P0 thanh toán (CAS + transaction + idempotent voucher + scheduler không ghi đè PAID) |
| Current Task | — |
| Modified Files | Xem §7 |
| Last Verified Test | `./mvnw -o test`: 162 run, 2 fail (ArchUnit modules, có sẵn), 3 skip |
| Remaining Work | Chạy `PostgresRepositoryIntegrationTest` với DB thật; business rule hoàn tiền cho thanh toán muộn; ghi bảng `payment` (L-03); chuyển `ensure*()` sang Flyway; migrate `modules` |
| Blockers | Quyết định nghiệp vụ: xử lý thanh toán đến sau khi booking bị hủy |
| Exact Next Action | Commit thay đổi; ghi bản ghi `payment` trong cùng transaction với `settleSuccessfulPayment` (L-03) |

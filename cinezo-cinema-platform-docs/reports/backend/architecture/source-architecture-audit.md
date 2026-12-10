# Kiểm toán kiến trúc source Backend Cinezo

**Trạng thái:** `IN_PROGRESS` · **Ngày:** 2026-12-04 · **Agent:** Codex (Senior Backend Engineer) · **Nhánh:** `main`

**Lưu ý checkpoint:** số liệu package/path trong báo cáo này là snapshot **trước** khi đồng bộ root package. Source hiện đã chuyển sang `com.cinezo`; xem [báo cáo di chuyển Java package](java-package-root.md). Các phát hiện về trách nhiệm class và ranh giới module vẫn là backlog cần kiểm chứng lại khi refactor từng feature.

**Runtime checkpoint mới:** JBR 25 đã được tìm thấy, Java 25/Spring Boot 3.5.16 đã compile; xem [báo cáo foundation](../foundation/README.md). Mục `JAVA_HOME` bị chặn ở cuối audit này chỉ mô tả thời điểm audit ban đầu.

**Chuẩn đã duyệt:** Modular Monolith, package by feature, Spring Boot layered architecture, root `com.cinezo`, SOLID/DRY/KISS/YAGNI và composition over inheritance. Các layer dùng tên Spring Boot quen thuộc; chỉ tạo package có code thực tế. Quyết định này thay thế hướng dẫn package cũ nếu có mâu thuẫn. Không ép cấu trúc `api/application/domain/infrastructure`, port/adapter, hoặc tách model domain/persistence khi không có nhu cầu được chứng minh.

## Phạm vi và nguồn chứng cứ

Kiểm kê tĩnh toàn bộ 298 file Java sản phẩm và 21 file Java test trong `cinezo-cinema-platform-backend`. Đọc `AGENTS.md`, `README.md`, báo cáo business audit và database redesign; phân tích XML trang 3 **Backend Architecture** của Draw.io và trích văn bản PDF trang tương ứng. `BUSINESS_ANALYSIS.md` và `IMPLEMENTATION.md` không có trong workspace. Sơ đồ mô tả đích đến, không chứng minh runtime hiện tại. Những chỗ ghi `PROPOSED` bên dưới là mapping cần xác minh theo từng feature, không phải quyết định nghiệp vụ đã duyệt.

Git hiện ở `main`: 744 file ở đường dẫn `backend/`, `frontend/` cũ hiện là deleted; các thư mục `cinezo-*` mới untracked; staged diff rỗng. Đây là lần chuyển cây chưa commit. Không tạo nhánh, di chuyển source, commit hoặc nhập thay đổi khác vào đợt chuyển cây này trong audit. Không sửa migration `V01`–`V04` và `V06` đang thuộc Database Redesign.

## Cấu trúc và công nghệ thực tế

| Quan sát | Bằng chứng | Hệ quả |
|---|---|---|
| 298/298 file khai báo `CinemaBooking.Group2.*`; cây vật lý là `src/main/java/Cinezo-Cinema/Dev-Cinezo-Cinema/` | package declaration; `CinemaBookingBeApplication.java` | Chưa có `com.cinezo`; đường dẫn vật lý không khớp package Java, Maven vẫn biên dịch nhờ quét source. Đổi package là thay đổi diện rộng cần build và regression. |
| Cây top level: `dtos` 125, `models` 37, `service` 33, `repositories` 32, `controllers` 29, `mappers` 18, `ultis` 7, `security` 7, `config` 4, `exceptions` 3, `helpers` 1, ứng dụng 2 | kiểm kê file Java | Package by layer toàn cục; chỉ concessions/marketing có một phần package theo feature. `service` số ít, `ultis` sai chính tả, enum nằm trong `models/Enum`. |
| Spring Boot parent 4.0.0, Java 21, JDBC, Security, JWT; không thấy Flyway, Spring Session JDBC, JPA, Redis, WebSocket, ArchUnit trong manifest | `pom.xml` | Khác mục tiêu Java 25/Spring Boot 3.5/Session JDBC. Task structural không thay đổi version hoặc auth. Chưa có cơ sở ép repository JDBC thành JPA. |
| Schema runtime legacy ở `src/main/resources/schema.sql`; báo cáo database mô tả `V01`–`V04`, `V06` nhưng không tìm thấy các file migration đó trong workspace hiện tại (`rg --files -uu`) | database `README.md`, `verification.md`, kiểm kê file | Chưa thể xác minh DDL/Flyway từ migration thực tế; không đổi query/DB model hoặc bật schema mới khi chuẩn hóa package. |
| `src/test` có 21 file Java, chủ yếu characterization cho controller và test kiến trúc cũ; test resource dùng H2 legacy | kiểm kê test, `application-test.properties` | Chưa có bằng chứng regression cho cấu trúc module mới hoặc concurrency MySQL. |

Trang 3 Draw.io/PDF xác nhận một ứng dụng Spring Boot, các module cùng JVM, Controller → Application Service → Data Access, transaction ở use case, module gọi nhau qua contract/event, MySQL là nguồn dữ liệu chính. Các miền trên sơ đồ gồm Identity, Movie, Cinema, Showtime, Booking, Payment, Ticket, Pricing, Promotion, Concession, Workforce, Content, Notification, Reporting. Danh sách này là kiến trúc mục tiêu; module cụ thể dưới đây bám cả source hiện hành.

## Mapping class migration theo trách nhiệm

Đường dẫn đích đều bắt đầu bằng `com.cinezo`; tên package số nhiều dùng thống nhất. Không tạo package khi chưa có class cần đặt. DTO phải được phân loại request/response theo vai trò thực tế, tránh đổi tên class và JSON contract chỉ vì đổi package.

| Module đích (PROPOSED) | Controller / service / repository / model hoặc mapper hiện có | Ghi chú ranh giới |
|---|---|---|
| `modules/auth` | `AuthController`; `AuthService`, `RegisterService`, `ChangePasswordService`, `ForgotPasswordService`, `RefreshTokenService`; `OtpRepository`, `RefreshTokenRepository`; `Otp`, `RefreshToken`; `OtpMapper`, `RefreshTokenMapper`; `dtos/auth/*` | `UserRepository` thuộc users; auth dùng public user service/contract sau khi tách. Giữ JWT hiện hành trong structural phase. |
| `modules/users` | `UserController`; `UserService`; `UserRepository`; `User`, `Role`; `UserMapper`; `dtos/admin/*`, `dtos/client/*` | Phân biệt user account với staff schedule; scope chi nhánh cần audit riêng. |
| `modules/cinemas` | `CinemaController`, `RoomController`; `CinemaService`, `RoomService`; `CinemaRepository`, `RoomRepository`, `SeatRepository`; `Cinema`, `Room`, `Seat`; `CinemaMapper`, `RoomMapper`, `SeatMapper`; `dtos/cinema/*`, `dtos/room/*`, phần seat layout trong `dtos/seat/*` | `Seat` là layout của room; inventory/hold cho showtime thuộc bookings hoặc showtimes theo use case. Không áp trạng thái chi nhánh mới khi quy tắc chưa duyệt. |
| `modules/movies` | `MovieController`, `MoviePublicController`, các `MovieReview*Controller`; `MovieService`, `MovieReviewService`, `MovieReviewAdminService`; `MovieRepository`, `MovieReviewRepository`, `MovieReviewAdminRepository`; `Movie`, `MovieReview`; `MovieMapper`, `MovieReviewMapper`; `dtos/movie/*`, `dtos/movie_review/*`; `SearchLogicMovie` | Review hiện gắn movie, không cần module riêng cho đến khi có ranh giới độc lập. |
| `modules/showtimes` | `ShowtimeController`, `ShowtimeSchedulerAdminController`, `ShowtimeSeatMapController`; `ShowtimeService`, `ShowtimeSchedulerAdminService`, `ShowtimeSeatMapService`; `ShowtimeRepository`, `ShowtimeSchedulerAdminRepository`, `ShowtimeSheetMapRepositories`; `Showtime`; `dtos/showtime/*`, `dtos/scheduler/*` | Seat map đọc booking/hold cần public query contract; kiểm tra quyền và overlap ở task riêng. |
| `modules/bookings` | `BookingController`, `BookingAdminController`, `SeatController`; `BookingService`, `SeatHoldService`, `SeatStatusService`, `SeatBookingFacade`, `BookingScheduler`, `SeatScheduledTasks`; `BookingRepository`, `BookingSeatRepository`, `SeatHoldRepository`; `Booking`, `BookingSeat`, `BookingConcession`, `SeatHold`; `dtos/booking/*`, phần hold/status của `dtos/seat/*` | Scheduler chỉ gọi application service, không trực tiếp repository khi chuyển trạng thái. Giữ API `/api/...` hiện hành. |
| `modules/payments` | `PaymentController`; `PaymentService`; `PaymentRepository`; `Payment`, `PaymentMethod`, `PaymentStatus`; `PaymentMapper` | PaymentService hiện phụ thuộc nhiều repository miền khác. Cần tách public contracts và callback transition sau schema/ownership audit, không chuyển cơ học. |
| `modules/tickets` | `TicketController`; `TicketService`; `dtos/ticket/*` | Vé legacy đang gắn `BookingSeat`; không tạo entity/repository mới trước khi schema mới được chốt. |
| `modules/concessions` | `ComboManageController`, `ComboController`; `ComboService`, `ProductService`; `ComboRepository`, `ComboItemRepository`, `ProductRepository`; `Combo`, `ComboItem`, `Product`; `ComboMapper`, `ComboItemMapper`, `ProductMapper`; concession DTO trừ voucher | Source đã phân nhóm một phần. Giữ `Icrud` chỉ sau khi xác minh giá trị của contract này. |
| `modules/promotions` hoặc `modules/pricing` | `PriceAdjustmentAdminController`; `PriceAdjustmentAdminService`; `PriceAdjustmentAdminRepository`, `VoucherRepository`; `PriceAdjustment`, `Voucher`, `DiscountType`; `VoucherMapper`; voucher và price adjustment DTO | Sơ đồ kiến trúc phân biệt Pricing và Promotion; tách module theo rule giá và voucher khi audit feature, không ép cả hai thành một. |
| `modules/content` | `HomeController`, `HomeAdminController`, `AdminPostController`, `ClientPostController`; `BannerService`, `MarketingService`; `BannerRepository`, `PostRepository`; `Banner`, `Post`; `BannerMapper`, `PostMapper`; `dtos/home/*`, `dtos/marketing/*`, post exceptions | `HomeController` có thể là composition endpoint, phải xem dependency trước khi đặt hẳn vào content. |
| `modules/staff` | `StaffController`; `StaffScheduleService`, `StaffRegistrationWindowService`; `ScheduleRepository`, `ShiftRepository`, `StaffScheduleSwapRequestRepository`, `StaffScheduleUrgentRequestRepository`; `StaffSchedule`, `WorkShift`, các request/status liên quan; `StaffMapper`, `WorkShiftMapper`; `dtos/staff/*` | Staff identity vẫn thuộc users; ca làm/đổi ca thuộc workforce. |
| `modules/dashboard` / `modules/reporting` | `DashboardController`, `InvoiceController`; `DashboardService`, `InvoiceService`; `DashboardRepository`, `InvoiceRepository`, `AuditLogRepository`; `AuditLog`; `AuditLogMapper`; `dtos/dashboardnreports/*`, `dtos/invoice/*` | Invoice có thể thuộc bookings/payments nếu dùng cho nghiệp vụ bán vé; xác minh query và owner trước khi chuyển. |
| `modules/notifications` | `NotificationController`; `NotificationService`; `UserNotificationRepository`; `UserNotification`; `dtos/notification/*` | Source và sơ đồ đều có notification; không nhét vào `common` chỉ vì dùng nhiều nơi. |
| `common` / `config` / `security` / `infrastructure` | `ApiResponse`, `ErrorResponse`, `Meta`, `PageResponse` → `common/responses`; `GlobalExceptionHandler` → `common/exceptions`; `AuthException` → auth/common exception theo phạm vi; `CorsConfig`, `SwaggerConfig`, `MvcConfig` → `config`/`security`; JWT classes → `security`; `ResendClient` → `infrastructure/mail` | `EmailService` vừa gửi OTP vừa dựng nội dung mail booking, nên tách formatting theo owner trước khi xem là mail adapter thuần. `DebugController` không thuộc production API. |

Enum hiện ở `models/Enum`: chuyển từng enum sang `enums` của module sở hữu. `ResponseStatus` và `Status` phải đọc usages trước khi chuyển sang `common` hoặc loại bỏ. `ultis/FileUltility`, `BcrypUtil`, `QrCodeUtil`, `StringValue` cần kiểm kê usage và sửa trách nhiệm/tên từng feature; không tạo `common/utils` như kho chứa mặc định.

## Phát hiện cần xử lý trước hoặc trong migration

| ID | Mức | Bằng chứng source | Tác động / hành động đúng phạm vi |
|---|---|---|---|
| A-01 | P0 | `config/DatabaseSeeder.java:14-43` dùng `@Profile("!test")`, tạo admin với mật khẩu cố định `123456` và role ID 1 | Có thể seed cả production nếu account chưa tồn tại. Tách task security để giới hạn profile/seed an toàn; không tiếp tục mang class này sang `config` mới như hiện trạng. |
| A-02 | P0 | `security/SecurityConfig.java:69-78` cho phép toàn bộ `/api/payment/**`; `PaymentController.java:35-55,59-91` có create/retry | Callback cần public, nhưng create/retry không được mặc định public. Cần endpoint security test và xác minh owner/branch. Audit nghiệp vụ đã ghi callback MoMo thiếu xác minh signature. |
| A-03 | P1 | `PaymentController.java:29,42-48,111-126` inject và gọi `BookingRepository` trực tiếp | Vi phạm Controller → Service; chuyển phần đọc booking sang public service/query contract, giữ response và route hiện hành. |
| A-04 | P1 | `PaymentService.java:77-87` phụ thuộc `Booking`, `Showtime`, `Movie`, `Room`, `Cinema`, `User`, `Combo`, `Voucher`, `SeatHold`, `Seat` repositories | Vi phạm ranh giới module; dependency graph sẽ rất dày/có nguy cơ vòng khi di chuyển. Cần cắt theo use case payment + booking public contract, không dời file đơn thuần. |
| A-05 | P1 | `BookingScheduler.java:18,32` thao tác `BookingRepository.cancelExpiredPendingBookings(5)`; `SeatScheduledTasks.java:17-34` gọi facade dọn hold | Hai worker mang policy thời gian trong code. Đối chiếu nghiệp vụ chưa duyệt 5/10 phút; đưa scheduler về module owner và giao transition cho service. |
| A-06 | P1 | `BookingService.java:15-18,336,352` dùng `HttpStatus`/`ResponseStatusException`; `PaymentService.java:232,432` nhận `HttpServletRequest` | HTTP concern rò vào service. Thay bằng exception/parameter thuần ở feature nhỏ, xác nhận status JSON không đổi. |
| A-07 | P2 | `repositories/Icrud.java` là CRUD tự viết, 10 repository triển khai; đồng thời manifest chỉ có JDBC | Không thay bằng `JpaRepository` máy móc khi chưa có JPA/schema. Kiểm tra từng method/consumer; giữ contract nếu thật sự có giá trị và chuyển vào `common/contracts`, hoặc gỡ theo feature sau regression. |
| A-08 | P2 | `CinemaService`, `MovieService`, `UserService` đều có `uploadRoot`, `toRelativePath`, `resolveUploadPath`, `getExtension` | Có logic file trùng lặp; trích adapter/utility dùng chung chỉ sau khi so sánh policy, không gom cả validation nghiệp vụ. |
| A-09 | P2 | `service/EmailService.java:24-80` dựng HTML/QR cho booking và gọi `ResendClient` | Mail transport thuộc infrastructure; template OTP/booking thuộc module owner hoặc template component. Chưa chuyển nguyên class vào infrastructure chỉ dựa tên. |
| A-10 | P2 | `controllers/DebugController.java:17-44`; `SecurityConfig.java:100-105` yêu cầu authenticated cho `/api/debug/**` | Endpoint lộ email, role, cinemaId, authorities cho mọi user authenticated. Cần giới hạn profile hoặc bỏ endpoint theo task security, có test production profile. |

Business audit hiện có còn ghi BR-03 booking tin `userId` từ client, BR-04 read-then-write ghế, BR-05 callback MoMo signature, BR-08 hủy showtime và BR-09 JWT khác session target. Đây là lỗi nghiệp vụ/bảo mật cần task riêng; không sao chép lại logic khi chuẩn hóa package. Design pattern đã quan sát: Spring IoC, Repository, `SeatBookingFacade`. Chưa có bằng chứng cần Strategy/State/Template Method hoặc base service/controller mới.

## Luồng mục tiêu và thứ tự refactor

```mermaid
flowchart LR
    HTTP --> Security
    Security --> Controller
    Controller --> Service
    Service --> Policy
    Service --> OwnRepository[Repository cùng module]
    Service --> PublicContract[Public service module khác]
    OwnRepository --> MySQL
    Service --> Mapper
    Mapper --> DTO
    DTO --> Controller
```

1. Giữ nguyên đợt chuyển thư mục đang untracked; xác định nhánh cơ sở/ownership khi sẵn sàng. Chưa thể tạo nhánh feature sạch ngay trên `main` mà không cuốn hàng trăm thay đổi khác.
2. P0: tách task seed admin và phạm vi payment endpoint, kèm security characterization tests. Không cần schema mới để khóa các lỗ hổng này.
3. Chọn feature nhỏ đầu tiên cho structural migration: **content/banner** hoặc **concessions/product** sau khi Git ổn định. Ghi nhận route, JSON, exception, SQL trước/sau; di chuyển controller/service/repository/model/DTO/mapper cùng một feature; đổi package/import và test cùng nhánh. Không đổi toàn bộ `CinemaBooking.Group2` trong một commit.
4. Với modules có phụ thuộc chéo, dựng public service method theo use case thực tế rồi mới cấm truy cập repository module khác. Không tạo generic contracts hoặc package `policies`/`events` rỗng.
5. Xác minh vị trí các file migration được báo cáo, rồi đợi schema mới được phê duyệt và Flyway/runtime tương thích trước khi sửa booking/payment/ticket persistence. Mọi thay đổi state machine, TTL, callback trễ hoặc session cần quy tắc nghiệp vụ/kiểm thử riêng.

## Kiểm chứng và checkpoint

- `rg`/Python/XML/PDF: đã kiểm kê source/test, package, manifest và nội dung trang Backend Architecture. Đây là **static audit**, không xác nhận runtime.
- Đã thêm test dependency ArchUnit 1.4.2 (bản JAR có trong Maven cache) và `src/test/java/com/cinezo/architecture/BackendArchitectureTest.java`. Các rule kiểm tra package root, tên layer module, Controller → Repository, Service → Repository module khác và vòng phụ thuộc module. Rule root và layer **dự kiến FAIL** trên source legacy cho đến khi migration; đây là baseline thực, không được tắt rule để có PASS giả.
- `pom.xml` parse XML: **PASS**. Đối chiếu API ArchUnit bằng source JAR cache: `DoNotIncludeTests`, `getDirectDependenciesFromSelf`, `slices().matching(...)` tồn tại. Đây không thay thế Java compilation.
- `./mvnw test -q`: **BLOCKED**, exit 1 trước khi chạy test: `The JAVA_HOME environment variable is not defined correctly`; `java` và `mvn` không có trong PATH. Không có test PASS từ phiên này.
- Build, integration, ArchUnit runtime và regression: **NOT RUN**. Database report riêng chỉ xác nhận DDL thủ công bằng MySQL client, không xác nhận app dùng schema mới.
- Chưa di chuyển/gộp/tách production class hoặc thay đổi API/migration trong checkpoint audit; các bảng trên là mapping đề xuất. Báo cáo này phục vụ feature branch đầu tiên khi ownership của đợt chuyển cây đã rõ.

**Exact next action:** xử lý P0 `DatabaseSeeder` và payment endpoint security trên nhánh nhỏ sau khi cô lập đợt chuyển thư mục; bổ sung security test dùng backend project. Nếu chỉ tiếp tục structural work, bắt đầu bằng banner/content và lưu báo cáo feature riêng.

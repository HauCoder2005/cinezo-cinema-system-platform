# Thiết kế lại dữ liệu — milestone lõi, chưa hoàn thành toàn hệ thống

**Tình trạng:** `V01`–`V04` là DDL schema mới cho 28 bảng thuộc các miền đã thấy trong source. Migration `V06__create_refresh_tokens_table.sql` là file cũ có sẵn, chưa sửa, nâng tổng lên 29 bảng. Đây là **schema đề xuất đã chạy bằng MySQL client**, chưa phải toàn bộ thiết kế được duyệt. Chưa bật Flyway trong `pom.xml`; không coi file SQL là đã deploy.

Nguồn: [kiểm toán nghiệp vụ](../business-audit/README.md) và [vòng đời chi nhánh](../business-audit/cinema/branch-lifecycle.md). `schema.sql` hiện hành chỉ là legacy reference, **không** được áp vào cùng database với `V01`–`V03`.

## Conceptual model — PROPOSED

```mermaid
erDiagram
    CINEMA ||--o{ ROOM : contains
    ROOM ||--o{ SEAT : contains
    ROOM ||--o{ SHOWTIME : hosts
    MOVIE ||--o{ SHOWTIME : screens
    SHOWTIME ||--o{ SHOWTIME_SEAT : inventories
    SEAT ||--o{ SHOWTIME_SEAT : identifies
    SHOWTIME ||--o{ BOOKING : receives
    APP_USER ||--o{ BOOKING : creates
    BOOKING ||--o{ BOOKING_SEAT : contains
    SHOWTIME_SEAT ||--o{ BOOKING_SEAT : records
    BOOKING ||--o{ PAYMENT_ATTEMPT : tries
    BOOKING_SEAT ||--o| TICKET : issues
```

## Logical và physical choices

| Bất biến | Cơ chế DB | Cơ chế service còn cần |
|---|---|---|
| Một ghế trong một suất có một inventory row | `UNIQUE(showtime_id,seat_id)` | Khởi tạo đủ inventory, khóa row; kiểm tra cùng room với showtime |
| Không bán trùng | inventory status + version | CAS/`SELECT FOR UPDATE`, chuyển HELD→SOLD cùng transaction booking/payment; xử lý hết hạn |
| Không trùng provider reference hoặc hai attempt cùng thành công | `UNIQUE(method,provider_payment_id)` và generated unique `successful_booking_id` | xác minh signature/amount/order, callback idempotent, không cho đảo ngược SUCCEEDED, lock booking/attempt |
| Giá đã chốt không trôi | `DECIMAL(13,2)` snapshot ở booking/booking_seat/payment_attempt | tính lại server side, kiểm tra voucher atomically |
| Bảo toàn lịch sử | FK mặc định RESTRICT, không `ON DELETE CASCADE` | quy trình ngừng hoạt động, không xóa record có vé |
| Trạng thái hợp lệ đơn bảng | CHECK domain/giá/thời gian | transition, actor, thời điểm, quan hệ cha |
| Showtime không overlap | index `(room_id,start_at,end_at)` hỗ trợ query | khóa row `room` trước check/insert trong transaction; index **không** ngăn overlap |

Các ID dùng `BIGINT`; thời gian dùng `DATETIME(6)` theo UTC ở application/DB connection (cần xác minh runtime). Giá dùng `DECIMAL`, không `FLOAT`. `operational_status` của chi nhánh là đề xuất; MAINTENANCE tách thành lịch/sự kiện nếu nghiệp vụ yêu cầu. `ticket.used_at` chỉ là cấu trúc cho check-in, chưa có service thực thi.

## Lifecycle inventory và booking — PROPOSED

```mermaid
stateDiagram-v2
    [*] --> AVAILABLE
    AVAILABLE --> HELD
    HELD --> AVAILABLE: hết hạn hoặc thả
    HELD --> SOLD: booking thanh toán hợp lệ
    AVAILABLE --> BLOCKED: ghế hỏng
    BLOCKED --> AVAILABLE: sửa xong
```

```mermaid
stateDiagram-v2
    [*] --> PENDING
    PENDING --> CONFIRMED: payment hợp lệ
    PENDING --> EXPIRED: quá hạn
    PENDING --> CANCELLED: hủy hợp lệ
```

`EXPIRED/CANCELLED -> CONFIRMED` và hoàn tiền/check-in cần quy tắc phục hồi riêng, chưa chốt. Không xóa vật lý booking, payment, vé. Booking cũ chỉ có `payment_status`; thiết kế mới tách booking lifecycle với payment attempt lifecycle để hỗ trợ nhiều lần thử thanh toán. `payment_attempt` có thể nhiều bản ghi trên một booking; chỉ một lần thành công là bất biến **service/transaction** chưa được DB schema một mình chứng minh.

## Migration và seed

- `V01`: role, cinema, app_user, room, seat, movie.
- `V02`: showtime, showtime_seat.
- `V03`: voucher, booking, booking_seat, payment_attempt, ticket.
- `V04`: concession, giá, review, OTP, nhân sự, marketing, notification, audit.
- `V06`: refresh_tokens cũ, không sửa migration đã tồn tại; cần đánh giá lại cùng auth target.

Không có seed account/reference data. [SQL tổng hợp](../../../../cinezo-cinema-platform-backend/docs/generated-core-schema.sql) được sinh trực tiếp từ migration đã chạy trên MySQL; tên file còn chữ `core` vì đây là checkpoint chưa duyệt. Existing JdbcTemplate queries vẫn dùng tên cũ như `user`, `booking.payment_status`, `seat_hold`; cần adapter theo từng feature, không tự bật schema mới cho app legacy.

## Kiểm chứng và rủi ro

Kết quả thực chạy ở [verification](verification.md). Các chặn tương thích: quy tắc vòng đời chưa duyệt, Flyway chưa được khai báo, Spring Boot 4/Java 21/JWT khác kiến trúc mục tiêu, source vẫn trỏ legacy schema. [Backlog](../business-audit/repair-backlog.md) chia bước sửa riêng.

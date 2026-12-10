# Booking Principal Ownership

## 1. Thông tin chức năng

| Thuộc tính | Nội dung |
|---|---|
| Project | Backend |
| Business Domain | Booking / Identity |
| Feature | Chủ booking lấy từ principal, kiểm tra quyền sở hữu khi đọc booking |
| Implemented By | Claude Code |
| Git Branch | `fix/backend/booking-principal-ownership` |
| Base Commit | `cabce09` (backend chưa được Git theo dõi, toàn bộ thư mục đang ở trạng thái untracked) |
| Status | VERIFIED (unit test), chưa commit |
| Last Updated | 2026-12-08 |
| Dependencies | Spring Security principal `AuthUserPrincipal`, `UserService.findByEmail`, `SeatHoldRepository` |

Mục backlog: `business-audit/repair-backlog.md`, hàng Identity `fix/backend/booking-principal-ownership`. Quy tắc: BR-03 (`business-audit/README.md`), BR-04 (`business-audit/business-rule-catalogue.md`).

## 2. Tổng quan nghiệp vụ

- Một booking của khách thuộc về đúng người đã đăng nhập tạo ra nó.
- Khách chỉ được tạo booking cho các ghế mà chính họ đang giữ (hold còn hạn).
- Khách chỉ được xem chi tiết booking của chính mình. Nhân viên tra cứu booking qua `/api/admin/bookings/{code}`, không qua endpoint của khách.

Acceptance Criteria:

1. `POST /api/bookings/create` bỏ qua `userId` trong body và gán chủ booking theo người đang đăng nhập.
2. Nếu có ghế trong request không do chính người gọi giữ (hoặc hold đã hết hạn) thì trả `409 CONFLICT` và không tạo booking.
3. `GET /api/bookings/detail/{code}` và `GET /api/bookings/hold-detail/{code}` trả `404` khi booking không tồn tại hoặc thuộc người khác (cùng một phản hồi để không dò được mã booking).
4. Request không có principal hợp lệ trả `401`.

## 3. Hiện trạng trước khi triển khai — AS-IS

| Vấn đề | Vị trí | Ảnh hưởng |
|---|---|---|
| `booking.setUserId(request.getUserId())` | `service/booking/BookingService.java` `createBooking` | Ai cũng tạo được booking đứng tên tài khoản khác |
| Không kiểm tra ghế có được người gọi giữ không, chỉ kiểm tra "đã bán" | `BookingService.calculateBooking` (vòng kiểm tra `bookedSeatIds`) | Đặt được ghế người khác đang giữ, phá luồng giữ ghế |
| `/detail/{code}` gọi `getBookingByCodeAdmin` | `controllers/client/BookingController.java` | Mọi user đã đăng nhập xem được booking bất kỳ nếu biết mã (IDOR) |
| `/hold-detail/{code}` không lọc theo user | `BookingService.getBookingHoldDetail` | Lộ thông tin suất chiếu, ghế, tổng tiền của người khác |

### AS-IS flow

```mermaid
flowchart TD
    A[POST /api/bookings/create] --> B[Đọc userId từ JSON body]
    B --> C[Kiểm tra ghế chưa bán]
    C --> D[Tạo booking với userId từ body]
    E[GET /api/bookings/detail/code] --> F[getBookingByCodeAdmin]
    F --> G[Trả booking bất kể chủ sở hữu]
```

## 4. Phân tích nguyên nhân — Root Cause

- Symptom: frontend gửi `userId: user.id` trong payload tạo booking (`Payment.tsx`), backend dùng thẳng giá trị này.
- Root Cause: `BookingController` không đọc `SecurityContext`; service nhận định danh từ dữ liệu client. Endpoint đọc chi tiết tái sử dụng hàm admin không có điều kiện `user_id`.
- Business Impact: giả mạo chủ booking, đặt ghế đang được người khác giữ, lộ dữ liệu đặt vé.
- Technical Impact: vi phạm nguyên tắc AGENTS.md 10.2 (không tin quyền hạn từ Frontend).

## 5. Phân tích giải pháp

| Phương án | Ưu điểm | Hạn chế | Quyết định |
|---|---|---|---|
| So sánh `userId` body với principal, lệch thì 403 | Giữ nguyên contract | Vẫn phụ thuộc trường do client gửi, thêm một nhánh lỗi không cần thiết | Không chọn |
| Bỏ qua `userId` body, lấy user từ principal | Đơn giản, không phá frontend hiện tại (trường vẫn được nhận nhưng không dùng) | Trường `userId` trong DTO trở thành thừa | Chọn |
| Lọc detail theo user ở SQL (`getMyBookingByCode`) | Tái sử dụng query đã có, cùng cột với query admin (đã đối chiếu, chỉ thiếu `userId`) | Không | Chọn |

Kiểm tra giữ ghế dùng `SeatHoldRepository.findActiveSeatIdsByShowtimeAndUser` (đã có sẵn). Bảng `seat_hold` có unique `(showtime_id, seat_id)` nên tại một thời điểm một ghế chỉ do một user giữ.

## 6. Kiến trúc sau khi triển khai — TO-BE

- `BookingController.requireCurrentUserId()`: lấy `AuthUserPrincipal` từ `SecurityContextHolder`, tra `User` theo email, thiếu thì `401`.
- `BookingService.createBooking(request, userId)`: gọi `requireSeatsHeldBy` trước khi tính giá; gán `userId` từ tham số.
- `BookingService.getBookingHoldDetail(code, userId)`: `404` nếu không tồn tại, không có chủ (walk-in) hoặc khác chủ.
- `/detail/{code}` dùng `getMyBookingByCode(userId, code)`.
- Controller bắt `ResponseStatusException` trước `RuntimeException` để giữ đúng mã 401/404/409 (trước đây mọi `RuntimeException` thành 400).

API contract: không đổi đường dẫn, không đổi body. Thay đổi hành vi: `userId` trong body bị bỏ qua; xuất hiện mã `401`, `404`, `409` mới.

### TO-BE flow

```mermaid
flowchart TD
    A[POST /api/bookings/create] --> B[Lấy user từ principal]
    B --> C{Có user?}
    C -->|Không| D[401]
    C -->|Có| E[Kiểm tra suất chiếu]
    E --> F{Mọi ghế do user giữ, còn hạn?}
    F -->|Không| G[409 Conflict]
    F -->|Có| H[Tính giá, kiểm tra ghế chưa bán]
    H --> I[Tạo booking với userId từ principal]
```

## 7. Implementation details

| File | Class/Function | Thay đổi | Mục đích |
|---|---|---|---|
| `cinezo-cinema-platform-backend/src/main/java/com/cinezo/controllers/client/BookingController.java` | `BookingController`, `createBooking`, `getBookingByCode`, `getBookingHoldDetail`, `requireCurrentUserId` | Inject `UserService`; lấy user từ principal; `/detail` dùng `getMyBookingByCode`; giữ mã lỗi của `ResponseStatusException` | Chủ booking và quyền đọc theo principal |
| `cinezo-cinema-platform-backend/src/main/java/com/cinezo/service/booking/BookingService.java` | `createBooking(request, userId)`, `requireSeatsHeldBy`, `getBookingHoldDetail(code, userId)` | Thêm tham số user, kiểm tra hold, kiểm tra chủ booking | Chặn giả mạo, chặn đặt ghế người khác giữ, chặn IDOR |
| `cinezo-cinema-platform-backend/src/test/java/com/cinezo/service/booking/BookingVoucherComboTest.java` | test tạo booking | Cập nhật theo chữ ký mới, stub hold của user | Giữ nguyên assertion về giá/voucher |

## 8. Runtime flow

```mermaid
sequenceDiagram
    participant FE as Frontend
    participant C as BookingController
    participant U as UserService
    participant S as BookingService
    participant H as SeatHoldRepository
    participant DB as PostgreSQL

    FE->>C: POST /api/bookings/create (cookie phiên)
    C->>U: findByEmail(principal.email)
    U-->>C: User(id)
    C->>S: createBooking(request, id)
    S->>H: findActiveSeatIdsByShowtimeAndUser(showtime, id)
    H-->>S: Ghế user đang giữ
    alt Thiếu ghế
        S-->>C: ResponseStatusException 409
        C-->>FE: 409, chọn lại ghế
    else Đủ ghế
        S->>DB: Kiểm tra ghế chưa bán, tạo booking (userId = id)
        S-->>C: BookingCreateResponse
        C-->>FE: 201
    end
```

## 9. Cách xử lý và sửa lỗi

1. Tái hiện: đọc source (dòng gán `request.getUserId()` và lời gọi `getBookingByCodeAdmin`). Chưa tái hiện bằng request HTTP vì backend đang chạy trong Docker là bản build cũ.
2. Code cũ: tin `userId` từ body; detail không lọc user.
3. Code mới: định danh chỉ đến từ principal; đọc chi tiết lọc theo user; tạo booking bắt buộc hold của chính user.
4. Chống tái diễn: `BookingOwnershipTest` và `BookingControllerOwnershipTest`.
5. Rủi ro regression: frontend đang gọi `/bookings/detail/{code}` ở trang kết quả thanh toán; chủ booking vẫn xem được. Booking walk-in (`userId = null`) không còn xem được qua endpoint khách; nhân viên dùng endpoint admin.

## 10. Testing and Verification

### Test cases

| Test Case | Input/Scenario | Expected | Actual | Status |
|---|---|---|---|---|
| Bỏ qua userId body | body `userId=999`, caller 5, ghế do 5 giữ | Booking lưu `userId=5` | `userId=5` | PASS |
| Ghế người khác giữ | caller không giữ ghế nào | 409, không tạo booking | 409, `createBooking` repo không được gọi | PASS |
| Giữ một phần ghế | giữ ghế 1, yêu cầu 1 và 2 | 409 | 409 | PASS |
| Danh sách ghế rỗng | `seatIds=[]` | 400 | 400 | PASS |
| Hold-detail của người khác | booking của user 999 | 404 | 404 | PASS |
| Hold-detail booking walk-in | `userId=null` | 404 | 404 | PASS |
| Hold-detail không tồn tại | mã không có | 404 | 404 | PASS |
| Hold-detail của chính mình | booking của caller | Trả dữ liệu | Trả dữ liệu | PASS |
| Controller dùng principal | có principal user 5 | Gọi service với 5 | Đúng | PASS |
| Không đăng nhập | không có principal | 401, không gọi service | 401 | PASS |
| Giữ mã 409 qua controller | service ném 409 | 409 | 409 | PASS |
| `/detail` lọc theo user | caller 5 | gọi `getMyBookingByCode(5, code)`, không gọi hàm admin | Đúng | PASS |

### Test files

| Test File | Test Method | Purpose |
|---|---|---|
| `src/test/java/com/cinezo/service/booking/BookingOwnershipTest.java` | 8 test | Quy tắc chủ booking và giữ ghế ở service |
| `src/test/java/com/cinezo/controllers/client/BookingControllerOwnershipTest.java` | 6 test | Lấy user từ principal, mã lỗi HTTP |
| `src/test/java/com/cinezo/service/booking/BookingVoucherComboTest.java` | 2 test | Regression giá/voucher/combo |

### Execution results

JDK: OpenJDK 25 từ extension Java của VS Code (máy không có `java` trong PATH).

| Command | Exit Code | Result | Status |
|---|---|---|---|
| `./mvnw -o test -Dtest=BookingOwnershipTest,BookingVoucherComboTest,BookingQueryTest` | 0 | 8 + 2 + 1 test, 0 lỗi | PASS |
| `./mvnw -o test -Dtest=BookingControllerOwnershipTest` | 0 | 6 test, 0 lỗi | PASS |
| `./mvnw -o test` (toàn bộ) | 1 | 157 test, 3 fail, 3 skip. Cả 3 fail thuộc `BackendArchitectureTest` và có sẵn từ trước: 2 test yêu cầu package `com.cinezo.modules` chưa tồn tại, 1 test bắt `VoucherController` phụ thuộc `VoucherRepository`. Không test booking/security nào fail. | FAIL (lỗi có sẵn, ngoài phạm vi) |

Chưa chạy: kiểm thử HTTP trên container đang chạy (cần build lại image), kiểm thử đồng thời với PostgreSQL thật.

## 11. Performance evaluation

Thêm một query `SELECT seat_id FROM seat_hold WHERE showtime_id = ? AND user_id = ?` mỗi lần tạo booking. Chưa đo, không có kết luận định lượng.

## 12. Security and reliability

- Authorization: định danh chỉ đến từ `SecurityContext`; `/api/bookings/**` vốn đã `authenticated()` trong `SecurityConfig`, bổ sung kiểm tra ở controller để có 401 rõ ràng.
- Dò mã booking: "không tồn tại" và "không phải của bạn" cùng trả 404.
- Concurrency: kiểm tra hold rồi mới tạo booking không nằm trong khoá. Nếu hold hết hạn đúng giữa hai bước, người khác có thể giữ lại ghế. Lớp chặn cuối vẫn là kiểm tra `findBookedSeatIdsByShowtime` (PENDING/PAID), cũng là đọc-rồi-ghi.

## 13. Risks and limitations

| Risk | Impact | Mitigation | Status |
|---|---|---|---|
| Đọc-rồi-ghi khi chốt ghế, `booking_seat` chưa unique theo suất/ghế | Có thể bán trùng ghế khi hai request đồng thời | Thuộc task `fix/backend/booking-seat-atomicity` (backlog P0) | OPEN |
| Trường `userId` trong `BookingCreateRequest` và payload frontend thừa | Gây hiểu nhầm | Frontend (Antigravity) bỏ gửi `userId`; sau đó xoá trường khỏi DTO | OPEN |
| Trang kết quả thanh toán frontend quyết định thành công từ query URL | Hiển thị sai trạng thái | Frontend gọi `/bookings/detail/{code}` và dùng `status` từ backend | OPEN, phạm vi Frontend |
| Container backend đang chạy là bản cũ | Thay đổi chưa có hiệu lực runtime | Build lại image khi được duyệt | OPEN |

## 14. Completion checklist

- [x] Acceptance Criteria satisfied.
- [x] Implementation completed.
- [x] Unit Tests implemented when applicable.
- [x] Required tests executed.
- [x] Regression checks completed (toàn bộ suite; 3 lỗi kiến trúc có sẵn, ngoài phạm vi).
- [ ] Build verified (chưa build image Docker).
- [x] Security reviewed.
- [x] Source changes reviewed.
- [x] Mermaid diagrams verified.
- [x] Technical report updated.
- [x] Checkpoint updated.

## 15. Handoff checkpoint

| Field | Value |
|---|---|
| Current Status | VERIFIED (unit), chưa commit |
| Current Branch | `fix/backend/booking-principal-ownership` |
| Last Completed Task | Sửa 3 lỗ hổng: userId từ body, đặt ghế không giữ, IDOR detail/hold-detail |
| Current Task | Không |
| Modified Files | `BookingController.java`, `BookingService.java`, `BookingVoucherComboTest.java`; mới: `BookingOwnershipTest.java`, `BookingControllerOwnershipTest.java` |
| Last Verified Test | Xem mục 10 |
| Remaining Work | Kiểm thử HTTP sau khi build lại container; frontend bỏ `userId` khỏi payload |
| Blockers | Thư mục backend chưa được Git theo dõi nên commit sẽ kéo theo toàn bộ backend; cần người dùng quyết định |
| Exact Next Action | `fix/backend/booking-seat-atomicity` |

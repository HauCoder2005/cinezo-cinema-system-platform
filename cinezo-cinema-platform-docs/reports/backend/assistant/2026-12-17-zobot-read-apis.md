# API đọc cho Zobot — occupancy, tra đơn và STAFF

Ngày 17/12/2026. Agent Codex, Senior Backend Engineer. Branch `dev/codeser`; giữ nguyên working tree ngoài nhiệm vụ. Không commit/push, chuyển branch, sửa `.env`, migration hoặc database thật. Phạm vi chỉ Backend và báo cáo này.

## Căn cứ và quyết định

Đã đọc DashboardController/Service/Repository, resolveScope và commit 5b76321; BookingAdminController, BookingService.getBookingByCodeAdmin và BookingRepository; AuthUserPrincipal, SecurityConfig, AssistantService; schema và model/repository showtime, room, seat, booking_seat. Backend thực tế dùng JdbcTemplate và PostgreSQL, không dùng JPA cho các truy vấn này.

Báo cáo doanh thu đếm mỗi hàng booking_seat thuộc đơn payment_status=PAID và paid_at khác null, loại suất CANCELLED. Occupancy giữ đúng định nghĩa ghế đã bán này; không dùng seat_hold, trạng thái in vé hay pending booking.

Khoảng ngày occupancy được áp theo **ngày bắt đầu suất chiếu**, từ đầu startDate tới trước đầu ngày sau endDate. Đơn trả tiền trước kỳ nhưng thuộc suất trong kỳ vẫn được tính. Đây là báo cáo sức chứa suất chiếu, khác trục thời gian thanh toán paid_at của báo cáo doanh thu.

Sức chứa là số hàng seat thực tế theo phòng, nhân theo số suất trong kỳ; ghế COUPLE là một hàng ghế/một booking_seat như báo cáo vé hiện tại. Không sử dụng room.total_seats nếu lệch danh sách ghế. Truy vấn gom sức chứa theo phòng và vé bán theo suất trước khi join, nên nhiều vé/đơn không làm nhân sức chứa. Một truy vấn tổng hợp cho mọi phim, tối đa thêm một query tên rạp; không N+1. Summary tính trên tất cả phim, topMovies chỉ giới hạn sau khi sắp tỷ lệ giảm dần (hòa thì movieId tăng).

Giới hạn: sức chứa lấy danh sách ghế hiện hành, chưa có snapshot sơ đồ ghế lịch sử trong schema. Không tuyên bố đã benchmark hiệu năng hoặc kiểm thử PostgreSQL runtime thật.

Endpoint chi tiết admin hiện có GET /api/admin/bookings/{code} chưa có kiểm tra rạp trong service. Theo lựa chọn được người dùng cho phép, bổ sung endpoint trợ lý riêng; không đổi contract/hành vi endpoint cũ. Zobot phải dùng đường dẫn mới bên dưới. Endpoint trợ lý lọc rạp ngay trong SQL, kiểm tra role/scope tại service và trả cùng một lỗi 404 cho mã không tồn tại hoặc khác rạp; chỉ tải ghế/combo sau khi qua scope. Tối đa ba query cố định cho một đơn. DTO whitelist không có email, sđt, ticketCode, QR, paymentMethod, giao dịch hoặc token.

Schema booking hiện không có trạng thái vòng đời riêng ngoài payment_status. Vì vậy status trong DTO mới giữ cách biểu diễn của endpoint cũ (PAID/PENDING/FAILED/CANCELLED), paymentStatus cũng lấy payment_status; không suy diễn trạng thái mới. Combo bao gồm cả combo và sản phẩm lẻ trong booking_concession; price là giá lưu trong hàng concession, totalPrice lấy trực tiếp booking.total_price.

## Endpoint và ví dụ JSON

### GET /api/admin/dashboard/reports/occupancy

Ví dụ: `/api/admin/dashboard/reports/occupancy?startDate=2026-12-01&endDate=2026-12-15&cinemaId=1`.

Hai ngày bắt buộc, khoảng tối đa 92 ngày bao gồm hai đầu; ngày đảo ngược, thiếu ngày hoặc vượt giới hạn trả 400. ADMIN bỏ cinemaId để xem toàn chuỗi; MANAGER bỏ cinemaId vẫn ép rạp tin cậy qua resolveScope hiện có. Không có suất trả các tổng và tỷ lệ 0, topMovies rỗng. Tỷ lệ = soldSeats / totalCapacity * 100, làm tròn 2 chữ số HALF_UP; mẫu số 0 trả 0.

Dữ liệu ví dụ minh họa contract, không phải số liệu database thật:

```json
{
  "message": "Success",
  "data": {
    "startDate": "2026-12-01",
    "endDate": "2026-12-15",
    "cinemaId": 1,
    "cinemaName": "Cinezo Nguyễn Huệ",
    "totalShowtimes": 2,
    "totalCapacity": 100,
    "soldSeats": 25,
    "occupancyPercent": 25.00,
    "topMovies": [
      {"movieId": 10, "title": "Phim A", "totalShowtimes": 2,
       "soldSeats": 25, "totalCapacity": 100, "occupancyPercent": 25.00}
    ]
  }
}
```

Toàn chuỗi: cinemaId null, cinemaName “Toàn chuỗi”. topMovies tối đa 10 phim.

### GET /api/admin/bookings/assistant/{bookingCode}

Ví dụ: `/api/admin/bookings/assistant/BK123`.

```json
{
  "message": "Success",
  "data": {
    "bookingCode": "BK123",
    "status": "PAID",
    "paymentStatus": "PAID",
    "movieTitle": "Phim A",
    "cinemaId": 1,
    "cinemaName": "Cinezo Nguyễn Huệ",
    "roomName": "Phòng 1",
    "startTime": "2026-12-17T18:00:00",
    "seats": ["A1", "A2"],
    "combos": [{"name": "Combo A", "quantity": 1, "price": 50000}],
    "totalPrice": 150000,
    "createdAt": "2026-12-16T18:00:00",
    "maskedCustomerName": "Ng*** V** A"
  }
}
```

Tên thiếu trả null; tên một từ chỉ giữ chữ đầu và che phần còn lại. Mọi lỗi không tìm thấy dùng thông điệp “Booking not found”. Nhân viên/quản lý chưa gán rạp cũng trả 404, không mở phạm vi toàn chuỗi.

## Bảng quyền

| Role | Occupancy | Tra đơn qua endpoint trợ lý | AssistantService gửi AI |
|---|---|---|---|
| ADMIN | Toàn chuỗi hoặc rạp được chọn | Mọi rạp, mã không tồn tại 404 | business, role ADMIN, branch_id null |
| MANAGER | Rạp phiên; xin rạp khác 403; thiếu rạp 403 | Rạp phiên; khác rạp/thiếu rạp/mã không có 404 | business, role MANAGER, branch_id từ phiên; thiếu rạp 403 |
| STAFF | 403 | Rạp phiên; khác rạp/thiếu rạp/mã không có 404 | business, role STAFF, branch_id từ phiên hoặc null |
| CLIENT | 403 | 403 | customer, role CLIENT, branch_id null |
| Chưa đăng nhập | 401 | 401 | 401 ở Spring Security |

Role khác được AssistantService trả 403 với “Tài khoản này chưa được dùng trợ lý.”. Body role/agent/branch_id/branchId/display_name giả mạo không thay đổi context. Tên hiển thị từ principal và cơ chế cookie/Bearer, CSRF, semaphore/timeout giữ nguyên.

**Giới hạn tích hợp hiện tại:** AI service vẫn chưa whitelist STAFF và chưa nối tool occupancy/tra đơn mới. Lượt này chỉ chuẩn bị Backend theo phạm vi giao việc. Do đó không tuyên bố Zobot STAFF đã hoạt động end-to-end; AI có thể trả 501 (Spring hiện ánh xạ thành 503) cho STAFF đến khi cập nhật AI ở nhiệm vụ tiếp theo.

## File thay đổi

Đường dẫn tương đối với cinezo-cinema-platform-backend:

| File | Thay đổi |
|---|---|
| src/main/java/com/cinezo/controllers/admin/DashboardController.java | GET occupancy |
| src/main/java/com/cinezo/service/reporting/DashboardService.java | Dùng lại resolveScope, kiểm 92 ngày, tổng hợp/top 10 |
| src/main/java/com/cinezo/repositories/reporting/DashboardRepository.java | SQL aggregate và tên rạp |
| src/main/java/com/cinezo/dtos/reporting/dashboardnreports/OccupancyReportResponseDTO.java | DTO mới |
| src/main/java/com/cinezo/controllers/admin/BookingAdminController.java | GET assistant/{bookingCode} |
| src/main/java/com/cinezo/service/booking/BookingAssistantService.java | Service mới, scope và che tên |
| src/main/java/com/cinezo/repositories/booking/BookingAssistantRepository.java | Repository mới, query có scope và DTO tối thiểu |
| src/main/java/com/cinezo/dtos/booking/BookingAssistantResponse.java | DTO mới |
| src/main/java/com/cinezo/security/SecurityConfig.java | Cho STAFF dùng đúng GET assistant booking mới |
| src/main/java/com/cinezo/service/assistant/AssistantService.java | Ánh xạ STAFF, branch nullable, thông điệp 403 |
| src/test/java/com/cinezo/controllers/admin/DashboardControllerTest.java | Quyền, date, no showtimes và JSON occupancy |
| src/test/java/com/cinezo/service/reporting/DashboardServiceTest.java | Top 10, tổng đủ 12 phim, tỷ lệ weighted |
| src/test/java/com/cinezo/repositories/reporting/DashboardAssistantReadSqlTest.java | Mới; chạy SQL trên H2 PostgreSQL mode, anti-multiplication và filter ngày/rạp/paid, đơn có scope |
| src/test/java/com/cinezo/controllers/admin/BookingAdminAssistantControllerTest.java | Mới; ADMIN, MANAGER, STAFF, CLIENT, 404 và DTO không lộ PII |
| src/test/java/com/cinezo/controllers/client/AssistantControllerTest.java | STAFF có/không rạp đi tiếp, payload giả bị bỏ qua |
| src/test/java/com/cinezo/service/assistant/AssistantServiceTest.java | Thông điệp forbidden role khác |

Báo cáo này là checkpoint riêng của feature API đọc; AuthUserPrincipal/JwtAuthFilter đã có thay đổi từ lượt trước, không chỉnh trong lượt này.

## Kiểm chứng và bàn giao

Đã chạy 72 test thuộc Dashboard*, Assistant*, BookingAdmin*: 0 failure, 0 error, 0 skipped. Trong đó có 3 test SQL thật trên H2 tạm (không phải PostgreSQL server thật), 9 test HTTP BookingAdminAssistant, 13 DashboardController, 19 DashboardService, 23 AssistantController, 3 AssistantService và 2 AssistantConfiguration. Test chứng minh paid_at ở trước kỳ vẫn tính nếu suất trong kỳ, ngày biên cuối kỳ được tính, sau kỳ/hủy/đơn pending/paid thiếu paid_at bị loại; sức chứa không dùng total_seats giả sai trong fixture.

Lượt đầu có 1 lỗi fixture test do unbox Integer null ở ca ADMIN toàn chuỗi; đã sửa fixture và chạy lại thành công, không làm yếu assertion.

Lệnh đã chạy từ module Backend (nạp sẵn Java agent cho Mockito trong sandbox):

```sh
JAVA_HOME=/home/codeser_dev/.jdks/sapmachine-25.0.5.1 ./mvnw -o -q test -Dtest='Dashboard*,Assistant*,BookingAdmin*' -DargLine=-javaagent:/home/codeser_dev/.m2/repository/net/bytebuddy/byte-buddy-agent/1.17.8/byte-buddy-agent-1.17.8.jar
JAVA_HOME=/home/codeser_dev/.jdks/sapmachine-25.0.5.1 ./mvnw -o -q -DskipTests package
```

Lệnh chạy lại trên máy người dùng:

```sh
export JAVA_HOME=$HOME/.jdks/sapmachine-25.0.5.1 && ./mvnw -q test -Dtest='Dashboard*,Assistant*,BookingAdmin*' && ./mvnw -q -DskipTests package
```

Log kiểm thử: `/tmp/cinezo-2026-12-17-read-api-tests.log`; log build: `/tmp/cinezo-2026-12-17-read-api-build.log`. Chưa chạy API với PostgreSQL thật hoặc LLM thật. Bước tiếp: review/tích hợp theo workflow, kiểm thử PostgreSQL runtime và nối tool/role STAFF trong AI ở nhiệm vụ được giao riêng.

Checkpoint cuối: 72/72 test PASS sau khi xác minh ca sức chứa khác nhau (78 ghế bán / 2100 sức chứa = 3,71%, không lấy trung bình tỷ lệ từng phim); build package PASS; git diff --check PASS. Trạng thái READY_FOR_REVIEW. Không commit/push; không có thay đổi `.env` hoặc migration.

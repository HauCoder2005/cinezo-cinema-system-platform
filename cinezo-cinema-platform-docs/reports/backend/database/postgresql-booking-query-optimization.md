# Tối ưu query PostgreSQL cho booking, hóa đơn và doanh thu

| Thuộc tính | Giá trị |
|---|---|
| Project / Domain | Backend / Booking, Reporting, Payment |
| Agent | Codex |
| Branch / Base commit | `main` / `cabce09` |
| Trạng thái | Đã kiểm thử tích hợp PostgreSQL; chưa đo tải đại diện |
| Cập nhật | 2026-12-05 |

## Mục tiêu và căn cứ

Giữ ghế hết hạn phải có thể cấp lại trước khi tác vụ dọn dẹp chạy. Lịch sử booking và hóa đơn phải lọc trọn ngày, trả tổng số chính xác. Báo cáo doanh thu chỉ cần tổng tiền, không cần tải toàn bộ payment. Schema PostgreSQL V1 có unique constraint `(showtime_id, seat_id)` trên `seat_hold`; `showtime.start_time` và `booking.created_at` là `timestamp`. Các quy tắc liên quan nằm trong `business-audit/business-domain-map.md` và `business-audit/business-rule-catalogue.md`. Sơ đồ kiến trúc Draw.io vẫn ghi MySQL; profile và migration PostgreSQL hiện có là căn cứ cho thay đổi theo yêu cầu người dùng.

## Hiện trạng và thay đổi

- `SeatHoldRepository.holdSeat` trước đây dùng `INSERT ... WHERE NOT EXISTS` chỉ xét hold còn hạn. Bản ghi hết hạn vẫn chiếm unique key nên `INSERT` thất bại và `catch` trả `false` như một xung đột nghiệp vụ. Query mới dùng `INSERT ... ON CONFLICT (showtime_id, seat_id) DO UPDATE ... WHERE seat_hold.hold_expires_at <= NOW()`. Một câu lệnh xử lý cả ghế trống và bản ghi hết hạn; hold đang còn hạn trả 0 dòng ảnh hưởng. Lỗi dữ liệu hoặc SQL được truyền lên thay vì bị biến thành kết quả `false`.
- `BookingRepository.searchBookings` trước đây ép kiểu `st.start_time` sang `DATE` trong điều kiện lọc. Query mới dùng `start_time >= ngày bắt đầu` và `start_time < ngày kết thúc + 1 ngày`, giữ nguyên ý nghĩa gồm trọn ngày cuối và để cột `start_time` nguyên dạng cho planner. Query đếm đổi `COUNT(DISTINCT b.id)` thành `COUNT(*)` vì các join trong query đếm đều là quan hệ nhiều đến một; mỗi booking chỉ đóng góp một dòng.
- `InvoiceRepository` áp dụng cùng khoảng thời gian nửa mở trên `b.created_at`; query đếm hóa đơn cũng bỏ `DISTINCT` vì các join trong câu đếm không nhân dòng.
- `PaymentRepository.getRevenueByMonth/getRevenueByDay` chuyển phép cộng từ Java sang `COALESCE(SUM(amount), 0)` ở database. Điều kiện tháng vẫn giữ nghĩa cũ là cùng tháng qua mọi năm; muốn lọc một năm cần thay đổi API riêng. Query theo ngày đã dùng khoảng thời gian nửa mở và giữ nguyên.
- Không thêm index: migration V1 đã có unique key giữ ghế cùng index `(room_id, start_time)` và `(movie_id, start_time)` cho showtime. Chưa có `EXPLAIN (ANALYZE, BUFFERS)` với dữ liệu đại diện để chứng minh index bổ sung có lợi.

```mermaid
flowchart TD
    A[Nhận yêu cầu giữ ghế] --> B[INSERT vào seat_hold]
    B -->|Chưa có khóa ghế| C[Tạo hold]
    B -->|Trùng khóa ghế| D{Hold cũ đã hết hạn?}
    D -->|Có| E[Cập nhật chủ và hạn giữ]
    D -->|Không| F[Trả về ghế không khả dụng]
```

## Kiểm chứng

Chạy `./mvnw -q -Dtest=PostgresRepositoryIntegrationTest test` với PostgreSQL test database `cinezo_test`: **3 test, 0 failure, 0 error, 0 skipped** theo Surefire XML. Test rollback sau mỗi case. Case booking xác minh hold đang hiệu lực bị từ chối, hold hết hạn được cấp lại với một bản ghi duy nhất; lịch sử booking và hóa đơn gồm đúng ngày liên quan, loại ngày trước đó; tổng doanh thu tháng/ngày có dữ liệu và ngày không có dữ liệu trả 0.

Chưa kiểm thử hai yêu cầu giữ ghế chạy đồng thời và chưa có benchmark hay execution plan trên dữ liệu đủ lớn. Các query khác trong backend nằm ngoài thay đổi này; báo cáo `postgresql-repository-remediation.md` ghi việc chuyển dialect trước đó nhưng không chứng minh hiệu năng của mọi query.

## Checkpoint

Source và test nằm trong thư mục backend hiện đang **untracked** cùng nhiều thay đổi có sẵn của workspace. Không tạo commit vì một commit từ các file này sẽ gộp cả công việc trước phiên hiện tại. Cần cô lập trạng thái Git trước khi commit hoặc tích hợp.

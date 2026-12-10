# Backlog sửa Backend sau thiết kế dữ liệu

Trạng thái mọi mục: **chưa sửa**. Ưu tiên dựa trên tác động khi khai thác chức năng, không dựa trên số dòng code.

| Domain | Feature/task độc lập | Gap hiện tại và bằng chứng | Fix cần làm | Priority | Dependency |
|---|---|---|---|---|---|
| Identity | `fix/backend/booking-principal-ownership` | `BookingController.create` nhận userId từ body; detail gọi admin lookup | Lấy user từ principal, kiểm tra ownership mọi read/write. **Đã sửa, VERIFIED unit test, chưa commit** — [báo cáo](../booking/booking-principal-ownership.md) | P0 | Auth contract |
| Payment | `fix/backend/payment-callback-verification` | `PaymentService.verifyAndUpdateMomo` chấp nhận thiếu signature | Bắt buộc signature hợp lệ, amount/order/provider match; bảo vệ log bí mật | P0 | Payment attempt model |
| Booking | `fix/backend/booking-seat-atomicity` | Read-then-write; `booking_seat` cũ không unique theo suất/ghế | Inventory authoritative, locking/unique, rollback toàn bộ | P0 | Showtime-seat schema |
| Payment | `fix/backend/payment-idempotency` | Read PAID rồi update không khóa | Ghi attempt/reference duy nhất, transition có điều kiện, callback lặp trả cùng kết quả | P0 | Payment schema |
| Cinema | `feature/backend/cinema-branch-lifecycle` | Chỉ `is_active`, không reason/history | Chốt quy tắc, transition, scope, chặn tác vụ liên quan | P1 | Quyết định nghiệp vụ |
| Showtime | `fix/backend/showtime-overlap-locking` | Query overlap tách khỏi insert | Khóa room/serialization, kiểm thử concurrent | P1 | Room schema |
| Showtime | `feature/backend/showtime-cancellation-recovery` | Cancel chỉ chặn COMPLETED | Kiểm tra booking/payment, quy trình xử lý vé/hoàn tiền | P1 | Chính sách hủy/hoàn |
| Seats | `feature/backend/seat-layout-lifecycle` | Ghế/phòng có thể đổi cấu hình | Chặn đổi khi có suất/vé, hoặc version layout | P1 | Quyết định layout |
| Security | `feature/backend/session-jdbc-transition` | JWT stateless, CSRF off | Thiết kế chuyển sang session JDBC theo kiến trúc mục tiêu | P1 | Quyết định triển khai auth |
| Pricing | `fix/backend/voucher-atomic-usage` | Callback tăng usage sau status update, exception bị nuốt | Reservation/consumption atomic và retry | P1 | Chính sách voucher |
| Ticket | `feature/backend/ticket-checkin-lifecycle` | Chỉ có ticket code và trạng thái in trong phần đã đọc | Xác định check-in một lần, quyền staff, thời gian | P2 | Business rule |
| All repositories | `refactor/backend/schema-compatibility` | JdbcTemplate SQL dùng tên cột/schema cũ | Mapping/queries từng miền, contract regression | P1 | DDL verified |

Tách mỗi hàng thành nhánh khi bắt đầu; workspace hiện đang có chuyển thư mục chưa commit trên `main`, cần giải quyết ownership của thay đổi trước khi checkout. Không commit hoặc merge trong checkpoint này.

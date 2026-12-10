# Danh mục quy tắc nghiệp vụ và điểm cưỡng chế

`Current` mô tả source hiện tại; `Expected` là PROPOSED trừ khi kiến trúc mục tiêu đã ghi rõ. Severity theo hậu quả có thể xảy ra. Test nêu kịch bản cần chạy, không phải kết quả pass.

| Rule / domain | Evidence | Current → Expected / gap | Severity | Enforcement | Verification | Status |
|---|---|---|---|---|---|---|
| BR-01 Cinema: trạng thái chi nhánh phải có transition và người chịu trách nhiệm | `CinemaService`, `CinemaRepository`, model | 0/1 trực tiếp → lifecycle + reason/actor; thiếu quy tắc khi có nghĩa vụ tồn đọng | HIGH | Service + DB CHECK + transaction | Đóng khi booking pending/paid, mở lại sai quyền | VERIFIED gap, PROPOSED fix |
| BR-02 Showtime: không tạo khi cha không đủ điều kiện | `ShowtimeSchedulerAdminService.createShowtime` | Chỉ kiểm room active → kiểm cinema/movie/sale policy | HIGH | Service + transaction | Cinema đóng đồng thời tạo suất | VERIFIED gap, PROPOSED fix |
| BR-03 Showtime: không overlap cùng phòng | `lockOverlaps`, `insertShowtime` | Check overlap riêng → khóa phòng trước check/insert | HIGH | Transaction + row lock + index | Hai request cùng giờ song song | VERIFIED gap, PROPOSED fix |
| BR-04 Booking: chủ booking phải từ principal | `BookingController.create`, `BookingService:227` | Client gửi `userId` → server lấy principal | CRITICAL | Spring Security + service | Đổi userId trong body; đọc mã booking người khác | VERIFIED gap, PROPOSED fix |
| BR-05 Seat: một ghế chỉ thuộc một booking xác nhận cho một suất | `BookingService.ensureSeatsAvailable`, schema cũ | Read-then-write → inventory authoritative, lock và transaction | CRITICAL | DB UNIQUE + transaction + service | Hai booking cùng ghế đồng thời, rollback | VERIFIED gap, PROPOSED fix |
| BR-06 Hold: chọn nhiều ghế là all-or-nothing | Draw.io page 5; `SeatHoldService` | Source trả một phần thành công → rollback toàn bộ nếu có ghế bận | HIGH | Service + transaction | Chọn 2 ghế, 1 ghế bận | VERIFIED architecture mismatch |
| BR-07 Payment: callback phải xác thực chữ ký/số tiền/order | Draw.io page 7; `PaymentService.verifyAndUpdateMomo` | Thiếu signature vẫn tiếp tục → từ chối; amount chưa đối chiếu trong nhánh đã đọc | CRITICAL | Callback adapter + service | Thiếu/sai signature, amount sai | VERIFIED gap, PROPOSED fix |
| BR-08 Payment: callback lặp không nhân đôi effect | `PaymentService` read PAID rồi update; schema cũ không unique ref | Race → unique reference và transition có điều kiện | CRITICAL | DB UNIQUE + transaction + idempotency | 2 callback đồng thời, ref trùng | VERIFIED gap, PROPOSED fix |
| BR-09 Booking: không tạo payment/issue ticket sau hết hạn giữ ghế | Draw.io pages 5,7; `BookingService`, `PaymentService` | Deadline chưa được chứng minh xuyên suốt → lock/validate expiry | CRITICAL | Service + transaction + worker | Callback sau expiry, ghế đã bán lại | INFERRED gap, PROPOSED fix |
| BR-10 Ticket: không sử dụng hai lần | `TicketService` chỉ kiểm in; schema cũ không có used_at | Chưa thấy check-in → transition atomic một lần | HIGH | DB update có điều kiện + service | Hai lượt quét đồng thời | INFERRED gap, PROPOSED fix |
| BR-11 Auth: khóa account phải thu hồi quyền ngay | `SecurityConfig` stateless; Draw.io page 4 session target | JWT/session khác target → auth_version/session revoke | CRITICAL | Security filter + session DB | Khóa staff, thử token cũ | VERIFIED architecture mismatch |
| BR-12 Voucher: quota và giá phải đúng khi cạnh tranh | `PaymentService` increment usage sau update, exception bị nuốt | Có thể vượt quota hoặc sai usage → khóa/đặt chỗ quota cùng transaction | HIGH | Service + DB CHECK + transaction | Hai booking dùng suất cuối | VERIFIED gap, PROPOSED fix |

Quy tắc hiển thị giá/trạng thái ở Frontend chỉ hỗ trợ UX; Backend phải xác minh lại. `V01`–`V05` mới cung cấp một phần ràng buộc dữ liệu; không mục nào được đánh dấu đã sửa logic. Xem [backlog](repair-backlog.md) và [kiểm chứng database](../database/verification.md).

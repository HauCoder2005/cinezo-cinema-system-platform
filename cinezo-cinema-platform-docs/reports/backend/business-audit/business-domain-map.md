# Bản đồ miền và vòng đời entity — audit tĩnh

Nguồn `VERIFIED`: `models/*`, các enum, `service/*`, `repositories/*`, `src/main/resources/schema.sql`. Bảng dưới nêu trạng thái **đang lưu hiện tại**; mọi transition ngoài bằng chứng được ghi `UNRESOLVED`. Mỗi entity còn phải kiểm tra tạo, quyền, rollback, lưu lịch sử và xóa trước khi triển khai feature tương ứng.

| Entity/miền | Hiện trạng vòng đời | Dữ liệu dẫn xuất / khoảng trống | Tình trạng |
|---|---|---|---|
| Cinema | `is_active` 0/1; create mặc định 1 | Giờ mở cửa/lịch đóng khác trạng thái chi nhánh; thiếu lý do và transition | VERIFIED |
| Room | `status` số; tạo thuộc cinema | Bảo trì, ngừng hẳn, đổi layout khi có vé chưa được mô hình đủ | VERIFIED/UNRESOLVED |
| Seat | Không có status trong schema cũ | Ghế hỏng và layout qua thời gian chưa được bảo vệ | VERIFIED |
| Movie | COMING_SOON, NOW_SHOWING, ENDED | Quyền chiếu/khả năng bán không đồng nhất với lịch phát hành | VERIFIED/INFERRED |
| Showtime | SCHEDULED, CANCELLED, COMPLETED | Cancel không xử lý nghĩa vụ booking/payment | VERIFIED |
| SeatHold | Có `hold_expires_at`, xóa khi hết hạn | `expired` là derived theo đồng hồ; worker cần recovery; 10 phút chưa xác nhận | VERIFIED |
| Booking | PENDING, PAID, FAILED, CANCELLED nằm ở `payment_status` | Thiếu lifecycle booking riêng; hết hạn phải xét theo thời gian, đã phát hành vé phải bảo toàn | VERIFIED/PROPOSED |
| BookingSeat/Ticket | `ticket_code`, `is_printed`, `printed_at` | In khác với sử dụng vé; check-in cần transition riêng | VERIFIED/PROPOSED |
| Payment | PENDING, SUCCESS, FAILED | Nhiều attempt/provider ref và xử lý callback lặp chưa đủ | VERIFIED |
| Voucher | Khoảng hiệu lực, usage limit/count | Hiệu lực là derived từ thời gian và quota; giới hạn theo user/chi nhánh chưa xác định | VERIFIED/UNRESOLVED |
| PriceAdjustment | `is_active` và khoảng áp dụng | Giá đã chốt cần snapshot, ưu tiên khi nhiều rule trùng chưa xác định | VERIFIED/UNRESOLVED |
| Product/Combo | `is_active` | Giá và khả dụng tại thời điểm booking cần snapshot | VERIFIED/PROPOSED |
| User/Role | `is_active`, `role_id`, `cinema_id`, `position` | Vô hiệu hóa phải ảnh hưởng token/session; nhiều chi nhánh cho manager chưa xác định | VERIFIED/UNRESOLVED |
| RefreshToken | expires_at/revoked_at | Hết hạn là derived; khác session JDBC mục tiêu | VERIFIED |
| OTP | expires_at | Hiệu lực là derived; giới hạn thử/tiêu thụ một lần cần kiểm tra | VERIFIED/UNRESOLVED |
| StaffSchedule | ASSIGNED, CONFIRMED, CANCELLED | Ca đã diễn ra và đóng chi nhánh ảnh hưởng thế nào chưa xác định | VERIFIED/UNRESOLVED |
| StaffScheduleSwapRequest | PENDING_STAFF_RESPONSE, PENDING_ADMIN_APPROVAL, STAFF_REJECTED, ADMIN_APPROVED, ADMIN_REJECTED, CANCELLED | Actor, hạn xử lý và việc thay ca sau duyệt cần kiểm chứng | VERIFIED/UNRESOLVED |
| StaffScheduleUrgentRequest | PENDING_ADMIN_APPROVAL, ADMIN_APPROVED, ADMIN_REJECTED, CANCELLED | Nghỉ khẩn sau khi ca bắt đầu chưa xác định | VERIFIED/UNRESOLVED |
| WorkShift | Không thấy status riêng trong model | Hoạt động của template và ca đã phân công cần tách | INFERRED |
| MovieReview | Model tồn tại; trạng thái moderation cần đọc service sâu | Xóa/sửa sau xuất bản chưa xác định | UNRESOLVED |
| Post/Banner | `published` / `is_active` | Lịch publish/ẩn và lịch sử chưa xác định | VERIFIED/UNRESOLVED |
| UserNotification | `read` | Đọc là thuộc tính từng recipient; xóa lịch sử chưa xác định | VERIFIED |
| AuditLog | Model và bảng tồn tại | Giữ bao lâu, bất biến append-only chưa xác định | VERIFIED/UNRESOLVED |
| BookingConcession/ComboItem | Quan hệ giữa booking/combo/product | Snapshot tên, số lượng và đơn giá khi bán cần xác nhận | INFERRED |

## Ma trận hành động cần đặc tả theo feature

| Entity/Action | Trạng thái hợp lệ | Chặn hoặc điều kiện | Bằng chứng/mức chắc chắn |
|---|---|---|---|
| Showtime / sửa lịch | SCHEDULED | Chặn khi đã bắt đầu; cần quyết định khi đã bán vé | `ShowtimeSchedulerAdminService.moveShowtime`, VERIFIED |
| Showtime / hủy | Không phải COMPLETED hiện được phép | Booking/payment pending và vé đã trả tiền: UNRESOLVED | `cancelShowtime`, VERIFIED |
| Booking / thanh toán | PENDING theo ý định | EXPIRED/CANCELLED phải BLOCKED đề xuất; callback trễ cần recovery | `PaymentService`, PROPOSED |
| Payment / retry | Không PAID hiện được phép | Cần chặn hết hạn/booking hủy và xác thực owner | `PaymentService.retryPayment`, VERIFIED/PROPOSED |
| Ticket / in | Booking PAID | Chặn nếu không có vé; in lại cần chính sách riêng | `TicketService.printTickets`, VERIFIED |
| Staff / bán tại quầy | Role staff theo API | Phải thuộc chi nhánh/ca được phân công, hiện cần audit sâu | `BookingAdminController`, UNRESOLVED |
| Voucher / áp dụng | Trong hạn và quota | Giới hạn đối tượng, race usage, giá snapshot | `BookingService`, UNRESOLVED |

`ALLOWED/BLOCKED/CONDITIONAL` có tính ràng buộc chỉ sau khi có business rule đã duyệt. [Backlog](repair-backlog.md) giữ các hạng mục cần sửa.

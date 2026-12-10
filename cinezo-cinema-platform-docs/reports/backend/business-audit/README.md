# Kiểm toán nghiệp vụ Backend — checkpoint 2026-12-04

Trạng thái: **đang thực hiện**. `VERIFIED` là hành vi đọc trực tiếp từ source; `INFERRED` là hệ quả suy ra từ luồng; `PROPOSED` là thiết kế chưa được phê duyệt; `UNRESOLVED` cần quyết định nghiệp vụ. Không coi các thiết kế đề xuất là hành vi đã triển khai.

## Phạm vi đã đọc

- Backend hiện hành: controller, service, repository, model, SQL dump, security, manifest, test inventory; tập trung sâu vào cinema, showtime, seat hold, booking, payment, ticket.
- Frontend: đã đối chiếu contract booking, cinema, ticket; chưa đọc sâu mọi UI flow. `ICreateBookingForm.userId` khớp rủi ro backend tin client; `ICinema` chỉ có `isActive`; vé chỉ hiển thị payment status. Tài liệu nghiệp vụ `BUSINESS_ANALYSIS.md` và tiến độ `IMPLEMENTATION.md` không hiện diện trong cây workspace. Đây là chặn xác minh yêu cầu, không phải giấy phép tự điền quy tắc.
- Kiến trúc: PDF đã trích văn bản trang System Overview và Core; Draw.io xác nhận 22 diagram/page qua XML. Các trang còn lại chưa đọc sâu. Sơ đồ là kiến trúc mục tiêu.
- Git: nhánh `main`, hàng trăm file đường dẫn cũ đang ở trạng thái deleted và module đường dẫn mới untracked. Không tạo nhánh, commit hoặc chỉnh phần chuyển thư mục này để tránh gộp công việc khác.

## Actors và miền nghiệp vụ

`VERIFIED` theo controller/service/model: CUSTOMER, STAFF, MANAGER, ADMIN; identity và quyền, chi nhánh/phòng/ghế, phim/đánh giá, lịch chiếu, booking/giữ ghế/vé, payment VNPay/MoMo/CASH, voucher/giá, combo/product, bài viết/banner, ca làm/đổi ca/nghỉ khẩn, notification, hóa đơn/báo cáo. Danh mục source chi tiết có trong `cinezo-cinema-platform-backend/docs/backend-audit-report.md`, nhưng báo cáo cũ không phải bằng chứng runtime.

## Lỗ hổng có bằng chứng

| ID | Mức | Kết luận | Bằng chứng | Trạng thái |
|---|---|---|---|---|
| BR-01 | HIGH | Chi nhánh chỉ có `is_active`; chưa có lý do, thời điểm, quyền và quy trình đóng/mở. | `models/Cinema.java`, `service/CinemaService.java`, `repositories/CinemaRepository.java` | VERIFIED |
| BR-02 | HIGH | Tạo suất chiếu kiểm tra phòng nhưng không kiểm tra trạng thái chi nhánh/phim; kiểm tra overlap bằng query riêng không đủ chứng minh an toàn trước hai request đồng thời. | `service/ShowtimeSchedulerAdminService.java:139-165` | VERIFIED |
| BR-03 | CRITICAL | API tạo booking nhận `userId` từ JSON, không ràng với principal; API detail theo mã gọi phương thức admin. | `controllers/client/BookingController.java:59-93`, `service/BookingService.java:227` | VERIFIED |
| BR-04 | CRITICAL | Booking kiểm tra ghế bằng đọc rồi ghi; schema cũ chỉ unique `ticket_code`, không unique theo suất chiếu/ghế của vé đã bán. | `service/BookingService.java:211-239,541-553`, `schema.sql` phần `booking_seat` | VERIFIED |
| BR-05 | CRITICAL | Callback MoMo bỏ qua xác minh nếu không có chữ ký, so PAID trước rồi cập nhật không khóa; không thấy kiểm tra amount trong nhánh đã đọc. | `service/PaymentService.java:300-405` | VERIFIED |
| BR-06 | HIGH | `payment` schema cũ không unique provider reference; nhiều lần thanh toán và callback trùng có thể không phân biệt chắc chắn. | `schema.sql` phần `payment` | VERIFIED |
| BR-07 | HIGH | Giữ ghế 10 phút là hằng số source, chưa có yêu cầu được phê duyệt; có thể trả về một phần ghế thành công. | `service/SeatHoldService.java:21,39-91` | VERIFIED |
| BR-08 | HIGH | Hủy suất chiếu chỉ chặn COMPLETED; không thấy phối hợp booking đã thanh toán hay giao dịch đang chờ. | `service/ShowtimeSchedulerAdminService.java:203-213` | VERIFIED |
| BR-09 | HIGH | Security hiện `STATELESS`, tắt CSRF, JWT; khác kiến trúc mục tiêu session JDBC. | `security/SecurityConfig.java:37-44`, `AGENTS.md` §10.3 | VERIFIED |
| BR-10 | MEDIUM | Vé hiện được biểu diễn bằng `booking_seat.ticket_code` và dấu in; chưa thấy lifecycle check-in/đã sử dụng trong phần đã đọc. | `schema.sql` phần `booking_seat`, `service/TicketService.java:35-125` | INFERRED |

## Phụ thuộc và điều kiện từ chối cần kiểm tra

```mermaid
flowchart LR
    A[Chi nhánh] --> B[Phòng chiếu]
    B --> C[Ghế]
    B --> D[Suất chiếu]
    E[Phim] --> D
    D --> F[Giữ ghế]
    D --> G[Booking]
    F --> G
    G --> H[Payment]
    G --> I[Vé]
    J[Voucher và giá] --> G
    K[Nhân sự và quyền] --> A
    K --> G
    K --> I
```

Các service liên quan phải chặn theo actor, phạm vi chi nhánh, trạng thái cha, thời gian, tính sẵn có, transition và số tiền; cần xử lý lỗi/rollback/race/recovery theo từng feature. MySQL bảo vệ FK, unique, check và khóa bản ghi; service bảo vệ quy tắc liên bảng và workflow. Frontend chỉ hiển thị điều kiện cho UX.

## Chưa xác định

- Thời gian giữ ghế được phê duyệt; xử lý callback thanh toán đến sau hết hạn.
- Chính sách chi nhánh tạm đóng: suất chiếu đã tạo, vé đã thanh toán, giao dịch pending, ca làm, hiển thị frontend, thông báo/hoàn tiền.
- Chi nhánh có trạng thái MAINTENANCE riêng hay dùng khoảng bảo trì theo lịch; quyền đóng/mở của manager.
- Giới hạn voucher theo khách hàng, phạm vi phim/chi nhánh, chính sách ưu tiên giảm giá.
- Chính sách thay đổi cấu hình ghế khi có suất chiếu/vé; check-in, hoàn vé, hủy booking.

## Kiểm chứng

Đây là audit source tĩnh. Chưa chạy MySQL, chưa kiểm thử concurrent hay chứng minh runtime. Xem [vòng đời chi nhánh](cinema/branch-lifecycle.md) và [backlog](repair-backlog.md).

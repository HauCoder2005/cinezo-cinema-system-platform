# Rà soát luồng Backend và sửa lỗi payment

**Ngày:** 2026-12-04 · **Agent:** Codex · **Trạng thái:** `PARTIAL / NEEDS_FOLLOW_UP`

## Nguồn và phạm vi

Đã đọc XML Draw.io các trang 3–7 và văn bản PDF kiến trúc tương ứng. Sơ đồ xác định luồng mục tiêu: Security → Controller → Application Service → Business Module → Data Access; transaction theo use case, MySQL quyết định booking/payment, callback cần xác minh chữ ký và số tiền. Đã đối chiếu source Java, POM, báo cáo audit hiện có và Git. `BUSINESS_ANALYSIS.md` và `IMPLEMENTATION.md` không tồn tại trong workspace. Sơ đồ là kiến trúc mục tiêu, không phải trạng thái runtime.

Working tree ở `main` có sẵn 744 đường dẫn cũ bị xóa và các thư mục `cinezo-*` chưa được Git theo dõi. Không thay đổi Git state hoặc file ngoài backend và báo cáo này.

## Kết quả kiểm tra cấu trúc

| Câu hỏi | Hiện trạng | Đánh giá |
|---|---|---|
| Package by feature | Source chủ yếu ở `com.cinezo.controllers`, `.service`, `.repositories`, `.models`; chưa có `com.cinezo.modules.*` | Chưa đạt kiến trúc đích. Hai rule ArchUnit cho module hiện fail. Cần chuyển từng feature cùng test, tránh di chuyển hàng loạt không kiểm soát. |
| Controller gọi repository | `PaymentController` gọi `BookingRepository` trực tiếp khi xử lý return | Đã chuyển truy vấn qua `BookingService.findPaymentReturnBooking`; Controller chỉ phụ thuộc service. |
| ICRUD | `Icrud<T>` là contract JDBC tự viết; 10 repository triển khai. Repository khác có API chuyên biệt | Không thiếu `Icrud` một cách mặc định. CRUD chung cho mọi repository sẽ ép phương thức không có ý nghĩa nghiệp vụ. Giữ interface hiện tại và đánh giá từng repository khi chuyển module. |
| Dùng chung | Response/exception chung đã có; `CinemaService`, `MovieService`, `UserService` còn lặp xử lý file theo audit trước | Không tạo thêm `common` tổng quát khi policy từng miền chưa được so sánh. |
| Runtime stack | POM Java 25 / Boot 3.5.16 / JDBC; JWT stateless và CSRF tắt trong source | Chưa đạt Spring Session JDBC, Flyway/JPA/Redis theo sơ đồ đích. Không chuyển auth hoặc persistence trong bản sửa payment. |

## Lỗi đã sửa

1. `SecurityConfig` trước đó cho phép `/api/payment/**` công khai; `JwtAuthFilter` bỏ qua toàn bộ tiền tố `/api/payment`. Hiện chỉ return/IPN được public; create-url/retry cần xác thực. Debug route yêu cầu ADMIN.
2. MoMo callback thiếu chữ ký trước đây vẫn đi tiếp để ghi trạng thái PAID. Hiện trả `MISSING_SIGNATURE` trước khi đọc booking; bỏ log toàn bộ tham số và HMAC.
3. Sau xác minh chữ ký, callback MoMo kiểm partner code và số tiền; VNPay kiểm số tiền trước khi cập nhật booking. Giá trị sai hoặc thiếu trả `PAYMENT_MISMATCH`.
4. `PaymentController` không còn inject `BookingRepository`; lookup cho return chuyển vào booking service. Return thất bại không còn đọc booking hoặc đưa booking code vào response. Bỏ log URL redirect chứa dữ liệu booking.
5. Create-url/retry kiểm tra user hiện tại là chủ booking trước khi tạo URL; truy cập chéo tài khoản trả 403.

## Kiểm chứng

- `PaymentRouteFilterTest`, `PaymentCallbackSignatureTest`: **PASS** với Maven/JBR 25; kiểm callback public, create/retry không bị filter bỏ qua, callback thiếu chữ ký không đọc/ghi booking, so sánh số tiền, từ chối booking của tài khoản khác.
- `BackendArchitectureTest`: **3 PASS, 2 FAIL**. Hai fail xác nhận chưa có `com.cinezo.modules.*`; không tắt rule hay ghi PASS giả.
- Chưa chạy integration test MySQL/payment gateway, nên chưa xác nhận callback thực tế và đồng thời nhiều request.

## Việc còn cần xử lý theo feature

- **P0:** `PaymentService` vẫn dùng read-then-write cho PAID, chưa có idempotency/lock và transaction nhất quán với voucher/ticket. Cần schema payment attempt và kiểm thử concurrent MySQL.
- **P0:** Return thành công còn trả chi tiết booking qua ID trong mã nhà cung cấp sau khi xác minh dữ liệu cổng. Cần thiết kế response tối thiểu và đối chiếu contract frontend; không đưa dữ liệu cá nhân vào URL redirect.
- **P0:** Booking seat atomicity vẫn phụ thuộc schema inventory và quy tắc hold chưa được xác nhận.
- **P1:** Chuyển từng feature sang `com.cinezo.modules.*`, rồi xử lý service phụ thuộc repository miền khác qua contract cụ thể. Các rule ArchUnit sẽ theo dõi tiến độ.
- **P1:** Chuyển JWT/CSRF sang Session JDBC theo thiết kế đã duyệt, trong task auth riêng kèm migration/cookie và regression.

Không coi các mục còn lại là đã hoàn tất chỉ vì bản sửa payment này compile và unit test PASS.

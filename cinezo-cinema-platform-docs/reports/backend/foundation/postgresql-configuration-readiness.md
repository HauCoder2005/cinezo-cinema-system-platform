# Cấu hình YAML và mức sẵn sàng chuyển PostgreSQL

**Ngày:** 2026-12-04 · **Agent:** Codex · **Trạng thái:** `POSTGRES_DRIVER_INSTALLED / DATABASE_MIGRATION_NOT_STARTED`

## Hiện trạng

Backend đã dùng `application.yml`, `application-dev.yml`, `application-prod.yml` và `application-test.yml`; không có `application.properties` trong source hoặc Git HEAD. `application.yml` là file thay thế chính. Profile `dev`/`prod` bổ sung CORS, cookie và seed tương ứng. `.env.example` chỉ là mẫu: Spring Boot không tự tải file `.env`.

Ứng dụng hiện chạy JDBC/MySQL. POM có cả `mysql-connector-j` và PostgreSQL JDBC driver do Spring Boot quản lý phiên bản. Có `application-postgres.yml` để chọn driver khi dùng profile `postgres` cùng `dev` hoặc `prod`. `schema.sql` vẫn là DDL MySQL và `spring.sql.init.mode=never`, không có migration Flyway khả dụng trong source hiện tại. Test H2 đang chạy `MODE=MySQL`. Vì vậy đổi `DB_URL` thành `jdbc:postgresql:` ngay sẽ không tạo ra một backend PostgreSQL hoạt động.

## Thay đổi cấu hình

- Giữ `application.yml` hiện có làm nguồn cấu hình chung. Cookie name/path/SameSite/domain lấy từ ENV có default tương thích. `secure=true` vẫn là mặc định chung, profile `dev` đặt false cho HTTP local.
- `PAYMENT_RESULT_URL` là ENV bắt buộc mới. `PaymentController` dùng nó cho return VNPay và MoMo thay cho `http://localhost:3000/payment-result` hardcode. Test profile có URL local riêng.
- Đã thêm `org.postgresql:postgresql` ở runtime scope, dùng phiên bản do Spring Boot BOM quản lý; `application-postgres.yml` chọn `org.postgresql.Driver`. Khi schema/SQL đã chuyển, dùng `SPRING_PROFILES_ACTIVE=dev,postgres` hoặc `prod,postgres` cùng `DB_URL=jdbc:postgresql://...`.
- `.env.example` bổ sung `SERVER_PORT`, thời hạn JWT, public upload prefix và cookie options; sửa ví dụ `VNPAY_RETURN_URL` về route `/api/payment/vnpay/return` hiện có. Ví dụ PostgreSQL chỉ là mục tiêu sau migration.
- Đã đối chiếu placeholder: **32/32 ENV** xuất hiện trong ba YAML runtime đều có dòng tương ứng trong `.env.example` (bao gồm profile dev/prod).

## ENV cần cung cấp

| Điều kiện | Biến |
|---|---|
| Runtime dev/prod | `SPRING_PROFILES_ACTIVE`, `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `JWT_SECRET`, `VNPAY_TMN_CODE`, `VNPAY_HASH_SECRET`, `VNPAY_PAY_URL`, `VNPAY_RETURN_URL`, `PAYMENT_RESULT_URL` |
| Thêm cho prod | `CORS_ALLOWED_ORIGINS` |
| Khi dùng MoMo | `MOMO_PARTNER_CODE`, `MOMO_ACCESS_KEY`, `MOMO_SECRET_KEY`, `MOMO_ENDPOINT`, `MOMO_RETURN_URL`, `MOMO_IPN_URL` |
| Khi gửi mail qua Resend | `RESEND_API_KEY`, `RESEND_EMAIL_FROM` |
| Tùy chọn | `SERVER_PORT`, `JWT_ACCESS_EXPIRATION`, `JWT_REFRESH_EXPIRATION`, `APP_UPLOAD_DIR`, `APP_UPLOAD_PUBLIC_PREFIX`, `APP_AUTH_COOKIE_*` |
| Chỉ dev, khi chủ động seed | `DEV_ADMIN_SEED_ENABLED`, `DEV_ADMIN_EMAIL`, `DEV_ADMIN_PASSWORD` |

Cloudinary dependency còn trong POM nhưng không có class đọc `cloudinary.*` trong source hiện tại; các biến Cloudinary cũ không phải ENV bắt buộc. `spring-boot-starter-mail` cũng không được code hiện tại dùng để gửi mail; transport thực tế là Resend.

## Blocker cho PostgreSQL

1. PostgreSQL JDBC dependency đã cài; **schema/migration PostgreSQL vẫn thiếu**. `schema.sql` dùng `AUTO_INCREMENT`, `ENGINE=InnoDB`, `tinyint(1)`, backtick và `ON UPDATE CURRENT_TIMESTAMP`.
2. Repository dùng SQL MySQL: `GROUP_CONCAT` ở Booking/Invoice, `IFNULL` và `DATE_SUB` ở Booking, `CURDATE()` và collation `utf8mb4_0900_*` ở Movie, `INSERT IGNORE` ở repository khác. Cần chuyển theo feature và kiểm thử query thực tế; không sửa hàng loạt bằng thay chuỗi.
3. Một số repository tự chạy DDL MySQL khi khởi tạo bảng; cần đưa DDL vào migration và bỏ logic tạo bảng ở runtime.
4. Test H2 MySQL mode chưa chứng minh PostgreSQL compatibility. Cần integration test trên PostgreSQL trước khi đổi `DB_URL` production.
5. `AGENTS.md` và kiến trúc đã duyệt còn quy định MySQL là nguồn dữ liệu authoritative. Khi quyết định chuyển chính thức, cập nhật quyết định kiến trúc và migration plan cùng task đó.

## Kiểm chứng

- Ba YAML runtime parse thành công; tất cả placeholder ENV có trong `.env.example`.
- Spring context test với profile `test` và test CORS/auth: PASS.
- `PaymentRedirectConfigurationTest`: kiểm URL redirect lấy từ cấu hình, không còn localhost hardcode.
- Maven đã tải PostgreSQL JDBC jar `42.7.14`; `DriverManager.getDriver("jdbc:postgresql://localhost:5432/cinezo")` trả `org.postgresql.Driver` khi jar ở classpath. Spring context/redirect tests vẫn PASS sau khi thêm dependency. Probe này không mở kết nối PostgreSQL.
- Chưa chạy với PostgreSQL hoặc MySQL runtime thực tế; chưa xác nhận dữ liệu có thể migrate.

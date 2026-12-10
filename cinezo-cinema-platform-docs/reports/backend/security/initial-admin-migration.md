# Migration tài khoản quản trị ban đầu

| Thuộc tính | Giá trị |
|---|---|
| Agent | Codex |
| Ngày | 2026-12-05 |
| Phạm vi | PostgreSQL Flyway V2, tài khoản quản trị ban đầu |

## Thực hiện

Thêm `V2__seed_initial_admin.sql` sau baseline V1. Migration lấy `role_id` theo `role.name = 'ADMIN'`, tạo `admin@gmail.com` với mật khẩu `admin` được lưu dưới dạng BCrypt `$2b$` (cost 12), `is_active = 1`, `cinema_id = NULL`. Email có ràng buộc unique nên migration sẽ lỗi rõ ràng nếu địa chỉ này đã tồn tại; nó không ghi đè tài khoản hiện hữu.

Frontend hiện chuyển role `ADMIN` đến `/admin` qua `getRedirectUrlByRole`. Backend tra role hiện hành từ bảng `role` khi đăng nhập và xác thực request.

## Kiểm chứng

Chạy V1 rồi V2 trên PostgreSQL 18 tạm: không có lỗi SQL. Truy vấn kết quả cho thấy đúng một bản ghi `admin@gmail.com`, role `ADMIN`, active, không giới hạn rạp. Kiểm tra bằng `BCryptPasswordEncoder.matches("admin", hash)` của Spring Security trả `true`. Container kiểm thử đã được dừng.

Sau khi V2 được áp dụng ở máy người dùng, tôi từng đổi `$2b$` thành `$2a$` để thử với `pgcrypto`, làm checksum lệch và backend không khởi động. Đã khôi phục nội dung V2 gốc; Flyway trên PostgreSQL tạm tính checksum V2 là `-1934301128`, đúng bằng checksum đã áp dụng trong log của người dùng. `flyway:validate` trả exit 0. Không chạy `repair` và không sửa lịch sử Flyway.

## Lưu ý triển khai

V2 chỉ chạy khi bật profile `postgres` (Flyway location `classpath:db/migration/postgresql`). Mật khẩu `admin` là mật khẩu khởi tạo yếu và nằm cố định trong migration; phải đổi ngay sau lần đăng nhập đầu tiên, đặc biệt nếu triển khai trên môi trường có thể truy cập từ bên ngoài. Migration không thay đổi mật khẩu của tài khoản đã tồn tại.

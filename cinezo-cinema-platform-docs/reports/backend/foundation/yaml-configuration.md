# Chuẩn hóa YAML, biến môi trường và cấu hình an toàn

**Agent:** Codex · **Role:** Senior Backend Engineer · **Branch:** `main` (Git không cho ghi refs) · **Status:** `IN_PROGRESS` · **Ngày:** 2026-12-04

## AS-IS và nguyên nhân

Trước thay đổi, `src/main/resources` chỉ có legacy `schema.sql`; không có application configuration. Test dùng `application-test.properties` với H2 và placeholder cho payment/JWT. Nhiều `@Value` trong service/security cần property nhưng runtime không có nguồn cấu hình. `DatabaseSeeder` hoạt động ở mọi profile trừ `test` và tạo admin với mật khẩu cố định. `CorsConfig` hardcode localhost/private-network origin patterns kể cả khi chạy production.

## Cấu trúc mới và trách nhiệm

| File/class | Thay đổi |
|---|---|
| `application.yml` | Identity, server port, datasource env binding, `spring.sql.init.mode=never`, JWT/payment/mail/upload/cookie bindings. Không tự áp legacy `schema.sql`. |
| `application-dev.yml` | Local CORS origins/patterns, cookie không secure để test HTTP local, upload path dev, admin seed opt-in. |
| `application-prod.yml` | CORS origins bắt buộc từ `CORS_ALLOWED_ORIGINS`, secure cookie, logging root INFO. |
| `application-test.yml` | Chuyển toàn bộ giá trị test từ `.properties`: H2 MySQL mode, schema test, payment/JWT placeholders, test upload path, local mail, cookie, scheduling. File `.properties` đã xóa để tránh cấu hình trùng. |
| `.env.example` | Danh sách tên biến môi trường và giá trị ví dụ, không chứa credential thật; ghi rõ Spring không tự tải `.env`. `.gitignore` sẵn có chặn file `.env`. |
| `CorsProperties`, `CorsConfig` | Binding kiểu `@ConfigurationProperties` cho origin list; từ chối cấu hình không có origin. Không còn cho phép localhost theo mặc định trong prod. |
| `DatabaseSeeder` | Chỉ có ở profile `dev`, bean chỉ bật khi `app.seed.admin.enabled=true`, email/password lấy từ env; từ chối password trống trước khi ghi. Không đổi role ID/schema legacy. |

Phải chọn `SPRING_PROFILES_ACTIVE=dev` hoặc `prod` cho runtime; không mặc định bật dev. Các biến bắt buộc khi startup runtime: `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `JWT_SECRET`, `VNPAY_TMN_CODE`, `VNPAY_HASH_SECRET`, `VNPAY_PAY_URL`, `VNPAY_RETURN_URL`; profile prod còn cần `CORS_ALLOWED_ORIGINS`. MoMo/Resend vẫn là tích hợp tùy chọn với giá trị rỗng khi chưa cấu hình; điều này không xác nhận các endpoint tích hợp hoạt động. `DEV_ADMIN_SEED_ENABLED` mặc định false. Không đưa secret production vào YAML, source hay report.

```mermaid
flowchart TD
    A[Shell, IDE hoặc container env] --> B[application.yml]
    B --> C{Active profile}
    C -->|dev| D[application-dev.yml]
    C -->|prod| E[application-prod.yml]
    C -->|test| F[application-test.yml]
    D --> G[CorsProperties và dev seed opt-in]
    E --> H[CorsProperties và secure cookie]
    F --> I[H2 isolated test context]
```

Database vẫn là dependency của startup: cấu hình env chỉ xác định nơi kết nối, không tạo database hoặc chứng minh schema mới tương thích. Profile `test` dùng H2 legacy test schema, không thay cho MySQL 8.4 integration.

## Kiểm chứng thực tế

| Kiểm tra | Kết quả |
|---|---|
| Parse 4 YAML bằng PyYAML | PASS |
| `clean test-compile` với JBR 25, Maven Wrapper, Boot 3.5 | PASS |
| `CorsConfigTest` | PASS 2/2: origin được khai báo được chấp nhận; localhost bị từ chối; cấu hình trống bị từ chối |
| `DatabaseSeederTest` | PASS 2/2: mật khẩu thiếu bị từ chối; mật khẩu cung cấp được mã hóa trước khi save |
| `CinemaBookingBeApplicationTests` profile test | PASS 1/1: Spring context/H2 test loads |
| Full suite | FAIL 3/95 do architecture rules hiện hành, không do YAML/config tests; 0 errors |
| Prod startup với MySQL, payment providers, mail | NOT RUN; cần env thực và schema đã duyệt |

## Hạn chế và checkpoint

`AuthCookieService`, `JwtService` và `PaymentService` còn `@Value` cho các nhóm property; chuyển sang typed configuration ở task riêng khi refactor auth/payment, không đổi cơ chế xác thực tại đây. `CorsConfig` hiện vẫn đăng ký cả CorsFilter và Security CORS source như legacy; chưa sửa luồng filter vì cần browser/security regression. `DatabaseSeeder` vẫn dùng role ID 1 của schema cũ và chỉ phù hợp dev khi legacy schema còn hoạt động.

**Exact next action:** chạy prod-profile startup với MySQL 8.4 và migration được duyệt, xác minh CORS/cookie/env bằng integration test; sau đó tách typed properties cho auth/payment theo từng feature. Không bật Flyway hoặc `ddl-auto=update` khi migration files chưa có.

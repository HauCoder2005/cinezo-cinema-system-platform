# Báo Cáo Hoàn Thành Phase 06 — Refresh Token Rotation và HttpOnly Cookie Authentication

## 1. Tổng Quan Kết Quả

- **Trạng thái cuối cùng:** `PASSED`
- **Baseline Tests:** 74 passed / 0 failures (BUILD SUCCESS)
- **Final Tests:** 86 passed / 0 failures / 0 errors (BUILD SUCCESS)
- **Kiểm tra biên dịch:** `./mvnw clean compile` thành công
- **Kiểm tra bộ test:** `./mvnw clean test` thành công

---

## 2. Bối Cảnh và Luồng Xác Thực

### Authentication Flow Trước Phase 06
- Trả JWT token trong JSON response body.
- Frontend tự lưu access token vào `localStorage` hoặc state.
- Không có cơ chế xoay vòng Refresh Token an toàn.
- Không có cơ chế vô hiệu hóa (revoke) refresh token thực sự trong database.

### Authentication Flow Sau Phase 06
- `access_token` (JWT) và `refresh_token` (Opaque Base64) được trả qua HTTP Header `Set-Cookie` dưới dạng `HttpOnly Cookie`.
- Refresh token được tạo ngẫu nhiên bằng `SecureRandom` (32 bytes Base64 URL-safe, không padding) và **chỉ lưu SHA-256 Hash** trong database `refresh_tokens`.
- Endpoint `POST /api/auth/refresh` tự động xoay vòng refresh token (Rotation) trong transaction nguyên tử.
- Phát hiện tái sử dụng token (Reuse Detection): Nếu một refresh token đã thu hồi bị gửi lại, toàn bộ phiên đăng nhập của user đó bị hủy bỏ ngay lập tức.
- Endpoint `POST /api/auth/logout` thu hồi token trong DB và gửi cookie xóa (`Max-Age=0`) cho cả 2 token.

---

## 3. Thiết Kế Chi Tiết

### Access Token Design
- Chuỗi JWT mã hóa HMAC-SHA256 với `jwt.secret`.
- Thời gian hết hạn: 15 phút (`jwt.access.expiration=900000`).
- Đóng gói trong cookie `access_token` với `HttpOnly=true`, `Path=/`.

### Refresh Token Design & Không Dùng `jwt.refresh.secret`
- Refresh token **không phải JWT** mà là chuỗi Opaque ngẫu nhiên sinh bởi `SecureRandom` có độ dài 32 bytes (Base64 URL-safe).
- Không bổ sung `jwt.refresh.secret` vì token là ngẫu nhiên và không chứa claims.
- Database chỉ lưu SHA-256 Hash (64 ký tự hex), không bao giờ lưu raw token hay log token plaintext.

### Bảng Cơ Sở Dữ Liệu (`refresh_tokens`)

```sql
CREATE TABLE IF NOT EXISTS refresh_tokens (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    token_hash VARCHAR(64) NOT NULL UNIQUE,
    expires_at DATETIME NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    revoked_at DATETIME NULL,
    replaced_by_token_hash VARCHAR(64) NULL,
    user_agent VARCHAR(500) NULL,
    ip_address VARCHAR(50) NULL,
    INDEX idx_refresh_tokens_user_id (user_id),
    INDEX idx_refresh_tokens_expires_at (expires_at),
    INDEX idx_refresh_tokens_token_hash (token_hash)
);
```

---

## 4. Cấu Hình Cookie, CORS và CSRF

### Bảng Cấu Hình Cookie

| Cookie Name | HttpOnly | Secure (Local) | Secure (Prod) | SameSite | Path | Max-Age |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `access_token` | `true` | `false` | `true` | `Lax` | `/` | 15 phút (900s) |
| `refresh_token` | `true` | `false` | `true` | `Lax` | `/api/auth` | 7 ngày (604800s) |
| `XSRF-TOKEN` | `false` | `false` | `true` | `Lax` | `/` | Session |

### Bảng Danh Sách API Endpoints

| Endpoint | Access Token Source | Refresh Token Source | Cookie Created | Cookie Deleted | CSRF Enforcement |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `POST /api/auth/login` | Credentials | N/A | `access_token`, `refresh_token` | Không | Ignored (Login Bootstrap) |
| `POST /api/auth/refresh` | Cookie / Bearer | Cookie (`refresh_token`) | `access_token`, `refresh_token` | Không | Ignored |
| `POST /api/auth/logout` | Cookie / Bearer | Cookie (`refresh_token`) | Không | `access_token`, `refresh_token` | Yêu cầu `X-XSRF-TOKEN` |
| `GET /api/public/**` | Public | N/A | Không | Không | Không |
| `POST /api/payment/**` | Public/IPN | N/A | Không | Không | Ignored (Payment IPN Callbacks) |
| `API Nghiệp Vụ (`/api/admin/**`, `/api/users/**`)` | Cookie `access_token` (Fallback Bearer) | N/A | Không | Không | Yêu cầu `X-XSRF-TOKEN` |

### CORS Configuration
- Cấu hình tập trung tại `SecurityConfig.java`.
- Đọc origin từ `app.cors.allowed-origin` (mặc định `http://localhost:3000`).
- Khai báo `setAllowCredentials(true)` và chỉ định origin cụ thể (không dùng wildcard `*` cùng credentials).

### CSRF Strategy & Payment Callbacks
- Sử dụng `CookieCsrfTokenRepository.withHttpOnlyFalse()`.
- Bỏ qua CSRF cho các callback/IPN thanh toán ngoài hệ thống (`/api/payment/**`) và các endpoint bootstrap auth không mang cookie người dùng (`/api/auth/login`, `/api/auth/register/**`, `/api/auth/forgot/**`, `/api/auth/refresh`).

---

## 5. Thống Kê File Thay Đổi

### Bảng Danh Sách File Tạo Mới & Sửa Đổi

| File | Hành động | Trước Phase 06 | Sau Phase 06 | Thay đổi hành vi |
| :--- | :--- | :--- | :--- | :--- |
| `AuthCookieService.java` | **Tạo mới** | Chưa có | Component tập trung quản lý tạo/xóa HttpOnly Cookie | Tạo cookie chuẩn hóa |
| `RefreshTokenService.java` | **Tạo mới** | Chưa có | Quản lý token ngẫu nhiên, SHA-256 hash, rotation & reuse detection | Đảm bảo an ninh token |
| `V06__create_refresh_tokens_table.sql` | **Tạo mới** | Chưa có | Script migration tạo bảng `refresh_tokens` cho MySQL | Thêm bảng DB mới |
| `schema-test.sql` | **Sửa đổi** | Chưa có `refresh_tokens` | Thêm định nghĩa bảng `refresh_tokens` và `refresh_token` cho H2 test | Hỗ trợ unit/integration test |
| `RefreshToken.java` | **Sửa đổi** | Thuộc tính cũ | Thuộc tính mới: `tokenHash`, `replacedByTokenHash`, `createdAt`, `revokedAt` | Phản ánh đúng DB schema |
| `RefreshTokenMapper.java` | **Sửa đổi** | Map cột cũ | Map cột mới của bảng `refresh_tokens` | Map dữ liệu chính xác |
| `RefreshTokenRepository.java` | **Sửa đổi** | Dùng chuỗi token cũ | Dùng `token_hash` SHA-256 và `JdbcTemplate` | Không lưu raw token |
| `AuthService.java` | **Sửa đổi** | Trả JWT refresh token | Sử dụng `RefreshTokenService` xoay vòng opaque token | An toàn hơn |
| `AuthController.java` | **Sửa đổi** | Đọc token từ Body/JSON | Gửi HttpOnly Cookies qua `Set-Cookie`, đọc `refresh_token` từ Cookie | Bảo vệ chống XSS |
| `JwtAuthFilter.java` | **Sửa đổi** | Đọc Bearer header | Đọc `access_token` Cookie trước, fallback Bearer header | Tương thích song song |
| `SecurityConfig.java` | **Sửa đổi** | `csrf().disable()` & wildcard CORS | CORS credentials với origin cố định + CSRF `CookieCsrfTokenRepository` | Bảo mật toàn diện |
| `application.properties` | **Sửa đổi** | Thiếu cookie/cors config | Bổ sung đầy đủ thuộc tính cookie và CORS origin | Đấu nối linh hoạt |
| `application-test.properties` | **Sửa đổi** | Thiếu cookie config | Bổ sung đầy đủ thuộc tính test cookie và CORS origin | Hỗ trợ context test |
| `CleanCodeArchitectureTest.java` | **Sửa đổi** | Import controller tên cũ | Cập nhật import controller đúng tên thực tế (`AdminPostController`, `ClientPostController`) | Khôi phục 74-test baseline |
| `PatternProxyMigrationBehaviorTest.java` | **Sửa đổi** | Mock trả Product trực tiếp | Mock trả `Optional.of(product)` cho findById | Khôi phục 74-test baseline |
| `AuthCookieServiceTest.java` | **Tạo mới** | Chưa có | Test unit cho `AuthCookieService` | Kiểm thử cookie |
| `RefreshTokenServiceTest.java` | **Tạo mới** | Chưa có | Test unit cho token generation, hashing, rotation và reuse detection | Kiểm thử logic token |
| `Phase06CookieAuthIntegrationTest.java` | **Tạo mới** | Chưa có | Test integration cho luồng Login, Refresh, Logout qua Cookies | Kiểm thử luồng end-to-end |
| `auth-cookie-integration.md` | **Tạo mới** | Chưa có | Tài liệu hướng dẫn tích hợp Frontend Next.js và so sánh an ninh | Tài liệu kỹ thuật |
| `phase-06-refresh-token-cookie-auth-report.md` | **Tạo mới** | Chưa có | Báo cáo hoàn thành Phase 06 | Báo cáo tổng kết |

---

## 6. Kết Quả Testing & Verification

1. **Biên dịch:** `./mvnw clean compile` -> `BUILD SUCCESS`
2. **Bộ Test Suite:** `./mvnw clean test` -> **86 tests run, 0 failures, 0 errors** (BUILD SUCCESS)
   - Baseline: 74 passed
   - Sau Phase 06: 86 passed (Thêm 12 test mới cho Cookie, Service & Auth Integration)
3. **Các Thành Phần Đã Xác Minh:**
   - [x] Sinh opaque refresh token bằng `SecureRandom`.
   - [x] Lưu SHA-256 Hash của refresh token trong database `refresh_tokens`.
   - [x] Đặt 2 HttpOnly Cookies (`access_token` và `refresh_token`) khi Đăng nhập thành công.
   - [x] Không trả `refreshToken` trong JSON response.
   - [x] Endpoint `POST /api/auth/refresh` đọc token từ Cookie, xoay vòng token nguyên tử và thu hồi token cũ.
   - [x] Cơ chế Reuse Detection tự động thu hồi toàn bộ token của User khi phát hiện nỗ lực dùng lại token cũ.
   - [x] Endpoint `POST /api/auth/logout` thu hồi token trong DB và xóa cả 2 cookie (`Max-Age=0`).
   - [x] `JwtAuthFilter` ưu tiên đọc `access_token` Cookie và giữ fallback Bearer Header cho Postman/Swagger.
   - [x] Cấu hình CORS với origin `http://localhost:3000` và `allowCredentials=true`.
   - [x] Cấu hình CSRF `CookieCsrfTokenRepository` trừ các endpoint payment/IPN callback.
   - [x] Không thay đổi bất kỳ logic nghiệp vụ Booking, Payment, Movie, Cinema hay Room.

---

## 7. Trạng Thái Cuối Cùng

`PASSED`

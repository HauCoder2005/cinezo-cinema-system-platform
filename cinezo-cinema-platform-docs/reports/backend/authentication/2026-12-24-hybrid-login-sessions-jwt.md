# Đăng nhập employee session và customer JWT

- Agent: Codex — Senior Backend Engineer.
- Nhánh: `dev/codeser`; base `d180976`; trạng thái `READY_FOR_REVIEW`.
- Phạm vi: backend, tài liệu xác thực và đúng một câu UPDATE trong script secure initial admin được giao.
- Không commit/push, stash, reset/restore/checkout; không triển khai vào database hiện có.

## Kết quả và ranh giới

`AccountRoles` là nguồn duy nhất cho EMPLOYEE_ROLES={ADMIN, MANAGER, STAFF} và CUSTOMER_ROLES={CLIENT}.
Employee là nhóm, không thêm role EMPLOYEE. Service/filter/JWT và ánh xạ agent gọi các hàm nhóm này.
Các điều kiện role riêng của RBAC/phạm vi rạp vẫn giữ nguyên; so sánh phần authorizeHttpRequests
trong SecurityConfig với HEAD cho kết quả giống hệt.

| Role | Cookie credential sau login/OAuth | Nơi lưu phía server | Test chứng minh |
|---|---|---|---|
| ADMIN | employee_session | SHA-256 trong employee_sessions | employeeLoginStoresOneSessionWithoutJwt[ADMIN], linkedEmployeeOAuthUsesSession[ADMIN] |
| MANAGER | employee_session | SHA-256 trong employee_sessions | employeeLoginStoresOneSessionWithoutJwt[MANAGER], linkedEmployeeOAuthUsesSession[MANAGER] |
| STAFF | employee_session | SHA-256 trong employee_sessions | employeeLoginStoresOneSessionWithoutJwt[STAFF], linkedEmployeeOAuthUsesSession[STAFF] |
| CLIENT | access_token + refresh_token | Không lưu token | clientLoginUsesStatelessAccessAndRefresh, linkedClientOAuthUsesJwtAndDeletesOldEmployeeSession |

Các tên test trong bảng thuộc `HybridAuth2026_12_24IntegrationTest`. Dấu [role] mô tả invocation
riêng của ParameterizedTest. Cookie không thuộc nhóm đăng nhập được gửi Max-Age=0 để xóa,
không phải cấp thêm credential. JSON login giữ role/email/fullName và không chứa token.

## Thiết kế đã thực hiện

- V4 thêm user.auth_version NOT NULL DEFAULT 0; tạo employee_sessions với identity bigint,
  FK user ON DELETE CASCADE, digest unique, version, ba timestamp có timezone, metadata và hai index.
  Xóa refresh_tokens. V1/V2/V3, schema.sql MySQL cũ và pom.xml không thay đổi.
- User/UserMapper có authVersion. Các query UserRepository dùng UserMapper đều đã SELECT u.*,
  không thiếu cột; query session mới cũng lấy u.* và role_name.
- updatePassword và updateUser khi có password hoặc isActive=0 tăng auth_version trong chính
  câu UPDATE. Password và khóa đồng thời chỉ tăng một lần. Script secure-initial-admin tăng version
  cùng UPDATE mật khẩu; chỉ sửa script, không chạy script production.
- AuthService là nơi duy nhất chọn credential và trả danh sách cookie. Login mật khẩu và OAuth
  đã liên kết dùng cùng signIn; transaction chứa xóa phiên được trình bày và tạo phiên mới.
- EmployeeSessionService dùng SecureRandom 32 byte, base64url, SHA-256; role không nằm trong session.
  Một SELECT join session/user/role kiểm tra active, version và các mốc hết hạn; isEmployee kiểm tra
  role hiện tại. Principal/role/cinema_id lấy từ DB ở mỗi request. last_seen_at chỉ ghi khi cũ hơn
  5 phút; scheduled cleanup chạy mỗi giờ. Clock inject là nguồn thời gian, SQL nhận tham số thời gian.
- JwtService chỉ đọc token khi caller cung cấp TokenType. Bắt buộc typ/ver, subject, expiration;
  không chấp nhận token cũ thiếu claim. Access/refresh chỉ cấp CLIENT; assistant cấp bốn role.
  Kiểm tra cả đúng thời điểm expiration: ở mốc bằng expires_at token đã hết hạn.
- Refresh xác thực typ=refresh, ver, active và nhóm CLIENT hiện tại; chỉ trả access cookie mới.
  Không lưu token/rotation/reuse registry trên server.
- Cookie session dùng cùng Secure/SameSite/Domain hiện có, HttpOnly, Path=/ và Max-Age bằng max.
  Cookie configuration chuyển sang constructor injection qua AuthCookieProperties; không thêm dependency.
- EmployeeSessionAuthFilter trước JwtAuthFilter, rồi RequestRateLimitFilter. Hai filter dùng chung
  AuthenticationPaths và RequestAuthentication. Có employee_session, kể cả rỗng/sai, không thử JWT.
  Giữ STATELESS; không HttpSession/Spring Session/Redis.
- Assistant JWT chỉ qua Bearer; GET và hai POST tính giá/nháp marketing. RBAC vẫn áp dụng tiếp,
  không cấp quyền marketing cho STAFF/CLIENT. Các public POST cũng không vượt giới hạn assistant.
  Public path được dùng chung, nhưng request có Bearer vẫn được kiểm tra loại và giới hạn method.
- AssistantController không đọc credential trình duyệt; AuthService cấp assistant JWT mới cho
  principal hiện tại. JSON sang AI giữ nguyên schema, kể cả trường access_token. Không sửa module AI.
- Có access_token hoặc employee_session thì Bearer không miễn CSRF. Logout xóa đúng phiên được
  trình bày, xóa cả ba cookie, idempotent; session thiết bị khác tiếp tục dùng được.

```mermaid
sequenceDiagram
    participant Browser
    participant Controller as Login / OAuth Controller
    participant Auth as AuthService
    participant Filter as Authentication Filter
    participant DB as Database
    Browser->>Controller: Credentials hoặc OAuth code/state
    Controller->>Auth: User đã xác thực + phiên cũ
    Auth->>DB: Xóa phiên cũ nếu có
    alt ADMIN / MANAGER / STAFF
        Auth->>DB: Lưu session digest + auth_version + mốc thời gian
        Auth-->>Browser: employee_session; xóa access/refresh
    else CLIENT
        Auth-->>Browser: JWT access/refresh; xóa employee_session
    end
    Browser->>Filter: Request tiếp theo
    Filter->>DB: Kiểm tra credential và account/version hiện tại
```

## Kiểm thử đã chạy

Môi trường: Java 25.0.5.1, Spring Boot 3.5.16, Maven Wrapper và PostgreSQL **16.16 thật**.
PostgreSQL được khởi tạo riêng tại localhost:55439 với database tạm UTF-8; không dùng DB đang chạy
ở cổng 5432. OAuth provider response và tác vụ mail/AI/business được mock; phần security chain,
cookie, JDBC account/session và liên kết OAuth của các test mới chạy thật.

| Kiểm tra | Kết quả |
|---|---|
| Baseline trước sửa: Maven test | 309 reported; 304 đạt; 5 bỏ qua; 0 lỗi |
| HybridAuth2026_12_24IntegrationTest | 56 invocation đạt; 0 lỗi/bỏ qua |
| AuthMigrationPostgres2026_12_24Test | 3 test PostgreSQL đạt, gồm từ trống và V3 có user/refresh_tokens/oauth_identity |
| PostgresRepositoryIntegrationTest | 3 test PostgreSQL đạt |
| Toàn backend: Maven clean verify | **363 reported; 361 đạt; 2 bỏ qua; 0 failure/error; BUILD SUCCESS** |
| bash -n secure-initial-admin.sh | Exit 0 |
| git diff --check | Exit 0 |
| Đối chiếu file dở, V1–V3/schema.sql/pom.xml và luật API | Không phát sinh thay đổi ngoài phạm vi |

Lệnh build cuối chạy với `PG_TEST_DB_URL`, `PG_TEST_DB_USERNAME`, `PG_TEST_DB_PASSWORD` trỏ đúng
database tạm và Java 25:

```sh
./mvnw --batch-mode \
  -DargLine="-javaagent:$HOME/.m2/repository/org/mockito/mockito-core/5.17.0/mockito-core-5.17.0.jar" \
  clean verify
```

Hai test bỏ qua có sẵn trong BackendArchitectureTest:

- businessModulesHaveNoDependencyCycles
- businessModulesUseApprovedLayerNames

Nguyên nhân: assumption chưa có package com.cinezo.modules để áp dụng hai rule này. Không bỏ qua
test PostgreSQL nào trong lần cuối. Test/assumption này không bị sửa.

Các test yêu cầu [E] đều dùng ParameterizedTest cho riêng ADMIN, MANAGER, STAFF:
login; session được phép/bị 403; employee access JWT bị 401 qua cả cookie và Bearer;
OAuth linked account nhận session; logout thu hồi một thiết bị. Test Zobot và thu hồi dùng cả
bốn role. Có thêm test chuyển nhóm role, STAFF→MANAGER nhận quyền/branch mới, refresh không rotation,
thiếu typ/ver, sai loại token, expiration/idle/max, touch 5 phút và CSRF khi có session + Bearer.

Thu hồi password/forgot/admin reset/lock-unlock gọi các HTTP endpoint thực tế rồi kiểm tra tất cả
credential cũ mất hiệu lực. Để kiểm chứng access/refresh và session của cùng account/version, fixture
chuyển role giữa hai nhóm trước/sau xác minh: token chỉ được phát khi account thuộc nhóm hợp lệ,
không nới production để cấp access JWT cho employee hoặc session cho CLIENT.

Các lần kiểm tra trung gian có lỗi biên dịch/helper fixture trong quá trình cập nhật; đã sửa và
chạy sạch lại. Database tạm đầu tiên dùng locale C làm lower('Đ') không đổi, khiến một assertion
tìm phim tiếng Việt cũ fail. Đã tạo database UTF-8 đúng locale và chạy lại toàn bộ; không sửa
MovieRepository hoặc assertion tìm kiếm để làm test qua.

Log và bằng chứng: `~/Documents/cinezo-log/2026-12-24-hybrid-auth/`:
`baseline.log`, `hybrid.log`, `full.log`, `full-result.json`, `final-integrity.json`, log Flyway và
bootstrap PostgreSQL. Không thêm log token/cookie/digest vào production; output test lưu riêng được
che credential. Không có thay đổi assertion về quyền nghiệp vụ để bỏ qua kiểm tra.

## Khác biệt, giới hạn và bàn giao

Không có sai khác chức năng so với yêu cầu. Dùng tên SQL chuẩn `timestamp with time zone`
(tương đương timestamptz) để H2/PostgreSQL cùng chạy. Thêm hai helper chung AuthenticationPaths và
RequestAuthentication cùng cookie-properties/Clock configuration để tránh lặp luật và field injection.

Theo mô hình JWT stateless được yêu cầu, logout CLIENT xóa cookie, không vô hiệu hóa riêng một
bản JWT đã sao chép; TTL và auth_version vẫn được kiểm tra. Refresh không quay vòng và không có
reuse detection. Đây là hệ quả kiến trúc mới, đã ghi trong tài liệu tích hợp.

Không đổi các file dở AI/Data, frontend, workflows, báo cáo cũ, các migration đã có hoặc dependency.
Không chạy provider OAuth, mail, AI hoặc production thật. Chưa triển khai migration production;
V4 xóa refresh_tokens và token cũ thiếu typ/ver sẽ buộc đăng nhập lại khi triển khai được duyệt.

Checkpoint: implementation và kiểm tra bắt buộc đã qua; không còn blocker. Bước tiếp là review
diff và tích hợp/triển khai theo workflow người dùng; không tự commit hoặc push.

## Danh sách file thêm/sửa/xóa

### Thêm (14)

- `cinezo-cinema-platform-backend/src/main/java/com/cinezo/repositories/auth/EmployeeSessionRepository.java`
- `cinezo-cinema-platform-backend/src/main/java/com/cinezo/security/AccountRoles.java`
- `cinezo-cinema-platform-backend/src/main/java/com/cinezo/security/AuthClockConfiguration.java`
- `cinezo-cinema-platform-backend/src/main/java/com/cinezo/security/AuthCookieProperties.java`
- `cinezo-cinema-platform-backend/src/main/java/com/cinezo/security/AuthenticationPaths.java`
- `cinezo-cinema-platform-backend/src/main/java/com/cinezo/security/EmployeeSessionAuthFilter.java`
- `cinezo-cinema-platform-backend/src/main/java/com/cinezo/security/RequestAuthentication.java`
- `cinezo-cinema-platform-backend/src/main/java/com/cinezo/service/auth/EmployeeSessionService.java`
- `cinezo-cinema-platform-backend/src/main/resources/db/migration/postgresql/V4__employee_sessions.sql`
- `cinezo-cinema-platform-backend/src/test/java/com/cinezo/security/AuthMigrationPostgres2026_12_24Test.java`
- `cinezo-cinema-platform-backend/src/test/java/com/cinezo/security/HybridAuth2026_12_24IntegrationTest.java`
- `cinezo-cinema-platform-backend/src/test/java/com/cinezo/security/JwtTestClaims.java`
- `cinezo-cinema-platform-backend/src/test/java/com/cinezo/security/TestAuthCookies.java`
- `cinezo-cinema-platform-docs/reports/backend/authentication/2026-12-24-hybrid-login-sessions-jwt.md`

### Sửa (32)

- `cinezo-cinema-platform-backend/.env.example`
- `cinezo-cinema-platform-backend/docs/auth-cookie-integration.md`
- `cinezo-cinema-platform-backend/src/main/java/com/cinezo/controllers/auth/AuthController.java`
- `cinezo-cinema-platform-backend/src/main/java/com/cinezo/controllers/auth/OAuthController.java`
- `cinezo-cinema-platform-backend/src/main/java/com/cinezo/controllers/client/AssistantController.java`
- `cinezo-cinema-platform-backend/src/main/java/com/cinezo/mappers/UserMapper.java`
- `cinezo-cinema-platform-backend/src/main/java/com/cinezo/models/User.java`
- `cinezo-cinema-platform-backend/src/main/java/com/cinezo/repositories/users/UserRepository.java`
- `cinezo-cinema-platform-backend/src/main/java/com/cinezo/security/AuthCookieService.java`
- `cinezo-cinema-platform-backend/src/main/java/com/cinezo/security/CookieLessBearerRequestMatcher.java`
- `cinezo-cinema-platform-backend/src/main/java/com/cinezo/security/JwtAuthFilter.java`
- `cinezo-cinema-platform-backend/src/main/java/com/cinezo/security/JwtService.java`
- `cinezo-cinema-platform-backend/src/main/java/com/cinezo/security/SecurityConfig.java`
- `cinezo-cinema-platform-backend/src/main/java/com/cinezo/service/assistant/AssistantService.java`
- `cinezo-cinema-platform-backend/src/main/java/com/cinezo/service/auth/AuthService.java`
- `cinezo-cinema-platform-backend/src/main/resources/application.yml`
- `cinezo-cinema-platform-backend/src/test/java/com/cinezo/architecture/CleanCodeArchitectureTest.java`
- `cinezo-cinema-platform-backend/src/test/java/com/cinezo/controllers/admin/BookingAdminAssistantControllerTest.java`
- `cinezo-cinema-platform-backend/src/test/java/com/cinezo/controllers/admin/BusinessReports2026_12_23ControllerTest.java`
- `cinezo-cinema-platform-backend/src/test/java/com/cinezo/controllers/admin/DashboardControllerTest.java`
- `cinezo-cinema-platform-backend/src/test/java/com/cinezo/controllers/auth/OAuthControllerTest.java`
- `cinezo-cinema-platform-backend/src/test/java/com/cinezo/controllers/client/AppInfo2026_12_18ControllerTest.java`
- `cinezo-cinema-platform-backend/src/test/java/com/cinezo/controllers/client/AssistantControllerTest.java`
- `cinezo-cinema-platform-backend/src/test/java/com/cinezo/repositories/PostgresRepositoryIntegrationTest.java`
- `cinezo-cinema-platform-backend/src/test/java/com/cinezo/security/AuthCookieServiceTest.java`
- `cinezo-cinema-platform-backend/src/test/java/com/cinezo/security/AuthRbacRegressionTest.java`
- `cinezo-cinema-platform-backend/src/test/java/com/cinezo/security/CookieLessBearerCsrfTest.java`
- `cinezo-cinema-platform-backend/src/test/java/com/cinezo/security/Phase06CookieAuthIntegrationTest.java`
- `cinezo-cinema-platform-backend/src/test/java/com/cinezo/security/ProductionExposure2026_12_23Test.java`
- `cinezo-cinema-platform-backend/src/test/java/com/cinezo/security/RbacHttpIntegrationTest.java`
- `cinezo-cinema-platform-backend/src/test/resources/schema-test.sql`
- `cinezo-cinema-platform-devops/deploy/2026-12-18-secure-initial-admin.sh`

### Xóa (5)

- `cinezo-cinema-platform-backend/src/main/java/com/cinezo/mappers/RefreshTokenMapper.java`
- `cinezo-cinema-platform-backend/src/main/java/com/cinezo/models/RefreshToken.java`
- `cinezo-cinema-platform-backend/src/main/java/com/cinezo/repositories/auth/RefreshTokenRepository.java`
- `cinezo-cinema-platform-backend/src/main/java/com/cinezo/service/auth/RefreshTokenService.java`
- `cinezo-cinema-platform-backend/src/test/java/com/cinezo/service/RefreshTokenServiceTest.java`


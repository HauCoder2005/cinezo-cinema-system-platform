# Tích hợp đăng nhập: employee session và customer JWT

Database có bốn role `ADMIN`, `MANAGER`, `STAFF`, `CLIENT`. `AccountRoles` là nơi duy nhất định nghĩa
hai nhóm chọn credential: employee gồm ADMIN/MANAGER/STAFF; customer chỉ gồm CLIENT. Employee không
phải role mới. Quyền từng API và phạm vi rạp giữ nguyên trong SecurityConfig và business services.

| Role | Cookie sau login/OAuth | Nơi lưu credential phía server | Thời hạn mặc định |
|---|---|---|---|
| ADMIN | employee_session | SHA-256 trong employee_sessions | Idle 30 phút, tối đa 8 giờ |
| MANAGER | employee_session | SHA-256 trong employee_sessions | Idle 30 phút, tối đa 8 giờ |
| STAFF | employee_session | SHA-256 trong employee_sessions | Idle 30 phút, tối đa 8 giờ |
| CLIENT | access_token + refresh_token | Không lưu token | Access 15 phút; refresh 7 ngày |

Cookie credential đều HttpOnly. `employee_session` có Path=/; `access_token` và `refresh_token`
giữ Path theo cấu hình hiện có (mặc định `/` và `/api/auth`). Secure/SameSite/Domain áp dụng chung
qua `app.auth.cookie`. Max-Age employee bằng thời hạn tối đa, nhưng server vẫn kiểm tra idle.

## Luồng đăng nhập và đăng xuất

`AuthController.login` xác thực mật khẩu rồi gọi `AuthService.signIn`; OAuth callback xác minh
provider/state, tìm tài khoản đã liên kết hoặc tạo CLIENT rồi cũng gọi `signIn`.
Service duy nhất này trả danh sách cookie:

- Employee: tạo session ngẫu nhiên 32 byte base64url, lưu digest cùng auth_version; đặt
  employee_session và xóa access_token/refresh_token.
- Customer: cấp JWT access/refresh, đặt hai cookie này và xóa employee_session.
- Nếu request có employee_session cũ, session đó được xóa cùng transaction khi đăng nhập thành công,
  kể cả khi tài khoản mới là CLIENT. Các thiết bị khác giữ phiên riêng.
- Role null/lạ và tài khoản khóa bị từ chối. JSON login giữ role/email/fullName, không chứa token.

`POST /api/auth/logout` xóa session được trình bày, xóa cả ba cookie, trả 200 khi gọi lại.
JWT CLIENT không có danh sách thu hồi riêng: logout xóa cookie trình duyệt; bản token đã được sao chép
vẫn chịu TTL/auth_version. Đổi mật khẩu hoặc khóa tài khoản thu hồi tất cả credential cũ.

## Request, CSRF và refresh

Giữ `SessionCreationPolicy.STATELESS`: không dùng HttpSession, Spring Session hay Redis.
Đây là session ứng dụng qua JDBC, không phải session servlet.

```mermaid
flowchart TD
    Request[Request] --> Present{Có employee_session?}
    Present -->|Có| Session[EmployeeSessionAuthFilter: một SELECT join session/user/role]
    Session --> Valid{Chưa hết hạn/idle; active; version khớp; employee?}
    Valid -->|Có| Principal[Principal và authorities từ DB hiện tại]
    Valid -->|Không| Anonymous[Chưa đăng nhập; không thử JWT]
    Present -->|Không| JWT[JwtAuthFilter: kiểm chữ ký, typ, ver, active và role DB]
    JWT --> Principal
    Principal --> Rate[RequestRateLimitFilter]
    Rate --> Permission[SecurityConfig và quyền nghiệp vụ hiện có]
```

Có employee_session, kể cả giá trị rỗng hoặc sai, thì không chuyển sang Bearer/access JWT.
Access JWT chỉ dùng cho CLIENT. Refresh JWT không xác thực API và access JWT không dùng để refresh.
`POST /api/auth/refresh` yêu cầu refresh_token cookie hợp lệ, typ=refresh, version khớp, active,
role hiện tại vẫn là CLIENT. Thành công chỉ đặt access_token mới, giữ refresh cũ với ngày hết hạn
ban đầu; mọi refresh sai trả 401. Token cũ thiếu typ/ver bị từ chối, cần đăng nhập lại.

Browser vẫn gửi `credentials: 'include'`/`withCredentials: true`. Lấy CSRF qua `GET /api/auth/csrf`,
gửi cookie XSRF-TOKEN và header X-XSRF-TOKEN cho request thay đổi dữ liệu, gồm login/logout/refresh.
Bearer-only request được miễn CSRF như trước; có access_token hoặc employee_session thì vẫn cần CSRF,
dù request đồng thời có Bearer hoặc giá trị cookie rỗng. Ngoại lệ callback thanh toán giữ nguyên.

## Thu hồi và phiên employee

`user.auth_version` tăng trong cùng câu UPDATE khi đổi/reset password hoặc đặt is_active=0.
Mở khóa không hạ version. Access, refresh, assistant JWT và session cũ đều mất hiệu lực.
Role/cinema_id luôn lấy lại từ DB; đổi STAFF→MANAGER có quyền mới ngay trên cùng session.
CLIENT đổi sang employee không dùng được JWT access/refresh cũ; employee đổi sang CLIENT không
còn dùng được session cũ.

Session lưu created_at/last_seen_at/expires_at có timezone. Thời gian JWT và session lấy từ Clock
inject; repository nhận mốc thời gian bằng tham số SQL. last_seen_at chỉ cập nhật khi cũ hơn 5 phút.
Scheduled cleanup mỗi giờ xóa session hết hạn tối đa hoặc quá idle.

## Zobot và assistant JWT

AssistantController không chuyển credential trình duyệt sang AI. Backend cấp JWT typ=assistant,
ver=current auth_version, mặc định 5 phút, cho user đang đăng nhập thuộc cả bốn role. JSON gửi AI
vẫn giữ tên trường access_token và các trường agent/role/branch_id/display_name/user_id_present/messages.

Assistant JWT chỉ xác thực qua Authorization: Bearer; không xác thực qua cookie. Nó chỉ cho phép GET,
POST /api/bookings/calculate và POST /api/admin/marketing/drafts. RBAC/phạm vi rạp vẫn áp dụng sau
xác thực: STAFF/CLIENT không được dùng API marketing chỉ dành cho ADMIN/MANAGER. Các write khác,
kể cả public POST, bị từ chối khi dùng assistant Bearer.

## Cấu hình và nâng cấp

| Biến | Mặc định |
|---|---|
| JWT_ACCESS_EXPIRATION | 900000 ms |
| JWT_REFRESH_EXPIRATION | 604800000 ms |
| JWT_ASSISTANT_EXPIRATION | 300000 ms |
| APP_EMPLOYEE_SESSION_IDLE | PT30M |
| APP_EMPLOYEE_SESSION_MAX | PT8H |

Migration `V4__employee_sessions.sql` thêm auth_version/employee_sessions và xóa refresh_tokens.
V1/V2/V3 và schema.sql MySQL cũ không thay đổi. Refresh token dạng opaque cũ không còn được chấp nhận;
các tài khoản cần đăng nhập lại sau khi nâng cấp. Chỉ áp dụng migration theo quy trình triển khai
được duyệt; các test PostgreSQL trong thay đổi này chạy trên database tạm riêng.

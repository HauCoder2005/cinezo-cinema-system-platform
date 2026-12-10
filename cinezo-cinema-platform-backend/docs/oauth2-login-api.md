# API đăng nhập OAuth 2.0: Google và Facebook

## Luồng hiện tại

Backend hiện cấp JWT và refresh token trong cookie HttpOnly. OAuth dùng authorization code phía server, sau đó cấp đúng hai cookie đăng nhập hiện có. `state` ngẫu nhiên 256 bit được lưu trong cookie HttpOnly, SameSite=Lax, thời hạn 5 phút và được kiểm tra trước khi đổi code. Code, access token nhà cung cấp và client secret không trả về frontend.

| API | Mục đích |
|---|---|
| `GET /api/auth/oauth2/providers` | Trả `{"google":true/false,"facebook":true/false}` theo cấu hình. |
| `GET /api/auth/oauth2/google/start` | Đặt state cookie và chuyển hướng đến Google. |
| `GET /api/auth/oauth2/facebook/start` | Đặt state cookie và chuyển hướng đến Facebook. |
| `GET /api/auth/oauth2/{provider}/callback` | Provider gọi lại; backend xác minh state, đổi code, tìm/tạo tài khoản CLIENT rồi chuyển về frontend. |

Frontend bắt đầu bằng **điều hướng trình duyệt** đến endpoint `/start` trên backend. Sau callback thành công, trình duyệt trở về `/home`; `AuthProvider` hiện có gọi `/api/users/me` để nạp người dùng. Lỗi quay về `/login?oauth_error=access_denied|account_exists|invalid_account|provider_error`.

## Cấu hình môi trường backend

| Biến | Nội dung |
|---|---|
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | OAuth Web Application tại Google Cloud Console. |
| `FACEBOOK_CLIENT_ID`, `FACEBOOK_CLIENT_SECRET` | App ID và App Secret tại Meta for Developers. |
| `FACEBOOK_GRAPH_VERSION` | Phiên bản Graph API, mặc định `v27.0`. |
| `OAUTH_BACKEND_BASE_URL` | Origin backend mà trình duyệt mở, ví dụ `http://localhost:18080` ở Docker local. |
| `OAUTH_FRONTEND_BASE_URL` | Origin frontend, ví dụ `http://localhost:3000`. |

Các key đã có trong `.env.example` và `.env` của backend lẫn DevOps. Khi chạy bằng Docker Compose, điền key ở **`cinezo-cinema-platform-devops/.env`**; file `.env` của backend chỉ dùng khi chạy ứng dụng trực tiếp qua shell/IDE. Compose đã chuyển các key OAuth vào container. Đổi `BACKEND_HOST_PORT` thì cập nhật `OAUTH_BACKEND_BASE_URL` tương ứng.

Đăng ký **đúng** các redirect URI sau tại provider:

```text
<OAUTH_BACKEND_BASE_URL>/api/auth/oauth2/google/callback
<OAUTH_BACKEND_BASE_URL>/api/auth/oauth2/facebook/callback
```

Không có client ID/secret thì `/providers` trả `false` và `/start` trả 503. Không ghi secret vào source hoặc query string frontend. Ở production dùng HTTPS và cấu hình cookie `Secure`/domain phù hợp với frontend hiện có.

## Danh tính và giới hạn

- Flyway `V3__oauth_identity.sql` lưu cặp `(provider, provider_subject)` duy nhất, gắn với `user`. Tài khoản mới nhận role `CLIENT` theo tên role trong DB và mật khẩu ngẫu nhiên không được phát ra.
- Tài khoản đã tồn tại cùng email **không được tự động liên kết**, kể cả email nhân viên. Người dùng tiếp tục đăng nhập bằng phương thức hiện có; API liên kết tài khoản có xác nhận riêng chưa thuộc thay đổi này.
- Facebook có thể không trả email nếu người dùng không cấp quyền `email` hoặc tài khoản không có email; trường hợp này bị từ chối. Google yêu cầu `email_verified=true`.
- Chưa kiểm thử đăng nhập thực với Google/Facebook vì repository không chứa client credentials. Đã kiểm thử callback/state và ràng buộc danh tính bằng unit test, migration bằng transaction rollback trên PostgreSQL.

Tài liệu provider: [Google OAuth web server](https://developers.google.com/identity/protocols/oauth2/web-server), [Google OpenID Connect userinfo](https://developers.google.com/identity/openid-connect/openid-connect), [Meta Facebook Login](https://developers.facebook.com/docs/facebook-login/), [Meta Graph API](https://developers.facebook.com/docs/graph-api/get-started/).

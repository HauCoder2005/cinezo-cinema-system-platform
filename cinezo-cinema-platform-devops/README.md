# Cinezo local Docker stack

Stack này chạy backend hiện tại với PostgreSQL và có profile monitoring. Đây là môi trường phát triển trên máy cá nhân; sơ đồ kiến trúc mục tiêu còn mô tả MySQL, Redis, Nginx và Spring Session JDBC.

## Khởi chạy

1. Sao chép `.env.example` thành `.env` trong thư mục này và thay toàn bộ mật khẩu/khóa mẫu. `JWT_SECRET` cần là chuỗi bí mật đủ dài.
2. Chạy từ `cinezo-cinema-platform-devops/`:

   ```bash
   docker compose --profile monitoring up --build -d
   ```

3. Kiểm tra `docker compose --profile monitoring ps`. Backend ở `http://localhost:8080`; Prometheus ở `http://localhost:9090/targets`; Grafana ở `http://localhost:3002` với tài khoản từ `.env`. Dashboard `Cinezo Backend` được nạp tự động.

Nếu cổng host đã được dùng, đổi `BACKEND_HOST_PORT`, `PROMETHEUS_HOST_PORT` hoặc `GRAFANA_HOST_PORT` trong `.env`; các cổng nội bộ container không đổi. Khi đổi `BACKEND_HOST_PORT`, cập nhật `NEXT_PUBLIC_API_BASE_URL` và `NEXT_PUBLIC_IMAGE_URL` trong `.env` của frontend sang cùng cổng host, rồi khởi động lại Next.js để nạp biến môi trường mới.

Để bật đăng nhập Google/Facebook, điền `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` hoặc `FACEBOOK_CLIENT_ID`/`FACEBOOK_CLIENT_SECRET` trong `.env` DevOps. `OAUTH_BACKEND_BASE_URL` phải dùng cổng host trong `BACKEND_HOST_PORT`; `OAUTH_FRONTEND_BASE_URL` trỏ đến frontend. Compose chuyển các biến này vào backend. Đăng ký callback URL tại nhà cung cấp theo [hướng dẫn OAuth](../cinezo-cinema-platform-backend/docs/oauth2-login-api.md), rồi tạo lại container backend để nhận môi trường mới. Khi các key còn trống, API OAuth báo nhà cung cấp chưa được cấu hình.

Không bật profile monitoring thì chỉ chạy backend và PostgreSQL: `docker compose up --build -d`. Dừng bằng `docker compose --profile monitoring down`; lệnh này giữ nguyên các volume dữ liệu. Không dùng `down -v` nếu muốn giữ database, uploads và metrics.

Để chỉ khởi động backend và PostgreSQL, chạy **trong thư mục DevOps**: `docker compose up -d --build backend`. Nếu đứng ở thư mục backend, Compose sẽ không tìm thấy `compose.yaml`; file `.env` của backend dành cho ứng dụng/IDE và không thay thế `.env` của DevOps.

## Cinezo Assistant (AI service trên host)

AI service cần GPU nên chạy trực tiếp trên host, không nằm trong Compose. Backend gọi nó qua `host.docker.internal`
(Compose ánh xạ tên này tới gateway `docker0` bằng `host-gateway`).

1. Thêm `CINEZO_ASSISTANT_INTERNAL_TOKEN` vào `.env` DevOps: `openssl rand -hex 32`.
2. Tạo lại backend để nhận code và biến môi trường mới: `docker compose up -d --build backend`.
3. Chạy AI service trên host, bind vào IP của `docker0` (thường là `172.17.0.1`, kiểm bằng
   `ip -4 addr show docker0`) để container gọi được mà không mở ra mạng LAN, dùng cùng token với `.env`.
   Chi tiết lệnh ở `cinezo-cinema-platform-ai/docs/2026-12-15-assistant-service.md`.

AI service gọi ngược backend qua `http://127.0.0.1:8080` (cổng publish của backend), là giá trị mặc định.

## Ranh giới mạng và dữ liệu

- PostgreSQL và Actuator `:8081` không publish ra host. Prometheus truy cập Actuator qua mạng Docker `monitoring`; Prometheus/Grafana chỉ bind vào `127.0.0.1` của host.
- Cổng ứng dụng backend chỉ bind `127.0.0.1` trên cổng host được cấu hình bằng `BACKEND_HOST_PORT` (mặc định `8080`). Muốn công khai cần gateway HTTPS, cấu hình CORS/cookie, secret management và review bảo mật riêng.
- `postgres_data`, `backend_uploads`, `prometheus_data` và `grafana_data` là volume bền vững, không phải backup.
- Profile `dev,postgres` bật Flyway PostgreSQL. Migration V2 hiện tạo tài khoản quản trị với mật khẩu khởi tạo cố định; phải đổi mật khẩu trước khi dùng database này ngoài máy cá nhân. Không sửa migration đã áp dụng để thay đổi hành vi đó.

## Health và metrics

Backend mở `/actuator/health/liveness`, `/actuator/health/readiness` và `/actuator/prometheus` trên cổng quản trị `8081` trong mạng Docker. Liveness không phụ thuộc database; readiness gồm database. Prometheus scrape 15 giây/lần. Grafana hiển thị HTTP request, lỗi 5xx, JVM heap và Hikari connections. Các metric nghiệp vụ booking/payment vẫn cần instrument khi có định nghĩa SLO và business rule được chốt.

## Production Oracle ARM64

Runbook: [docs/2026-12-18-oracle-deploy.md](docs/2026-12-18-oracle-deploy.md).
CI/CD: [docs/2026-12-18-cicd.md](docs/2026-12-18-cicd.md).
Compose production dùng `compose.prod.yaml`, tách khỏi cấu hình local; AI chạy trên Modal.
Lớp public dùng Tailscale Funnel, URL từ `PUBLIC_BASE_URL`; không cần domain riêng hoặc publish port host.

# Tích hợp Docker và monitoring cho backend

**Ngày:** 2026-12-06 · **Agent:** Codex · **Nhánh:** `main` · **Trạng thái:** `READY_FOR_REVIEW`

## Đối chiếu kiến trúc và source

Đọc Draw.io các trang `1. System Overview`, `2. Core System Architecture`, `21. Deployment Architecture`, `22. Observability & Testing` cùng nội dung PDF tương ứng. Kiến trúc mục tiêu yêu cầu backend Spring Boot Java 25, Actuator trên cổng nội bộ `8081`, Prometheus scrape và Grafana dashboard, Docker Compose phân profile. Trước thay đổi, `pom.xml` chưa có Actuator/Micrometer Prometheus; source không có cấu hình management; thư mục DevOps chưa có file triển khai.

Backend hiện dùng PostgreSQL profile với Flyway `V1`/`V2` và JDBC repositories; tài liệu `postgresql-repository-remediation.md` ghi nhiều truy vấn đã được chuyển sang PostgreSQL. Điều này khác sơ đồ mục tiêu MySQL 8.4. Stack Docker mới dùng PostgreSQL để bám source hiện tại; không xem đó là quyết định thay thế kiến trúc mục tiêu.

```mermaid
flowchart LR
    Browser -->|localhost:8080| Backend[Backend Spring Boot]
    Backend -->|JDBC| PostgreSQL[(PostgreSQL 16)]
    Prometheus -->|scrape :8081| Backend
    Grafana -->|query| Prometheus
```

## Thay đổi

- Thêm Spring Boot Actuator và Micrometer Prometheus registry, chỉ expose `health` và `prometheus`; bật liveness/readiness, readiness kiểm tra database. Cổng management mặc định `8081` tách khỏi cổng API `8080`.
- Cập nhật security để health/metrics được truy cập trong mạng monitoring mà không gọi JWT filter vào database. Không expose endpoint nhạy cảm như `env`, `beans` hoặc `heapdump`.
- Dockerfile nhiều stage dùng Java 25, tách layer Spring Boot, chạy UID không phải root; `.dockerignore` loại trừ `.env`, uploads, build output và IDE files.
- Compose có PostgreSQL, backend, profile `monitoring` cho Prometheus/Grafana; database và Actuator không mở cổng host, các cổng xem local chỉ bind `127.0.0.1`. Grafana được provision datasource và dashboard cơ bản.
- Cổng host backend, Prometheus và Grafana có biến override để kiểm thử song song khi cổng mặc định đã được sử dụng.
- Thêm `ActuatorMonitoringTest` kiểm tra hai probe và Prometheus trên management port riêng bằng HTTP thật. Test bật metrics export riêng vì Spring Boot tắt metrics export mặc định trong test context.

## Kiểm chứng

| Kiểm tra | Kết quả |
|---|---|
| `mvn -q -DskipTests package` | PASS; lần đầu trong sandbox bị chặn ghi Maven cache, chạy lại với quyền ghi đã PASS |
| `docker compose --env-file .env.example --profile monitoring config --quiet` | PASS sau khi thêm dashboard |
| `docker compose --env-file .env.example build backend` | PASS, image `cinezo-backend:latest` |
| `docker run --rm --entrypoint sh cinezo-backend:latest -c 'test -f application.jar && id -u && java -version'` | PASS, có JAR; UID `10001`, Temurin 25 |
| `promtool check config` qua image `prom/prometheus:v3.15.1` | PASS |
| Grafana image `grafana/grafana:12.4.16` và dashboard JSON | Image pull PASS; dashboard JSON parse PASS |
| `ActuatorMonitoringTest` | PASS; health/metrics HTTP và nhãn `application` |
| Actuator + context + RBAC regression | 11 test PASS, 0 FAIL/ERROR; dùng H2 riêng cho Actuator test để tránh va chạm schema của context test cũ |
| Chạy toàn stack trên project Docker cô lập | PASS: PostgreSQL healthy, Flyway V1/V2 chạy, backend và monitoring containers khởi động; backend HTTP 200 trên cổng thay thế `18080` |
| Prometheus scrape | PASS: target `cinezo-backend` chuyển từ `down` lúc backend chưa sẵn sàng sang `up`; truy vấn `up{job="cinezo-backend"}` trả `1` |
| Grafana provision | PASS: API tìm thấy dashboard `Cinezo Backend` |

Stack thử nghiệm dùng project `cinezo-monitor-smoke` và mật khẩu ngẫu nhiên trong file tạm. Sau khi kiểm chứng đã chạy `down -v`, xóa đúng container/network/volume thử nghiệm và file mật khẩu tạm. Không động tới tiến trình ứng dụng sẵn có trên cổng host `8080`.

## Phần còn thiếu so với kiến trúc mục tiêu

| Mức | Chênh lệch | Phạm vi tiếp theo |
|---|---|---|
| P0 trước khi public | PostgreSQL V2 tạo admin với mật khẩu mặc định; Compose chỉ bind localhost | Quy trình bootstrap/rotate tài khoản quản trị; không sửa V2 đã áp dụng |
| P1 | JWT stateless hiện hành khác Spring Session JDBC của sơ đồ; MySQL target khác PostgreSQL runtime | Quyết định migration kiến trúc và test tương thích theo feature |
| P2 | Chưa có gateway HTTPS, container frontend, Redis, WebSocket, outbox và metrics nghiệp vụ | Triển khai riêng sau khi contract và business rule được chốt |
| P3 | Chưa có cảnh báo SLO, k6 và backup/restore | Định nghĩa SLO, runbook và kiểm thử vận hành |

Working tree vẫn có đợt di chuyển repository lớn chưa commit; không stage, commit, push hoặc thay đổi Git state trong nhiệm vụ này.

## Sửa lỗi khởi động Docker backend

Người dùng chạy `docker compose up -d --build backend` từ thư mục backend, nơi `.env` chứa dòng Spring `${APP_UPLOAD_DIR:${user.dir}/uploads}`. Compose đọc `.env` trước khi báo thiếu compose file và không hiểu biểu thức Spring này. Đã xóa năm dòng Spring property đặt nhầm khỏi `.env.example` và file `.env` local (giữ nguyên các entry bí mật khác); hai giới hạn multipart và Tomcat được đặt trong `application.yml`, còn `app.upload.*` đã có trong YAML trước đó.

Thư mục đúng là `cinezo-cinema-platform-devops/`. File `.env` của DevOps đã có; do host `8080` đang được dùng, đặt `BACKEND_HOST_PORT=18080` và cập nhật `VNPAY_RETURN_URL` local cùng cổng. Chạy `docker compose up -d --build backend` tại đó: image build PASS; PostgreSQL healthy; Flyway V1/V2 chạy; backend trả HTTP 200 tại `http://127.0.0.1:18080/api/auth/csrf`; Prometheus target `cinezo-backend` báo `up`. Stack chính được giữ chạy theo yêu cầu, không xóa volume.

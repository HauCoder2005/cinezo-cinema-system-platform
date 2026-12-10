<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="images/cinezo-brand-kit/logo/cinezo-logo-dark-bg.svg">
    <img src="images/cinezo-brand-kit/logo/cinezo-logo-light-bg.svg" alt="Cinezo" width="320">
  </picture>
</p>

<h1 align="center">Cinezo</h1>

<p align="center">
  Nền tảng đặt vé xem phim và quản lý chuỗi rạp: website khách hàng, bán vé tại quầy và dashboard vận hành theo chi nhánh.
</p>

<p align="center">
  <sub><b>Core Platform</b></sub><br>
  <img src="https://img.shields.io/badge/Java-25-ED8B00?logo=openjdk&logoColor=white" alt="Java 25">
  <img src="https://img.shields.io/badge/Spring%20Boot-3.5.16-6DB33F?logo=springboot&logoColor=white" alt="Spring Boot 3.5.16">
  <img src="https://img.shields.io/badge/Spring%20Security-JWT-6DB33F?logo=springsecurity&logoColor=white" alt="Spring Security JWT">
  <img src="https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white" alt="PostgreSQL 16">
  <img src="https://img.shields.io/badge/Flyway-migration-CC0200?logo=flyway&logoColor=white" alt="Flyway migration">
  <img src="https://img.shields.io/badge/Swagger-OpenAPI-85EA2D?logo=swagger&logoColor=black" alt="Swagger OpenAPI">
  <img src="https://img.shields.io/badge/Maven-wrapper-C71A36?logo=apachemaven&logoColor=white" alt="Maven wrapper">
</p>

<p align="center">
  <sub><b>Frontend</b></sub><br>
  <img src="https://img.shields.io/badge/Next.js-16.2-000000?logo=nextdotjs&logoColor=white" alt="Next.js 16.2">
  <img src="https://img.shields.io/badge/React-19.2-61DAFB?logo=react&logoColor=black" alt="React 19.2">
  <img src="https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white" alt="TypeScript 5.9">
  <img src="https://img.shields.io/badge/MUI-7-007FFF?logo=mui&logoColor=white" alt="MUI 7">
  <img src="https://img.shields.io/badge/Tailwind%20CSS-4-06B6D4?logo=tailwindcss&logoColor=white" alt="Tailwind CSS 4">
  <img src="https://img.shields.io/badge/Redux%20Toolkit-2-764ABC?logo=redux&logoColor=white" alt="Redux Toolkit 2">
  <img src="https://img.shields.io/badge/TanStack%20Query-5-FF4154?logo=reactquery&logoColor=white" alt="TanStack Query 5">
</p>

<p align="center">
  <sub><b>Data Engineering</b></sub><br>
  <img src="https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white" alt="Python 3.12">
  <img src="https://img.shields.io/badge/uv-package%20manager-DE5FE9?logo=uv&logoColor=white" alt="uv package manager">
  <img src="https://img.shields.io/badge/Pandas-EDA-150458?logo=pandas&logoColor=white" alt="Pandas EDA">
  <img src="https://img.shields.io/badge/Apache%20Parquet-storage-50ABF1?logo=apacheparquet&logoColor=white" alt="Apache Parquet storage">
  <img src="https://img.shields.io/badge/DVC-dataset%20versioning-13ADC7?logo=dvc&logoColor=white" alt="DVC dataset versioning">
  <img src="https://img.shields.io/badge/Pydantic-contracts-E92063?logo=pydantic&logoColor=white" alt="Pydantic contracts">
  <img src="https://img.shields.io/badge/Jupyter-papermill-F37626?logo=jupyter&logoColor=white" alt="Jupyter papermill">
</p>

<p align="center">
  <sub><b>AI / LLM</b></sub><br>
  <img src="https://img.shields.io/badge/Qwen-3.5%20function%20calling-615CED?logo=alibabacloud&logoColor=white" alt="Qwen 3.5 function calling">
  <img src="https://img.shields.io/badge/Hugging%20Face-datasets%20%7C%20tokenizer-FFD21E?logo=huggingface&logoColor=black" alt="Hugging Face datasets | tokenizer">
  <img src="https://img.shields.io/badge/xLAM-60k%20dataset-00A1E0?logo=salesforce&logoColor=white" alt="xLAM 60k dataset">
  <img src="https://img.shields.io/badge/Ollama-planned-000000?logo=ollama&logoColor=white" alt="Ollama planned">
</p>

<p align="center">
  <sub><b>DevOps & Quality</b></sub><br>
  <img src="https://img.shields.io/badge/License-MIT-yellow" alt="License MIT">
  <img src="https://img.shields.io/badge/Docker%20Compose-local-2496ED?logo=docker&logoColor=white" alt="Docker Compose local">
  <img src="https://img.shields.io/badge/Prometheus-metrics-E6522C?logo=prometheus&logoColor=white" alt="Prometheus metrics">
  <img src="https://img.shields.io/badge/Grafana-dashboards-F46800?logo=grafana&logoColor=white" alt="Grafana dashboards">
  <img src="https://img.shields.io/badge/Ruff-lint-D7FF64?logo=ruff&logoColor=black" alt="Ruff lint">
  <img src="https://img.shields.io/badge/mypy-strict-2A6DB2?logo=python&logoColor=white" alt="mypy strict">
  <img src="https://img.shields.io/badge/pytest-tests-0A9EDC?logo=pytest&logoColor=white" alt="pytest tests">
</p>

## Giới thiệu

Cinezo phân quyền theo **4 role** (bảng `role`) và chia nhân viên theo **6 vị trí** (cột `users.position`).

| Role | Ai dùng | Phạm vi truy cập |
|---|---|---|
| `CLIENT` | Khách hàng | Tìm phim, chọn suất chiếu và ghế, thanh toán online, xem lại vé, đánh giá phim |
| `STAFF` | Nhân viên rạp | Bán vé tại quầy, in và tra cứu vé, xem phim / rạp / phòng / combo, xem và đăng ký lịch làm việc, đổi ca |
| `MANAGER` | Quản lý chi nhánh | Toàn bộ quyền của `STAFF`, cộng quản lý phim, rạp, phòng, suất chiếu, giá, combo, voucher, nhân sự và dashboard doanh thu; **chỉ trong chi nhánh được gán** (`users.cinema_id`) |
| `ADMIN` | Quản trị hệ thống | Toàn quyền trên mọi chi nhánh |

Vị trí công việc của nhân viên (`STAFF` / `MANAGER`), dùng cho xếp ca và quản lý nhân sự:

| Vị trí (`position`) | Công việc |
|---|---|
| `MANAGER` | Quản lý vận hành chi nhánh |
| `TICKET_SELLER` | Bán vé, combo tại quầy (POS) |
| `TICKET_CHECKER` | Soát vé tại cửa phòng chiếu |
| `CLEANER` | Vệ sinh phòng chiếu và khu vực chung |
| `SECURITY` | Bảo vệ, giữ trật tự |
| `TECHNICIAN` | Kỹ thuật máy chiếu, âm thanh, thiết bị |

Khách hàng có `position = NULL`. `SecurityConfig` cấp quyền API theo **role**; `position` dùng để xếp ca và quản lý hồ sơ nhân viên.

Repository là một monorepo gồm backend Spring Boot, frontend Next.js, môi trường Docker cục bộ và hai module Python cho dữ liệu và AI.

## Tính năng

### Đã triển khai

Danh sách dưới đây đối chiếu với controller trong `cinezo-cinema-platform-backend/src/main/java/com/cinezo/controllers` và route trong `cinezo-cinema-platform-frontend/src/app`.

**Khách hàng**

- Đăng ký bằng OTP qua email, đăng nhập, làm mới phiên, quên và đổi mật khẩu (`/api/auth`).
- Đăng nhập Google / Facebook qua OAuth2 khi đã cấu hình client ID (`/api/auth/oauth2`).
- Xem danh sách phim theo tên, thể loại, trạng thái; chi tiết phim và phim liên quan (`/api/public/movies`).
- Xem rạp, suất chiếu theo rạp và ngày, sơ đồ ghế theo suất (`/api/public/cinemas`, `/api/showtimes/public`, `/api/showtimes/{id}/seats`).
- Giữ và nhả ghế, tính giá tạm tính gồm ghế, combo, sản phẩm và voucher, tạo booking (`/api/booking`, `/api/bookings`).
- Thanh toán **VNPay** và **MoMo**: tạo URL thanh toán, thanh toán lại, xử lý return URL và IPN (`/api/payment`).
- Vé của tôi và chi tiết vé (`/api/users/me/bookings`), trang kết quả thanh toán.
- Đánh giá và bình luận phim, xem điểm trung bình (`/api/client/reviews`).
- Tin tức, banner, kiểm tra voucher, thông báo trong ứng dụng.

**Nhân viên quầy và quản trị**

- Phim: tạo, sửa, xóa (`/api/movies`); kiểm duyệt đánh giá phim (ẩn / hiện).
- Rạp, phòng chiếu và sơ đồ ghế; kích hoạt / tạm dừng rạp, phòng.
- Xếp lịch suất chiếu: tạo, dời, hủy suất (`/api/admin/showtime-scheduler`).
- Điều chỉnh giá theo điều kiện (`/api/admin/price-adjustments`), combo và sản phẩm bán kèm.
- Bán vé tại quầy (walk-in) và in vé; dữ liệu in gồm chuỗi QR mã booking / mã vé / ghế (`/api/admin/bookings/walk-in`, `/api/tickets/print`).
- Hóa đơn và tra cứu booking theo mã; dashboard báo cáo doanh thu (`/api/admin/dashboard`).
- Người dùng và nhân viên: khóa / mở khóa tài khoản, vị trí làm việc.
- Ca làm, lịch làm việc, cửa sổ đăng ký ca và yêu cầu đổi ca (`/api/staff`).
- Banner và bài viết tin tức.

**Vận hành**

- Health check liveness / readiness và metrics Prometheus qua Spring Boot Actuator (cổng quản trị `8081`).
- Profile Docker Compose `monitoring` chạy Prometheus và Grafana với dashboard backend nạp sẵn.
- OpenAPI / Swagger UI tại `/api/v2/cinezo/swagger`.

### Đang phát triển / mục tiêu

| Hạng mục | Trạng thái thực tế |
|---|---|
| Quản lý voucher (admin) | Frontend có trang `admin/vouchers` gọi `/api/vouchers` và `/api/public/vouchers`; backend mới có `/api/vouchers/check` và `/api/vouchers/offers`, chưa có API CRUD |
| Cinezo Assistant, Business Copilot | Đã có catalogue tool, dataset xLAM đã xử lý và khung đánh giá; chưa có endpoint chat, agent runtime hay Qwen inference |
| Redis cache, WebSocket đồng bộ ghế, Transactional Outbox | Chỉ có trong kiến trúc mục tiêu; chưa có trong code hay cấu hình |
| Nginx HTTPS gateway | Chưa có; backend bind `127.0.0.1` |
| Data platform (ETL, analytics), ML forecast | Chỉ có trong kiến trúc mục tiêu |

## Kiến trúc hệ thống

<p align="center">
  <img src="images/architecture/01-system-overview.png" alt="Cinezo — System Overview" width="100%">
</p>

Sơ đồ trên là **kiến trúc mục tiêu**, không phải trạng thái hiện tại. Cinezo chia thành năm subsystem:

- **Core Platform** là Spring Boot modular monolith, nguồn sự thật cho booking, ghế và thanh toán.
- **AI Platform** gồm hai agent dùng chung một Qwen tự host, chỉ truy cập dữ liệu qua tool API có kiểm quyền.
- **Data Platform** trích xuất dữ liệu read-only để làm analytics và dataset có version.
- **ML Platform** huấn luyện và phục vụ mô hình dự báo, Core chỉ gọi qua API nội bộ.
- **Infrastructure & Operations** gồm Docker Compose, monitoring, CI/CD và kiểm thử tải, áp dụng cho mọi subsystem.

Hiện tại mới chạy được Core (backend + PostgreSQL + frontend) và profile monitoring; mục [Tech stack](#tech-stack) ghi rõ phần nào đã có.

## Chi tiết kiến trúc

Các sơ đồ xuất từ [`Architecture-Cinezo-Plaform.drawio`](cinezo-cinema-plaform-architecture/Architecture-Cinezo-Plaform.drawio). Đây là thiết kế mục tiêu. Một số điểm (MySQL, Redis, Spring Session JDBC, Nginx) khác với code hiện tại.

<details>
<summary><strong>Core Platform</strong> — 6 sơ đồ</summary>

#### Core System Architecture
<img src="images/architecture/02-core-system.png" alt="Core System Architecture" width="100%">

Gateway, Spring Boot modular monolith, database là nguồn sự thật, Redis chỉ đóng vai trò hỗ trợ.

#### Backend Architecture
<img src="images/architecture/03-backend-layers.png" alt="Backend Architecture" width="100%">

Các layer từ security filter đến repository; module nghiệp vụ là package trong cùng một ứng dụng, không phải service riêng.

#### Authentication & Security
<img src="images/architecture/04-authentication.png" alt="Authentication and Security" width="100%">

Thiết kế mục tiêu dùng Spring Session JDBC. Code hiện tại dùng JWT trong cookie, CSRF cookie và refresh token.

#### Booking & Concurrency
<img src="images/architecture/05-booking-concurrency.png" alt="Booking and Concurrency" width="100%">

Chống bán trùng ghế bằng ràng buộc `UNIQUE(showtime_id, seat_id)`, khóa dòng và transaction ngắn.

#### Cache & Realtime
<img src="images/architecture/06-cache-realtime.png" alt="Cache and Realtime" width="100%">

Cache-aside, Transactional Outbox, hết hạn giữ ghế và WebSocket/STOMP. Redis chỉ tăng tốc, database quyết định trạng thái.

#### Payment Processing
<img src="images/architecture/07-payment.png" alt="Payment Processing" width="100%">

Tạo giao dịch, callback/IPN và đối soát. Redirect của trình duyệt không được coi là bằng chứng thanh toán.

</details>

<details>
<summary><strong>Data & Machine Learning</strong> — 4 sơ đồ</summary>

#### Data Source Architecture
<img src="images/architecture/08-data-sources.png" alt="Data Source Architecture" width="100%">

Nguồn dữ liệu cho ML và AI; mọi bản ghi mang `data_origin` để phân biệt dữ liệu thật và synthetic.

#### Data Engineering Pipeline
<img src="images/architecture/09-data-pipeline.png" alt="Data Engineering Pipeline" width="100%">

Batch job đọc database bằng tài khoản read-only ngoài giờ cao điểm, có bước data quality và quarantine.

#### Dataset Engineering
<img src="images/architecture/10-dataset-engineering.png" alt="Dataset Engineering" width="100%">

Chia tập, đóng gói và version dataset với manifest và SHA-256; benchmark không vào tập train.

#### Machine Learning Lifecycle
<img src="images/architecture/11-ml-lifecycle.png" alt="Machine Learning Lifecycle" width="100%">

Huấn luyện, đánh giá so với baseline, quality gate, model registry và serving cho các bài toán doanh thu, nhu cầu, tỷ lệ lấp đầy.

</details>

<details>
<summary><strong>AI Agents</strong> — 8 sơ đồ</summary>

#### Dual Agent Architecture
<img src="images/architecture/12-dual-agent.png" alt="Dual Agent Architecture" width="100%">

Cinezo Assistant và Business Copilot dùng chung một agent runtime và một Qwen; mỗi agent có prompt, tool allowlist và chính sách quyền riêng.

#### Qwen Inference Architecture
<img src="images/architecture/13-qwen-inference.png" alt="Qwen Inference Architecture" width="100%">

Qwen tự host qua Ollama hoặc vLLM, có hàng đợi và giới hạn tài nguyên để không chiếm tài nguyên của Core.

#### Tool Catalogue & Mock Environment
<img src="images/architecture/14-tool-catalogue.png" alt="Tool Catalogue and Mock Environment" width="100%">

Catalogue mô tả tool; Tool Executor kiểm schema, allowlist và quyền ở mỗi lần gọi. Mock environment chỉ dùng khi nghiên cứu.

#### LLM Dataset Engineering
<img src="images/architecture/15-llm-dataset.png" alt="LLM Dataset Engineering" width="100%">

Sinh, kiểm tra và version dataset function calling; chia tập theo `scenario_id` để tránh rò rỉ.

#### AI Evaluation & Benchmark
<img src="images/architecture/16-ai-evaluation.png" alt="AI Evaluation and Benchmark" width="100%">

Benchmark customer, business và security; metric gồm chọn tool, tham số, hallucination, vi phạm phân quyền.

#### Customer Assistant Runtime
<img src="images/architecture/17-customer-assistant-flow.png" alt="Customer Assistant Runtime" width="100%">

Luồng chat của khách: agent chỉ đọc qua Tool Executor → backend, không kết nối database, trả lời qua SSE.

#### Business Copilot Runtime
<img src="images/architecture/18-business-copilot-flow.png" alt="Business Copilot Runtime" width="100%">

Phân tích theo yêu cầu cho quản lý: backend kiểm branch scope, ML API chỉ được gọi qua backend.

#### Automated Business Insights
<img src="images/architecture/19-business-insights.png" alt="Automated Business Insights" width="100%">

Báo cáo định kỳ do scheduler hệ thống kích hoạt; dashboard vẽ từ dữ liệu có cấu trúc, không từ văn bản LLM.

</details>

<details>
<summary><strong>Vận hành</strong> — 3 sơ đồ</summary>

#### Packaging, MLOps & LLMOps
<img src="images/architecture/20-packaging-mlops-llmops.png" alt="Packaging, MLOps and LLMOps" width="100%">

Vòng đời artifact của phần mềm, dữ liệu, mô hình và agent; mỗi pipeline có tiêu chí nghiệm thu riêng.

#### Deployment Architecture
<img src="images/architecture/21-deployment.png" alt="Deployment Architecture" width="100%">

Mục tiêu chia Docker Compose thành 7 profile; chỉ gateway publish cổng. Compose hiện tại mới có service mặc định và profile `monitoring`.

#### Observability & Testing
<img src="images/architecture/22-observability-testing.png" alt="Observability and Testing" width="100%">

Prometheus scrape, Grafana query Prometheus, k6 cho kiểm thử tải. Kết quả chưa đo được ghi là Planned / Not Measured.

</details>

## Data Engineering trong Cinezo

<img src="images/architecture/09-data-pipeline.png" alt="Data Engineering Pipeline" width="100%">

Module [`cinezo-cinema-platform-data/`](cinezo-cinema-platform-data/) xây pipeline dữ liệu cho AI theo các bước:

| Bước | Việc làm | Kết quả hiện tại |
|---|---|---|
| Ingest | Tải `Salesforce/xlam-function-calling-60k`, cache Parquet, ghim revision | 60.000 bản ghi, 28,6 MiB |
| Adapter | Chuyển kiểu Python của xLAM sang JSON Schema chuẩn cho Qwen (List, Tuple, Union, set…) | 30 kiểu tham số được ánh xạ, không đoán kiểu lạ |
| Quality rules | Specification pattern: thiếu tham số bắt buộc, sai kiểu, trùng query, vượt token budget, tham số nhạy cảm | Lỗi → quarantine, cảnh báo → metadata |
| EDA | 3 notebook (papermill), 15 biểu đồ, so sánh tool Cinezo với phân bố xLAM | [`eda_summary.md`](cinezo-cinema-platform-data/reports/eda_summary.md) |
| Versioning | DVC cho raw và processed, manifest + SHA-256 cho release | Dữ liệu không vào Git |

<img src="images/architecture/10-dataset-engineering.png" alt="Dataset Engineering" width="100%">

## AI trong Cinezo

<img src="images/cinezo-brand-kit/mascot/zobot-think.png" alt="Zobot" width="96" align="right">

Cinezo thiết kế hai agent dùng chung **Qwen3.5 tự host** qua function calling:

<img src="images/architecture/12-dual-agent.png" alt="Dual Agent Architecture" width="100%">


- **Cinezo Assistant**: chỉ dành cho khách hàng **đã đăng nhập**, chỉ đọc. Ví dụ: tìm phim, suất chiếu, ghế trống, tính giá, xem vé của mình, tra cứu chính sách.
- **Business Copilot**: dành cho Manager / Admin, giới hạn theo **branch scope**. Ví dụ: báo cáo doanh thu, so sánh kỳ, hiệu quả phim và chi nhánh, tỷ lệ lấp đầy, dự báo.

Agent không truy cập database trực tiếp và không tự đặt vé hay thanh toán.

**Trạng thái hiện tại** (theo [`eda_summary.md`](cinezo-cinema-platform-data/reports/eda_summary.md) và [`tool-design.md`](cinezo-cinema-platform-data/docs/tool-design.md)):

| Hạng mục | Kết quả |
|---|---|
| Dataset xLAM (`Salesforce/xlam-function-calling-60k`) | 60.000 mẫu thô → **56.187** mẫu hợp lệ (93,64%) sau kiểm chất lượng |
| Token mỗi mẫu (tokenizer `Qwen/Qwen3.5-4B`, sau chat template) | p50 / p95 / p99 = **617 / 1110 / 1368** |
| Tool catalogue | **17 tool**: 9 cho Assistant, 8 cho Copilot |
| Trạng thái tool so với backend | `available` 6 · `needs_change` 4 · `new_endpoint` 5 · `needs_ml` 2 |
| Kịch bản tiếng Việt, benchmark, chạy Qwen | Chưa thực hiện |

Chi tiết:

- [`cinezo-cinema-platform-data/`](cinezo-cinema-platform-data/) sản xuất dataset: ingest, kiểm chất lượng, EDA, chia tập, đóng gói release.
- [`cinezo-cinema-platform-ai/`](cinezo-cinema-platform-ai/) tiêu thụ release: load, chạy Qwen, chấm điểm.

Hai module không import nhau, chỉ gặp nhau qua `contracts/` và `datasets/releases/`.

## Tech stack

Chỉ liệt kê thành phần có trong code hoặc cấu hình hiện tại.

| Nhóm | Thành phần | Nguồn kiểm chứng |
|---|---|---|
| Backend | Java 25, Spring Boot 3.5.16 (Web, JDBC, Security, Validation, Mail, Actuator), Maven Wrapper | `cinezo-cinema-platform-backend/pom.xml` |
| Xác thực | Spring Security, JWT (jjwt 0.12.6) trong cookie, CSRF cookie, OAuth2 Google / Facebook | `security/SecurityConfig.java`, `pom.xml` |
| API docs | springdoc-openapi 2.10.1 | `pom.xml`, `application.yml` |
| Database | PostgreSQL 16 (`postgres:16.16`), Flyway với 3 migration trong `db/migration/postgresql` | `cinezo-cinema-platform-devops/compose.yaml`, `application-postgres.yml` |
| Thanh toán | VNPay, MoMo (return URL + IPN) | `controllers/client/PaymentController.java` |
| Email | Resend / Spring Mail cho OTP và email xác nhận đặt vé (ảnh QR lấy từ `api.qrserver.com`) | `service/mail` |
| Frontend | Next.js 16.2.12, React 19.2.0, TypeScript 5.9.3, MUI 7.3.9, Tailwind CSS 4.1.17, TanStack Query 5.90.12, Redux Toolkit 2.11.2, Axios | `cinezo-cinema-platform-frontend/package-lock.json` |
| Cache / realtime | Chưa có (Redis, WebSocket chỉ trong kiến trúc mục tiêu) | — |
| DevOps | Docker Compose; profile `monitoring`: Prometheus v3.15.1, Grafana 12.4.16; Micrometer Prometheus registry | `compose.yaml`, `monitoring/` |
| Data / AI | Python 3.12, uv, Pydantic, PyArrow, Hugging Face `datasets` / `transformers` (tokenizer), DVC, Jupyter + papermill, Ruff, mypy, pytest | `cinezo-cinema-platform-data/pyproject.toml`, `cinezo-cinema-platform-ai/pyproject.toml` |

## Cấu trúc monorepo

```text
cinezo-cinema-platform/
├── cinezo-cinema-plaform-architecture/  # Sơ đồ kiến trúc mục tiêu (.drawio và .pdf)
├── cinezo-cinema-platform-backend/      # Spring Boot API: nghiệp vụ, bảo mật, thanh toán, Flyway
├── cinezo-cinema-platform-frontend/     # Next.js: website khách hàng và dashboard quản trị
├── cinezo-cinema-platform-devops/       # Docker Compose cục bộ: PostgreSQL, backend, Prometheus, Grafana
├── cinezo-cinema-platform-data/         # Python: dataset function calling, EDA, DVC, seed demo PostgreSQL
├── cinezo-cinema-platform-ai/           # Python: đánh giá Qwen trên release dataset
├── cinezo-cinema-platform-docs/         # Báo cáo kỹ thuật theo tính năng (backend, frontend)
├── movie-crawler/                       # Script bổ sung dữ liệu phim vào PostgreSQL
├── images/                              # Brand kit và ảnh sơ đồ kiến trúc
└── AGENTS.md                            # Quy ước làm việc cho coding agent
```

## Chạy dự án

### Yêu cầu

- Docker và Docker Compose v2: chạy PostgreSQL và backend (image build đã có JDK 25, không cần cài Java).
- Node.js và npm: chạy frontend. Repo chưa ghim phiên bản Node.
- Python 3.12 và [uv](https://docs.astral.sh/uv/): chỉ cần cho module data / AI.

### 1. Backend và database

```bash
cd cinezo-cinema-platform-devops
cp .env.example .env   # thay toàn bộ mật khẩu/khóa mẫu, JWT_SECRET đủ dài
docker compose up --build -d
```

- Backend chạy ở `http://localhost:8080`, Swagger UI ở `http://localhost:8080/api/v2/cinezo/swagger`.
- Muốn kèm monitoring thì chạy `docker compose --profile monitoring up --build -d`: Prometheus ở `http://localhost:9090`, Grafana ở `http://localhost:3002`.
- Profile Spring `dev,postgres` chạy Flyway khi khởi động. Migration V2 tạo tài khoản quản trị với mật khẩu khởi tạo cố định, phải đổi trước khi dùng ngoài máy cá nhân.

Chi tiết cổng, OAuth và volume: [`cinezo-cinema-platform-devops/README.md`](cinezo-cinema-platform-devops/README.md).

### 2. Dữ liệu demo (tùy chọn)

Chạy từ gốc repo, sau khi stack đã khởi động. Script nạp rạp, phòng, ghế, suất chiếu, tài khoản demo và booking mẫu; **không dùng trên production**.

```bash
docker exec -i cinezo-postgres-1 psql -v ON_ERROR_STOP=1 -U cinezo -d cinezo -f - < cinezo-cinema-platform-data/demo/postgresql/seed_full_demo.sql
```

Tài khoản demo và script reset: [`cinezo-cinema-platform-data/demo/postgresql/README.md`](cinezo-cinema-platform-data/demo/postgresql/README.md).

### 3. Frontend

```bash
cd cinezo-cinema-platform-frontend
cp .env.example .env   # NEXT_PUBLIC_API_BASE_URL=http://localhost:8080/api
npm install
npm run dev
```

Mở `http://localhost:3000`. Đổi cổng backend thì phải cập nhật `.env` và khởi động lại Next.js: [`cinezo-cinema-platform-frontend/README.md`](cinezo-cinema-platform-frontend/README.md).

### 4. Data / AI (tùy chọn)

```bash
cd cinezo-cinema-platform-data
make setup
make lint
make test
```

- Module AI dùng cùng các lệnh trong `cinezo-cinema-platform-ai/`.
- `make eda` của module data cần snapshot xLAM (DVC) và tokenizer `Qwen/Qwen3.5-4B` trong cache Hugging Face; pipeline chạy offline.

## Tài liệu

| Tài liệu | Nội dung |
|---|---|
| [`cinezo-cinema-plaform-architecture/`](cinezo-cinema-plaform-architecture/) | Sơ đồ kiến trúc mục tiêu: [`.drawio`](cinezo-cinema-plaform-architecture/Architecture-Cinezo-Plaform.drawio), [`.pdf`](cinezo-cinema-plaform-architecture/Architecture-Cinezo-Plaform.drawio.pdf) |
| [`cinezo-cinema-platform-docs/reports/backend/`](cinezo-cinema-platform-docs/reports/backend/) | Báo cáo kỹ thuật backend: database, booking, bảo mật, observability… |
| [`cinezo-cinema-platform-docs/reports/frontend/`](cinezo-cinema-platform-docs/reports/frontend/) | Báo cáo kỹ thuật frontend |
| [`cinezo-cinema-platform-backend/docs/`](cinezo-cinema-platform-backend/docs/) | Ghi chú backend: OAuth2, cookie auth, PostgreSQL bootstrap |
| [`cinezo-cinema-platform-data/docs/architecture.md`](cinezo-cinema-platform-data/docs/architecture.md) | Kiến trúc module data và luồng raw → processed → release |
| [`cinezo-cinema-platform-data/docs/adr/`](cinezo-cinema-platform-data/docs/adr/) | ADR 0001–0007: ranh giới module, design pattern, tool contract, phân quyền tool, rule chất lượng |
| [`cinezo-cinema-platform-data/docs/tool-design.md`](cinezo-cinema-platform-data/docs/tool-design.md) | Thiết kế 17 tool, ánh xạ backend và yêu cầu cho endpoint chat |
| [`AGENTS.md`](AGENTS.md) | Quy ước kỹ thuật và phân quyền cho coding agent |

## Tác giả

**Huỳnh Hậu** ([@HauCoder2005](https://github.com/HauCoder2005)) phát triển Cinezo: kiến trúc hệ thống, backend, frontend, DevOps, dữ liệu và AI.

Cinezo được phát triển tiếp từ đồ án nhóm *Cinema Booking System*; cảm ơn các thành viên đã cùng xây dựng phiên bản đầu tiên.

## License

Phát hành theo giấy phép [MIT](LICENSE) © 2026 Huỳnh Hậu.

Thư viện bên thứ ba và dataset `Salesforce/xlam-function-calling-60k` (CC BY 4.0) giữ giấy phép riêng của chúng. Brand kit Cinezo (logo, mascot Zobot) trong `images/cinezo-brand-kit/` dùng để nhận diện dự án.

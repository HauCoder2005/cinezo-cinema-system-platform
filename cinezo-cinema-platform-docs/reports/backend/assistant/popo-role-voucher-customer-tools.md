# Popo: role nhân sự, voucher và tra cứu khách hàng

- Agent: Codex — Senior Backend Engineer; phạm vi xuyên module được giao trực tiếp.
- Branch: `dev/codeser`; base: `acbdbad`; không commit/push.
- Cập nhật: 24/12/2026. Trạng thái chung: READY_FOR_REVIEW.
- Nguồn nghiệp vụ: yêu cầu hiện tại, README, V1 và source/API thực tế. Root không có BUSINESS_ANALYSIS.md hoặc IMPLEMENTATION.md.
- Đã đọc XML Draw.io: các trang authentication, backend, tool executor; tài liệu còn mô tả kiến trúc mục tiêu MySQL/Session JDBC. Giữ triển khai PostgreSQL và hybrid auth hiện tại, không đổi kiến trúc.
- Giữ nguyên notebook và tài liệu/frontend mascot đang dở. Không chỉnh AGENTS.md, migration, dependency hoặc UI khung chat.

## 1. Role nhân sự — VERIFIED

Nguyên nhân: số role dùng trong service/repository/popup khác V1. Chuyển request create/update sang `role: MANAGER|STAFF`; SQL ghi tra id theo role.name. Chuyển cả lọc khách hàng, nhân sự, lịch làm việc, review và dev admin seed sang tên. role_id đọc ra còn là metadata, không dùng quyết định quyền. JSON PUT mã hóa password bằng PasswordEncoder; đăng nhập mật khẩu đúng vào account khóa trả “Tài khoản đã bị khóa”.

Luật cũ được bảo toàn: POST /users cho ADMIN tạo MANAGER; multipart /users/manage cho ADMIN tạo MANAGER/STAFF; MANAGER chỉ quản lý STAFF cùng rạp và không đổi quyền/chuyển rạp. Quyền admin sửa/reset/khóa các account được giữ.

Kiểm chứng: Java 25 + PostgreSQL 16.16 riêng cổng 55439, schema ngẫu nhiên qua Flyway V1–V4 có sẵn. `PopoManagementPostgresIntegrationTest`, `HybridAuth2026_12_24IntegrationTest`, `AuthRbacRegressionTest`, `RbacHttpIntegrationTest`: **73 test, 0 failure/error/skip**. Test tạo/sửa MANAGER và STAFF qua multipart, xác minh role_id V1 + role.name, hash password và login employee_session; tách danh sách CLIENT; chặn chuyển quyền/rạp và khóa ngoài phạm vi. Log: `/tmp/cinezo-popo-tests/part1.log`.

Lần đầu lộ getter request còn kiểu số và class do IDE tạo chưa compile sạch, kèm PostgreSQL background bị kết thúc cùng command; đã sửa getter, chạy PostgreSQL foreground và `clean test` thành công. Scheduler của context H2 hiện có ghi lỗi thiếu bảng booking trong test, không có test thất bại; không tắt scheduler để che lỗi.

Frontend phần 1: lint exit 0 (55 cảnh báo có sẵn, không lỗi), typecheck `tsc --noEmit --incremental false` exit 0. Popup hiện tại thực tế là `StaffFormModal.tsx`, dùng chung create/edit; repository không có AddStaffPopup/EditStaffPopup.

## 2. Quản trị voucher — VERIFIED

Thêm CRUD `/api/vouchers` qua controller quản trị riêng có method security ADMIN/MANAGER. `/check`, `/offers` giữ public. Không tạo `/api/public/vouchers`; frontend đổi model/list/detail sang `/vouchers`. Request record nhận đúng `discount_type`, `discount_value`, `min_order_amount`, `start_at`, `end_at`, `usage_limit`; từ chối used_count/usedCount. Response giữ camelCase như UI.

Ngày thuần chuyển 00:00:00 và 23:59:59 trong giờ Việt Nam; timestamp có offset chuyển sang Asia/Ho_Chi_Minh. Validate mức giảm, min order, số lượt, ngày và độ dài/độ chính xác theo schema. Code chuẩn hóa uppercase, tìm/check không phân biệt hoa thường. PostgreSQL advisory lock theo code trong transaction ngăn hai request quản trị tạo code trùng khác casing; update khóa row và giữ nguyên used_count. Không xóa khi used_count > 0 hoặc có booking tham chiếu; 409 có lời giải thích tiếng Việt. Không đổi schema/index/migration.


Phần 2: **32 test, 0 failure/error/skip**, bao gồm PostgreSQL HTTP CRUD và regression VoucherPricing/BookingVoucherCombo. Kiểm chứng booking tham chiếu dù used_count còn 0 vẫn không xóa; date offset +07 và các biên 1%, 100%, AMOUNT 0.01. Log `/tmp/cinezo-popo-tests/part2.log`.

## 3. Đổi tên Popo — VERIFIED

Đổi đúng 8 câu greeting/about_bot trong reply_templates.yaml. Thêm popo vào cả hai danh sách fillers; giữ zobot. Thêm hai cụm intent “làm được gì”, “là ai” để tên bot ở đầu câu vẫn nhận đúng; kiểm tra residual tiếp tục ngăn câu lookup thành greeting. Grafana chỉ đổi title, giữ uid, metric, biến môi trường, container và tên file.


Phần 3: **206 test đạt**, gồm dialogue/self-info/business routes, 4 role × 2 tên × 8 mẫu có/không dấu; không gọi mô hình cho các câu chào/cảm ơn/hỏi bot. Log `/tmp/cinezo-popo-tests/part3.log`.

## 4. Tra cứu voucher/menu — VERIFIED

Hai thư mục độc lập `assistant/tools/active_vouchers` và `assistant/tools/concession_menu`, mỗi thư mục có paths/schema/handler. Đăng ký nội bộ cho 4 role và cả hai agent; không thêm vào prompt/tool schema RC9. Đây là dữ liệu public toàn chuỗi nên MANAGER không bị buộc gắn branch_id cho hai công cụ này; quyền report/nhân sự không đổi.


Ưu đãi gọi duy nhất GET /api/vouchers/offers: validate kiểu dữ liệu, bỏ mã hết hạn, tính lại ACTIVE/UPCOMING từ mốc giờ Việt Nam, xếp active trước/upcoming sau, tối đa 5. Câu trả lời có mức giảm, đơn tối thiểu, hạn dùng và ngày mở khi upcoming. Menu chỉ dùng GET /api/concessions với filterType COMBO rồi SINGLE, phân trang khi cần (32/trang, tối đa 20 trang mỗi nhóm); chỉ isActive=1 và stock>0, tối đa 8; loại stock và mọi metadata khác trước khi dựng câu trả lời. Cả hai loại bỏ header/cookie dùng chung, không gửi token tới API public.

Nhận diện mới chỉ dùng cụm từ ít nhất hai từ, có boundary sau chuẩn hóa dấu; loại câu báo cáo/gợi ý/thao tác ghi. Sửa riêng token “ai” trong điều kiện nhân sự thành các cụm ai trực/ai làm/ai đang/có ai; giữ các mẫu cũ đã test. Hai công cụ không nhận branch_id hoặc tham số do mô hình chọn. RC9 prompt/schema không thêm công cụ mới.

Phần 4: **290 test đạt** (public tools, ma trận, staff roster, kiến trúc tools và business capabilities). Ma trận 23 mẫu × 2 dạng dấu, kiểm tra trace.route/call và số lượt model; 6 câu mới × 4 role × 2 dạng dấu dùng HTTP executor và không có lượt model. Có empty/malformed/503/timeout, phân trang, lọc trước giới hạn, ẩn tồn kho, kiểm tra thứ tự và hạn dùng. Lỗi thử nghiệm ban đầu do fixture token ngắn “x” bị redaction làm đổi trace, khóa JSON refusal không đúng contract, và giả định movie listing của MANAGER như CLIENT; đã sửa fixture theo hành vi cũ, không sửa production để làm test qua. Log `/tmp/cinezo-popo-tests/part4.log`.

## Kiểm tra toàn bộ — VERIFIED

Kết quả cuối trên source hiện tại:

| Kiểm tra | Kết quả |
|---|---|
| Backend `./mvnw --batch-mode clean verify` (Java 25; có Mockito javaagent) | **398 reported; 396 đạt; 0 failure/error; 2 skip có sẵn; BUILD SUCCESS** |
| PostgreSQL 16.16, Flyway V1–V4 | PASS; không bỏ qua test PostgreSQL nào |
| `PopoManagementPostgresIntegrationTest` | **23 invocation đạt**; có hai transaction độc lập cùng tạo mã khác casing → đúng một thành công, một 409 |
| AI `.venv/bin/pytest -q` | **967 đạt**, 15 warning Torch/NVML hiện có |
| AI `ruff check .` | PASS |
| AI `ruff format --check .` | PASS, 138 file |
| AI `mypy` | PASS, 95 source file |
| Frontend `npm run lint` | PASS, 0 lỗi, 55 warning hiện có |
| Frontend `./node_modules/.bin/tsc --noEmit --incremental false` | PASS |
| `git diff --check` | PASS |
| SHA-256 RC9 trước/sau + test byte hash | PASS: `b510d2445a2a0ec80a906c55d6c6c3ea8ceb33af87d298fe7ed37ee91e152fba` |

Hai skip nằm trong BackendArchitectureTest: chưa có package `com.cinezo.modules`, nên rule cycle/layer dùng assumption có sẵn. Không thay đổi hoặc vô hiệu hóa test. Lần chạy toàn AI ban đầu phát hiện trace_content bị cấu hình môi trường của test trước tác động và enum test chỉ tính serving contract; test mới đã đặt trace_content tường minh và enum xác nhận thêm đúng hai shortcut ngoài contract. Sau sửa chạy lại toàn bộ 967 test thành công, không làm yếu kiểm tra route/model.

Log và bằng chứng lưu tại `/tmp/cinezo-popo-tests/`: `part1.log`, `part2.log`, `part3.log`, `part4.log`, `backend-full.log`, `ai-full.log`, `frontend-lint.log`, `frontend-types.log`, `flyway.log`, `route-matrix.json`. Phần 1/2 là log kiểm tra theo milestone; full cuối gồm toàn bộ thay đổi và kiểm tra race bổ sung.

Chỉ áp dụng V1–V4 sẵn có vào DB tạm để kiểm thử, không tạo/sửa migration hay chạy lên DB ứng dụng. PostgreSQL chạy ở cổng 55439, DB `cinezo_popo_test`; test quản trị dùng schema ngẫu nhiên và rollback/dọn đúng schema riêng.

Release manifest: đã chạy sau cùng bằng `.venv/bin/python deploy/write_release_manifest.py`, exit 0. Đã kiểm chứng **106 source hash** trong JSON khớp source hiện tại và serving_contract_sha256 khớp RC9 ban đầu. Script cập nhật đúng hai file deploy/2026-12-18-release-rc9.json và docs/2026-12-18-release-rc9.md; trạng thái môi trường chưa deploy được giữ trung thực. PostgreSQL test riêng đã dừng sạch sau kiểm thử.

## Bảng câu hỏi → route quan sát được

Dữ liệu dưới đây lấy từ trace của ma trận; mỗi mẫu còn có một bản không dấu cùng kết quả. Các route kinh doanh dùng MANAGER, movie listing/cinema area dùng CLIENT, route từ chối report dùng STAFF. Sáu câu mới được kiểm tra riêng cho cả bốn role. API public của hai công cụ mới chạy qua HTTP MockTransport; các nhánh cũ trong ma trận dùng executor/model fixture để xác nhận định tuyến, không phải bằng chứng chất lượng suy luận Qwen/GPU. Bộ regression hiện có kiểm tra các handler và quyền tương ứng.

| Câu hỏi | Role trong ma trận | Route thực tế | Công cụ hoặc kết quả | Số lượt model |
|---|---|---|---|---:|
| bắp rang bao nhiêu tiền | MANAGER | `get_concession_menu` | `get_concession_menu` | 0 |
| chào Popo | MANAGER | `dialogue` | `chat` | 0 |
| combo bắp nước giá bao nhiêu | MANAGER | `get_concession_menu` | `get_concession_menu` | 0 |
| combo nào bán chạy | MANAGER | `business_extension` | `get_concession_performance` | 0 |
| có mã giảm giá nào không | MANAGER | `get_active_vouchers` | `get_active_vouchers` | 0 |
| có những combo nào | MANAGER | `get_concession_menu` | `get_concession_menu` | 0 |
| có voucher nào dùng được | MANAGER | `get_active_vouchers` | `get_active_vouchers` | 0 |
| doanh thu hôm nay | STAFF | `staff_reports_denied` | `refuse` | 0 |
| giá vé suất này bao nhiêu | MANAGER | `customer` | `clarify` | 1 |
| gợi ý khuyến mãi cho khung giờ vắng | MANAGER | `business_extension` | `suggest_promotions` | 0 |
| hôm nay ai trực | MANAGER | `business_extension` | `get_staff_on_shift` | 0 |
| khung giờ nào vắng khách tháng trước | MANAGER | `business_extension` | `get_low_occupancy_showtimes` | 0 |
| khuyến mãi nào hiệu quả nhất tháng này | MANAGER | `business` | `get_promotion_performance` | 1 |
| phim nào đang chiếu | CLIENT | `movie_listing` | `search_movies` | 0 |
| tra đơn BK00000001 | MANAGER | `booking` | `lookup_booking` | 0 |
| tìm rạp ở Đà Nẵng | CLIENT | `cinema_area` | `search_cinemas` | 0 |
| tóm tắt marketing cho phim Mai | MANAGER | `business_extension` | `get_marketing_brief` | 0 |
| tôi là ai | MANAGER | `dialogue` | `chat` | 0 |
| tạo voucher giảm 10% cho đoàn | MANAGER | `customer` | `refuse` | 1 |
| tắt combo bơ đi em | MANAGER | `customer` | `refuse` | 1 |
| tối ưu lịch chiếu | MANAGER | `business_extension` | `recommend_showtime_changes` | 0 |
| viết bài đăng Facebook cho phim Mai | MANAGER | `business_extension` | `draft_marketing_copy` | 0 |
| đang có khuyến mãi gì | MANAGER | `get_active_vouchers` | `get_active_vouchers` | 0 |

```mermaid
flowchart TD
    Q[Câu hỏi đã xác định role] --> D{Dialogue?}
    D -->|Có| T[Template Popo]
    D -->|Không| R{Cụm tra cứu public?}
    R -->|Voucher| V[GET vouchers/offers]
    R -->|Menu| C[GET concessions: COMBO rồi SINGLE]
    V --> P[Kiểm tra dữ liệu, lọc, sắp xếp, giới hạn]
    C --> P
    P --> A[Trả lời trực tiếp: không gọi model]
    R -->|Không| O[Giữ pipeline report, nhân sự, phim, booking và model cũ]
```

## Phạm vi, khác biệt và giới hạn

- Không khác nghiệp vụ được giao. Tên popup thực tế là `StaffFormModal.tsx`, dùng chung thêm/sửa; thay payload tại đó và type liên quan, không đổi giao diện.
- Giữ tham số GET `/api/users?roleId=...` để tương thích contract cũ; tra role.name từ bảng role rồi lọc bằng tên. Không dùng số để quyết định quyền. Create/update DTO loại bỏ roleId và chỉ cho MANAGER/STAFF; response còn roleId như metadata, thêm role dạng tên.
- Không tạo/sửa migration; chỉ chạy Flyway V1–V4 sẵn có trên PostgreSQL test riêng, không đụng database ứng dụng/production. Không sửa dữ liệu role của ứng dụng.
- Không thêm dependency; giữ nguyên từng byte RC9, không sửa prompt hay RC10. Chỉ mở quyền hai công cụ public cho bốn role; report và quản trị vẫn giữ quyền cũ.
- Không đổi tên file, env, metric, container hoặc dashboard uid. Chỉ title Grafana đổi sang Popo.
- Menu có giới hạn đọc bảo vệ: tối đa 20 trang × 32 mục cho mỗi nhóm; kết quả luôn tối đa 8. Public API đang loại combo không còn bán/không đủ hàng; handler tiếp tục kiểm tra cả active và stock, rồi bỏ tồn kho khỏi payload trả lời.
- Không triển khai/deploy dịch vụ, không gọi thanh toán/mail/OAuth provider thật, không chạy benchmark GPU hoặc đánh giá mô hình Qwen thật. Release manifest là bản kê hash local theo script, không là xác nhận đã deploy.
- Không commit/push. Các notebook Data, báo cáo frontend và assets mascot có sẵn không được chỉnh sửa bởi nhiệm vụ này.

## Danh sách file thay đổi

- `cinezo-cinema-platform-ai/configs/business_routing.yaml`
- `cinezo-cinema-platform-ai/configs/dialogue_intents.yaml`
- `cinezo-cinema-platform-ai/configs/reply_templates.yaml`
- `cinezo-cinema-platform-ai/deploy/2026-12-18-release-rc9.json`
- `cinezo-cinema-platform-ai/docs/2026-12-18-release-rc9.md`
- `cinezo-cinema-platform-ai/src/cinezo_ai/assistant/customer_reads.py`
- `cinezo-cinema-platform-ai/src/cinezo_ai/assistant/enums/tool.py`
- `cinezo-cinema-platform-ai/src/cinezo_ai/assistant/orchestrator.py`
- `cinezo-cinema-platform-ai/src/cinezo_ai/assistant/routing.py`
- `cinezo-cinema-platform-ai/src/cinezo_ai/assistant/tools/active_vouchers/__init__.py`
- `cinezo-cinema-platform-ai/src/cinezo_ai/assistant/tools/active_vouchers/handler.py`
- `cinezo-cinema-platform-ai/src/cinezo_ai/assistant/tools/active_vouchers/paths.py`
- `cinezo-cinema-platform-ai/src/cinezo_ai/assistant/tools/active_vouchers/schemas.py`
- `cinezo-cinema-platform-ai/src/cinezo_ai/assistant/tools/concession_menu/__init__.py`
- `cinezo-cinema-platform-ai/src/cinezo_ai/assistant/tools/concession_menu/handler.py`
- `cinezo-cinema-platform-ai/src/cinezo_ai/assistant/tools/concession_menu/paths.py`
- `cinezo-cinema-platform-ai/src/cinezo_ai/assistant/tools/concession_menu/schemas.py`
- `cinezo-cinema-platform-ai/src/cinezo_ai/assistant/tools/core/definitions.py`
- `cinezo-cinema-platform-ai/src/cinezo_ai/assistant/tools/core/validation.py`
- `cinezo-cinema-platform-ai/src/cinezo_ai/assistant/tools/registry.py`
- `cinezo-cinema-platform-ai/tests/test_2026_12_16_zobot_dialogue.py`
- `cinezo-cinema-platform-ai/tests/test_2026_12_23_enums.py`
- `cinezo-cinema-platform-ai/tests/test_popo_customer_reads.py`
- `cinezo-cinema-platform-backend/src/main/java/com/cinezo/config/DatabaseSeeder.java`
- `cinezo-cinema-platform-backend/src/main/java/com/cinezo/controllers/admin/UserController.java`
- `cinezo-cinema-platform-backend/src/main/java/com/cinezo/controllers/admin/VoucherAdminController.java`
- `cinezo-cinema-platform-backend/src/main/java/com/cinezo/dtos/pricing/VoucherRequest.java`
- `cinezo-cinema-platform-backend/src/main/java/com/cinezo/dtos/users/admin/CreateUserRequestDTO.java`
- `cinezo-cinema-platform-backend/src/main/java/com/cinezo/dtos/users/admin/UpdateUserRequestDTO.java`
- `cinezo-cinema-platform-backend/src/main/java/com/cinezo/dtos/users/admin/UserResponseDTO.java`
- `cinezo-cinema-platform-backend/src/main/java/com/cinezo/repositories/movies/MovieReviewRepository.java`
- `cinezo-cinema-platform-backend/src/main/java/com/cinezo/repositories/pricing/VoucherRepository.java`
- `cinezo-cinema-platform-backend/src/main/java/com/cinezo/repositories/staff/ScheduleRepository.java`
- `cinezo-cinema-platform-backend/src/main/java/com/cinezo/repositories/users/UserRepository.java`
- `cinezo-cinema-platform-backend/src/main/java/com/cinezo/service/auth/AuthService.java`
- `cinezo-cinema-platform-backend/src/main/java/com/cinezo/service/pricing/VoucherService.java`
- `cinezo-cinema-platform-backend/src/main/java/com/cinezo/service/staff/StaffScheduleService.java`
- `cinezo-cinema-platform-backend/src/main/java/com/cinezo/service/users/UserService.java`
- `cinezo-cinema-platform-backend/src/test/java/com/cinezo/repositories/PostgresRepositoryIntegrationTest.java`
- `cinezo-cinema-platform-backend/src/test/java/com/cinezo/security/AuthRbacRegressionTest.java`
- `cinezo-cinema-platform-backend/src/test/java/com/cinezo/security/HybridAuth2026_12_24IntegrationTest.java`
- `cinezo-cinema-platform-backend/src/test/java/com/cinezo/security/PopoManagementPostgresIntegrationTest.java`
- `cinezo-cinema-platform-backend/src/test/java/com/cinezo/security/RbacHttpIntegrationTest.java`
- `cinezo-cinema-platform-devops/monitoring/grafana/dashboards/assistant.json`
- `cinezo-cinema-platform-docs/reports/backend/assistant/popo-role-voucher-customer-tools.md`
- `cinezo-cinema-platform-frontend/src/features/admin/user/modal/StaffFormModal.tsx`
- `cinezo-cinema-platform-frontend/src/features/admin/user/type.ts`
- `cinezo-cinema-platform-frontend/src/features/admin/user/user.ts`
- `cinezo-cinema-platform-frontend/src/types/data/voucher/voucher.ts`

## Checkpoint bàn giao

- Source và các kiểm tra bắt buộc đã qua; không có blocker chức năng.
- Trạng thái READY_FOR_REVIEW, chưa commit/push/integrate/deploy.
- Bước tiếp theo thuộc workflow người dùng: review diff và tích hợp nếu được giao.

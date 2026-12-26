# Refactor enum dùng chung của AI Assistant

- Agent: Codex — Senior Backend Engineer; phạm vi AI được người dùng giao trực tiếp.
- Nhánh: `dev/codeser`; base `d180976`.
- Trạng thái: READY_FOR_REVIEW; chưa commit, push hoặc tích hợp.
- Mục tiêu: tập trung các giá trị cố định, giữ nguyên câu trả lời, quyền truy cập, JSON, metric,
  trace và nội dung system prompt.

## Phạm vi và cách triển khai

Thêm package `src/cinezo_ai/assistant/enums/` với `TextEnum(StrEnum)` rỗng và một hàm generic
`parse_enum[E: TextEnum]`. Hàm trả member hoặc default; lỗi chỉ có tên enum. Package chỉ import
stdlib và các file bên trong chính package, không phụ thuộc các module Cinezo khác.

Áp dụng các member trong `assistant/**`, `mock_tools.py`, `reply_renderer.py`. Giữ nguyên các
category `assistant/tools/`, các file paths/schemas/handler và khóa schema/JSON/tham số.
`Context.role` và `Context.agent` lần lượt có kiểu `Role`, `Agent`; parse tại biên HTTP, CLI,
và đầu vào role dạng chuỗi của mock. Role/agent lạ ở `/v1/chat` vẫn trả 501 `chưa bật`.
Mock giữ thứ tự lỗi cũ: tool không thuộc customer → `unknown_tool`; lịch sử đặt vé →
`customer_only`; tool customer khác → `unauthorized`.

`permissions.py` chứa `MANAGEMENT`, `EMPLOYEES`, `is_management`, `is_employee`, và hai luật riêng:

| Role | customer: can_chat | business: can_chat | customer: can_use_model_tools | business: can_use_model_tools |
|---|:---:|:---:|:---:|:---:|
| ADMIN | Không | Có | Không | Có |
| CLIENT | Có | Không | Có | Không |
| STAFF | Không | Có | Không | Không |
| MANAGER | Không | Có | Không | Có |

Ngoại lệ employee đã được route sang customer và kiểm tra branch của MANAGER được giữ nguyên.

```mermaid
flowchart LR
    Input[HTTP / CLI / mock] --> Parse[parse_enum]
    Parse --> Context[Context: Role, Agent]
    Context --> Chat[can_chat]
    Context --> Tools[can_use_model_tools]
    Enums[enums: chỉ giá trị] --> Parse
    Enums --> Chat
    Enums --> Tools
```

Channel, tone, policy status đổi từ Literal sang enum. TimeSlot thay tập giá trị trong regex
bằng enum tương ứng. `BeforeValidator(partial(parse_enum, EnumType))` cho phép JSON và dict chứa
chuỗi như cũ, không nới `strict=True` hay vô tình nhận bytes. Các field số và field khác vẫn strict.
Các field trạng thái phim vốn mở vẫn là `str`; không thu hẹp đầu vào chỉ vì đã có `MovieStatus`.

## Bảng thống kê

Đếm số literal chuỗi chính xác trong source trước/sau so với HEAD, trong đúng ba phạm vi áp dụng.
Không tính test, enum definition, báo cáo, contract hoặc số lần member mới được tham chiếu.
Các literal bị loại khi thay tập role bằng hàm phân quyền được tính vào số chỗ đã thay.
TimeSlot tính thêm một khai báo regex, ngoài bốn literal tên khung giờ.

| Enum | Số giá trị | Số chỗ đã thay |
|---|---:|---:|
| Role | 4 | 47 |
| Agent | 2 | 34 |
| ToolName | 24 | 161 |
| ToolError | 13 | 57 |
| Behavior | 4 | 47 |
| Channel | 3 | 20 |
| Tone | 3 | 8 |
| DraftSource | 2 | 7 |
| MovieStatus | 3 | 10 |
| TimeSlot | 4 | 5 |
| PolicyStatus | 2 | 6 |
| Tổng | 64 | 402 |

ToolName bằng hợp tên tool RC9 và RC10, cộng `lookup_booking`: 17 tool RC9, sáu tool nghiệp vụ
bổ sung và một tool tra đơn. Không thêm tool chỉ xuất hiện trong kiến trúc tương lai.
Role khớp tập role hiện có trong backend (`JwtAuthFilter.ROLES`); không đổi schema database.

## Chuỗi còn lại và lý do giữ

Các literal cùng cách viết với member nhưng đang giữ vai trò khác:

| Chuỗi | Số literal còn lại | Lý do |
|---|---:|---|
| `customer`, `business` | 1, 2 | Khóa contract/template JSON trong prompt và definitions |
| `tool` | 3 | Role giao thức ChatMessage và tên nhãn Prometheus |
| `clarify`, `refuse` | 1, 1 | Khóa fallback YAML |
| `customer_only` | 3 | Hai nhãn guard, một khóa reply template |
| `unauthorized` | 1 | Nhãn guard |
| `unauthorized_branch` | 3 | Hai nhãn guard, một khóa reply template |
| `timeout` | 2 | Nhãn outcome/request failure |
| `backend_error` | 3 | Khóa fallback reply template |
| `search_cinemas` | 1 | Khóa reply template |
| `lookup_booking` | 1 | Tên attribute dùng với getattr, không phải giá trị tên tool |

Các chuỗi lặp khác được giữ theo nhóm:

- Khóa schema/tham số: `branch_id` (24), `movie_id` (15), `start_date`/`end_date` (10 mỗi loại),
  `per_page` (7), `cinema_id` (6), `showtime_id` (5), `seat_ids` (3), `data`, `id`, `title`,
  `cinemaId`, v.v. Đây là tên field, không phải tập giá trị nghiệp vụ.
- Nhãn guard/metric: `staff_reports_denied` (9), `movie_listing` (4),
  `ignored_late_behavior` (3), `self_info_fallback` (3), `client_error`, `server_error`, v.v.
  Không đổi tên hoặc tập nhãn đo lường.
- Khóa reply/config và tên thuộc tính: `clarify_generic`, `clarify_report_period`, `clarify_weeks`,
  `booking_none`, `booking_status_`, `business_heading`, `showtime_item`, `branch_catalogue`,
  `reply_templates.yaml`, v.v. Giữ nguyên giao diện với dữ liệu/config hiện có.
- `NET_ORDER_INCLUDING_CONCESSIONS` (5), `GROSS_CONCESSION_LINES` (3),
  `same_weekday_mean_min_max_8_completed_weeks` (2): cơ sở doanh thu và tên phương pháp,
  không thuộc các enum được yêu cầu. Không đoán thêm RevenueBasis hoặc ForecastMethod.
- `AVAILABLE` (2): trạng thái ghế, không phải MovieStatus. Các nhãn booking/payment như
  `PAID`, `PENDING`, `FAILED`, `CANCELLED` cũng không tự gộp vào enum khác.
- `LOW`, `MEDIUM`, `HIGH` chỉ được ánh xạ trong một file; không tạo enum chỉ dùng tại một file.
  Các alias `sang`, `trua`, `chieu`, `toi`, `dem` là luật đọc câu hỏi, không đồng nhất với
  bốn TimeSlot của backend.
- `Asia/Ho_Chi_Minh` (2), `NFC` (3), `NFD` (4), định dạng giờ: cấu hình/chuẩn thư viện,
  không phải enum nghiệp vụ cần tạo trong lần này.

Danh sách chi tiết theo đường dẫn và dòng nằm trong `source-audit.log` ở thư mục log bên dưới.

## Giá trị cần lưu ý từ code có sẵn

- `invalid`: sentinel behavior đã tồn tại khi chưa đọc được kết quả model hoặc không parse được.
  Nó nằm ngoài bốn giá trị Behavior được yêu cầu; giữ nguyên chuỗi, giữ `Answer.behavior: str`,
  không tự thêm `Behavior.INVALID` hoặc sửa câu trả lời/metric. Đây là điểm chưa đồng nhất
  cần quyết định riêng nếu sau này muốn đóng tập giá trị behavior.
- `clarify_branch` là lý do điều hướng hỏi lại và nhãn guard; không phải `ToolResult.error`.
  Không tự thêm vào ToolError.
- Hai tập phân quyền STAFF khác nhau là hiện trạng đã được người dùng yêu cầu giữ.
  Không coi đó là quyền cần đồng bộ hoặc lỗi cần sửa trong refactor này.

Không phát hiện giá trị gõ sai nào đủ bằng chứng để sửa trong phạm vi nhiệm vụ.
Draw.io trang 12–14 được đọc từ XML: có tên tool tương lai không hiện diện trong RC9/RC10.
Không thêm các tên đó vào ToolName. Tài liệu `ai/docs/architecture.md` còn ghi trạng thái scaffold,
không dùng trạng thái cũ đó làm bằng chứng implementation hiện tại.

## Kiểm thử và bằng chứng

Thêm duy nhất file test mới `tests/test_2026_12_23_enums.py`. File test cũ chỉ thay biến `allowed`
trong `test_2026_12_23_tools_architecture.py`, thêm `enums` và `permissions`; không đổi assert.

Test mới kiểm tra hợp tool RC9/RC10; parser đúng/sai/default và lỗi không lộ giá trị;
JSON/f-string/key serialization; toàn bộ bảng 4 role × 2 agent cho cả hai luật; context thực
được parse tại HTTP; 501 cho identity lạ; thứ tự lỗi mock; strict JSON/dict và từ chối bytes;
prompt đúng từng byte cho cả hai contract; và ranh giới import của enums.

Baseline trước sửa: **609 passed, 14 warnings**. Các warning là DeprecationWarning của torch
trong test training có sẵn. Không thay file training hay xử lý warning ngoài phạm vi.

Các lệnh bắt buộc chạy trong `cinezo-cinema-platform-ai`, theo thứ tự dưới đây, sau thay đổi
code cuối. Tất cả trả exit code 0:

| Lệnh | Kết quả thật |
|---|---|
| `.venv/bin/python -m ruff check .` | All checks passed! |
| `.venv/bin/python -m ruff format --check .` | 120 files already formatted |
| `.venv/bin/python -m mypy` | Success: no issues found in 80 source files |
| `.venv/bin/python deploy/write_release_manifest.py` | Thành công; cập nhật hai artifact release |
| `.venv/bin/python -m pytest -q` | 670 passed, 14 warnings in 9.90s |

61 test mới nằm trong file enum; bộ test cũ giữ nguyên assertion và tiếp tục qua toàn bộ.
Đối chiếu sau chạy: không có hash sai trong `source_sha256`; tám file nguồn mới đều có trong
manifest; cả hai contract và các file bị cấm sửa có hash bằng đầu phiên.

Log: `~/Documents/cinezo-log/2026-12-23-enum-refactor/`.
Bao gồm `baseline-pytest.log`, năm log lệnh bắt buộc, `source-audit.log`, `integrity.json`
và metadata exit code/thời gian. Không lưu log trong repo hoặc `/tmp`.

## Checkpoint bàn giao

- Đã triển khai enum, permissions, thay tham chiếu, giữ HTTP 501, thêm kiểm thử tương thích.
- Đã kiểm tra cấu trúc AST sau khi đổi member ngược về literal để rà soát thay đổi ngoài mục tiêu.
- Đã chạy release manifest sau code cuối; hai file release JSON/Markdown do script sinh được cập nhật.
- Hash contract RC9/RC10, bốn file source bị cấm sửa và hai notebook Data đang sửa dở được đối chiếu
  với đầu phiên. Các file `.env`, `.github/`, skill Antigravity và manual review CSV không có diff mới.
- Chưa commit/push/stash/chuyển nhánh hoặc sửa dữ liệu/module Data.
- Không còn blocker. Chưa chạy GPU/model/backend thật hoặc deploy; thay đổi này được xác minh
  bằng unit/integration/mock test và so sánh prompt, không đưa ra kết luận về hiệu năng.
- Bước tiếp: review diff và tích hợp theo workflow của người dùng; không tự commit/push.

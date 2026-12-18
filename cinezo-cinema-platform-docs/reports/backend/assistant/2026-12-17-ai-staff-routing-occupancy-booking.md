# AI service — STAFF, route customer, tra đơn và occupancy

Ngày 17/12/2026. Codex; branch dev/codeser. Phạm vi chỉ AI service, probe và báo cáo. Không sửa Backend, contracts/dataset/prompt train, không train lại, không sửa .env, không commit/push, không chuyển hoặc khôi phục branch. Giữ nguyên các thay đổi/staging có sẵn ngoài nhiệm vụ.

## Phân luồng

Config mới configs/business_routing.yaml chứa regex mã đơn, từ khóa báo cáo, occupancy và toàn chuỗi. Thứ tự:

1. Hội thoại tất định như cũ, nhận diện câu user cuối nguyên gốc: chào, cảm ơn, whoami, tài khoản. STAFF có lời chào/gợi ý riêng; whoami “Nhân viên quầy” + rạp được gán hoặc “chưa được gán rạp”. Không gọi model hoặc tool; whoami có thể đọc metadata danh mục rạp thật.
2. Business có mã BK + 8 chữ số, không phân biệt hoa thường: gọi lookup_booking bằng Bearer người dùng. Mã chuẩn hóa thành chữ hoa, không dùng nội suy đường dẫn ngoài định dạng cho phép. Không gọi model. Response chỉ lấy DTO whitelist; 404 và 403 có câu trả lời đúng yêu cầu. Schema, mã và rạp trả về được kiểm tra trước khi render; không đưa response thô vào model hoặc trace.
3. Business có từ khóa báo cáo: STAFF bị từ chối ngay bằng “Báo cáo chỉ dành cho quản lý.”, không gọi mạng hoặc model; ADMIN/MANAGER tiếp tục prompt/tools business hiện có.
4. Còn lại đi qua prompt/tools customer đúng định dạng train. Giữ nguyên role tin cậy và Bearer; chỉ executor context có cờ nội bộ routed_customer được phép dùng customer tools với role STAFF/MANAGER/ADMIN. Cờ không có trong Request nên không thể tự gửi từ API. Context customer/ADMIN tự tạo không qua router vẫn bị từ chối như test cũ. get_my_bookings bị chặn trước executor ngoài CLIENT, đồng thời executor có kiểm tra độc lập.

Khi route customer và có branch_id, nếu câu không nhắc rạp nào khớp danh mục thật thì nối “ ở {tên rạp}”. Nếu danh mục lỗi hoặc không có ID, không đoán tên. Rạp được nhắc rõ vẫn được giữ; tra cứu công khai không bị áp giới hạn báo cáo. Trace giữ agent nguồn, role/branch tin cậy, pipeline_agent, route, original_question và question thực sự đưa vào model. Câu ghép/rewrite đi qua toàn bộ guards grounding, lặp, giới hạn tool và late_behavior hiện có.

Ghép ngữ cảnh clarify tối đa hai lần được áp trước phân luồng cho business lẫn customer. Prompt train không đổi. Basic intent vẫn nhận diện trên câu cuối nguyên gốc, không bị câu ghép lấn át.

```mermaid
flowchart TD
    A[Câu hỏi và context tin cậy] --> B{Intent hội thoại?}
    B -->|Có| C[Template theo role]
    B -->|Không, business| D{Mã đơn hay báo cáo?}
    D -->|Mã đơn| E[API đơn có scope]
    D -->|Báo cáo| F[Chặn STAFF hoặc tools business]
    D -->|Khác| G[Customer prompt và tools]
    G --> H[Bearer thật và chặn vé cá nhân ngoài CLIENT]
```

## Occupancy

get_occupancy_report hiện là báo cáo kết thúc ngay sau tool như các báo cáo khác. Tham số start_date/end_date/branch_id thành startDate/endDate/cinemaId. Request dùng GET /api/admin/dashboard/reports/occupancy, Bearer người dùng, không chuyển cookie hoặc theo redirect. MANAGER bị ép ID tin cậy; tên/ID rạp khác hoặc toàn chuỗi tiếp tục bị unauthorized_branch. ADMIN nhận diện “các chi nhánh”/“chi nhánh nào” là phạm vi toàn chuỗi thay vì tên rạp chưa biết.

Response được kiểm schema nghiêm ngặt, số không âm/hữu hạn và startDate/endDate/cinemaId trùng request. Template hiển thị tên rạp, khoảng dd/MM/yyyy, số suất, ghế bán/sức chứa, phần trăm một chữ số thập phân và tối đa 5 phim. Không có suất và không có ghế bán có thông báo riêng. HTTP 400 dùng câu chọn khoảng ngày hợp lệ/tối đa 92 ngày; HTTP 403 vẫn refuse quyền rạp.

Nếu model gọi occupancy trong câu không có từ khóa occupancy/lấp đầy/công suất/kín chỗ/tỷ lệ ghế, đổi thành get_branch_performance và giữ nguyên arguments, ghi occupancy_to_branch_performance trước khi áp scope/schema. Không loại tham số để né validation.

Backend không có filter movieId cho occupancy dù contract model có movie_id tùy chọn. Lời gọi occupancy kèm movie_id trả not_available thay vì bỏ filter và trả sai tổng toàn rạp. forecast_revenue, predict_occupancy, get_promotion_performance vẫn not_available.

## Tra đơn

GET /api/admin/bookings/assistant/{bookingCode} dùng Bearer thật. ADMIN có thể xem mọi rạp; MANAGER/STAFF phải khớp cinemaId tin cậy trong response. STAFF không có rạp vẫn gửi request để backend trả 404; nếu backend trả dữ liệu ngoài scope sẽ bị loại. Không gửi hoặc render email/sđt/token/giao dịch/QR/ticketCode từ trường dư trong JSON.

Render mã đơn, trạng thái và thanh toán tiếng Việt, phim, rạp, phòng, giờ dd/MM/yyyy HH:mm, ghế, combo, tổng VND, tên đã che. Lookup tất định được ghi result và route booking; không có model tool call trong tool_calls.

## Probe và giới hạn filesystem

Đã đọc ~/Documents/cinezo-log/2026-12-16-assistant-probe.py và chuẩn bị bản cập nhật tại cinezo-cinema-platform-ai/scripts/2026-12-16-assistant-probe.py. Có persona staff (STAFF_TOKEN, STAFF_BRANCH mặc định 1), đủ s01–s07, m15–m17, a09–a10. Các case cũ được giữ; m08 cập nhật kỳ vọng occupancy đã có API.

Token chỉ lấy từ biến môi trường (gồm CINEZO_ASSISTANT_INTERNAL_TOKEN), không đọc hoặc sửa .env. Redact token của tất cả persona và internal token khỏi row JSON, Markdown và nội dung console. Test probe dùng HTTP stub, không token thật hoặc mạng/model thật.

Đã thử ghi đường dẫn gốc theo yêu cầu nhưng filesystem sandbox trả OSError (read-only). Không yêu cầu nâng quyền hoặc ghi đè file bằng cơ chế khác. Bản cập nhật đầy đủ và đã kiểm tra nằm trong repo. Cài vào vị trí gốc trên máy người dùng:

```sh
cp /data/projects/cinezo-cinema-platform/cinezo-cinema-platform-ai/scripts/2026-12-16-assistant-probe.py ~/Documents/cinezo-log/2026-12-16-assistant-probe.py
```

## File sửa trong module AI

- configs/business_routing.yaml (mới): regex và từ khóa route/occupancy/chain.
- configs/reply_templates.yaml: STAFF, tra đơn, occupancy, lỗi và trạng thái tiếng Việt.
- src/cinezo_ai/assistant/routing.py (mới): đọc config và nhận diện route.
- src/cinezo_ai/assistant/read_api.py (mới): DTO whitelist, kiểu dữ liệu và kiểm scope response.
- src/cinezo_ai/assistant/app.py: business/STAFF nullable branch, ghép clarify cho business.
- src/cinezo_ai/assistant/dialogue.py: whoami STAFF.
- src/cinezo_ai/assistant/guards.py: phạm vi toàn chuỗi từ config, bao gồm các chi nhánh.
- src/cinezo_ai/assistant/orchestrator.py: route, rewrite, guard customer_only và occupancy_to_branch_performance, trace.
- src/cinezo_ai/assistant/tools.py: context nội bộ routed_customer, Bearer, API đơn/occupancy và kiểm dữ liệu.
- src/cinezo_ai/reply_renderer.py: render báo cáo occupancy/đơn tất định.
- tests/test_2026_12_17_business_routes.py (mới): 44 ca route/quyền/API/response lỗi/whoami/probe.
- tests/test_2026_12_15_assistant_business.py: STAFF được chấp nhận; bỏ occupancy khỏi danh sách chưa hỗ trợ vì đã có API, được bao phủ bằng test mới.
- tests/test_2026_12_15_manager_branch_scope.py: câu self-reference không có metric được thêm “doanh thu” để test đúng guard báo cáo, không đi public route theo quy tắc mới.
- tests/test_2026_12_15_terminal_tool_results.py: thay case not_available occupancy bằng promotion còn chưa hỗ trợ; các assertion dừng model giữ nguyên.
- scripts/2026-12-16-assistant-probe.py (bản cập nhật trong repo, chưa thay được bản ~/Documents).

## Kiểm chứng và checkpoint

Ruff check PASS; ruff format --check PASS (48 file); mypy PASS (23 source file). Hồi quy: 319 passed, 1 deselected, 15 warnings Torch/NVML. Các test exact prompt RC9 và customer cũ vẫn pass. Không tải adapter hoặc chạy model GPU thật; HTTP được MockTransport/stub.

Đã chạy full pytest theo yêu cầu với timeout 30 giây: exit 124, chưa có kết quả toàn bộ. Chẩn đoán test cũ test_2026_12_15_assistant_service.py::test_api bằng -vv và faulthandler xác nhận treo trong Starlette TestClient.__enter__/AnyIO trước khi vào endpoint; lượt riêng timeout 12 giây. Không sửa/xóa test đó; chỉ deselect đúng test này khi xác minh phần còn lại. Log: /tmp/cinezo-2026-12-17-ai-full-tests.log và /tmp/cinezo-2026-12-17-ai-testclient.log.

Lệnh từ module AI:

```sh
UV_CACHE_DIR=/tmp/cinezo-uv-cache uv run --offline --group dev ruff check .
UV_CACHE_DIR=/tmp/cinezo-uv-cache uv run --offline --group dev ruff format --check .
UV_CACHE_DIR=/tmp/cinezo-uv-cache uv run --offline --group dev mypy
HF_HUB_OFFLINE=1 UV_CACHE_DIR=/tmp/cinezo-uv-cache uv run --offline --group train --group serve pytest -q tests/test_2026_12_17_business_routes.py
HF_HUB_OFFLINE=1 UV_CACHE_DIR=/tmp/cinezo-uv-cache timeout 30s uv run --offline --group train --group serve pytest -q
HF_HUB_OFFLINE=1 UV_CACHE_DIR=/tmp/cinezo-uv-cache uv run --offline --group train --group serve pytest -q --deselect tests/test_2026_12_15_assistant_service.py::test_api
```

Trạng thái READY_FOR_REVIEW cho AI implementation. Bước tiếp: copy probe bằng lệnh trên, chạy full pytest ngoài sandbox; khởi động lại AI và chạy probe bằng token môi trường để kiểm thử model/backend thật. Không chạy probe thật trong lượt này. Blocker còn lại: không thể ghi script gốc ~/Documents trong sandbox; TestClient full-suite chưa chạy xong tại đây. Backend không phát sinh thay đổi working-tree từ lượt này.

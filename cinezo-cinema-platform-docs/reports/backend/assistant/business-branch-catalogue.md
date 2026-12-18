# Business Assistant — danh mục chi nhánh khi chạy thật

Ngày: 15/12/2026. Agent: Codex, Backend Engineer; phạm vi AI được người dùng giao trực tiếp. Branch hiện tại: `dev/codeser`. Không tạo branch, commit hoặc sửa `.env`. Working tree đã có thay đổi của công việc trước; giữ nguyên các thay đổi ngoài nhiệm vụ.

## Vấn đề và kết quả

Prompt và guard trước đây đọc ID/tên từ CSV demo, khiến MANAGER của rạp thật bị hỏi lại hoặc từ chối sai. Backend executor hiện lấy danh mục từ GET `/api/public/cinemas?page=1&perPage=50`, tiếp tục phân trang theo `meta.total`. Kiểm tra `data` là danh sách, ID là số nguyên dương không trùng, tên là chuỗi không rỗng. Dữ liệu sai hoặc trang chưa đầy đủ không được sử dụng như danh mục hợp lệ.

Danh mục bất biến được cache trong bộ nhớ từng executor trong 600 giây, có lock để tránh nhiều request tải đồng thời. Alias gồm tên đầy đủ và tên bỏ từ Cinezo. Request công khai không chuyển cookie, không thêm Bearer của người dùng, không theo redirect. Cache hết hạn được tải lại; tải lỗi trả danh mục rỗng, không dùng CSV demo hoặc cache đã hết hạn. Lần chat sau có thể thử tải lại.

Một snapshot danh mục được dùng cho cả prompt và guard trong mỗi câu hỏi. Runtime backend không đọc CSV danh mục; CSV chỉ là mặc định cho mock và các test so khớp train.

```mermaid
flowchart TD
    A[Business chat] --> B[Executor catalogue]
    B --> C{Cache còn hạn?}
    C -->|Có| D[Snapshot danh mục]
    C -->|Không| E[GET public cinemas]
    E -->|Hợp lệ| D
    E -->|Lỗi| F[Danh mục rỗng]
    D --> G[Prompt và guard]
    F --> G
    G --> H[Kiểm tra phạm vi báo cáo]
```

## Phạm vi và tình huống lỗi

- Directory giữ định dạng train: `- {id}: {name} (alias: ...)`. ADMIN thấy toàn bộ danh mục; MANAGER chỉ thấy chi nhánh được cấp. Nếu không có ID tương ứng, vẫn giữ `branches=str(branch_id)` và directory rỗng.
- MANAGER gọi báo cáo bằng ID tin cậy. Tên xác định được thuộc rạp khác, yêu cầu toàn chuỗi hoặc ID model khác ID tin cậy tiếp tục bị `unauthorized_branch`. Tên không khớp danh mục và cách tự xưng được bỏ qua, luôn ép ID tin cậy; MANAGER không nhận clarify_branch từ guard phạm vi. Khi không tải được danh mục, vẫn ép ID tin cậy; quyền cuối cùng vẫn do backend kiểm tra.
- ADMIN nêu tên phải có duy nhất một chi nhánh khớp trong snapshot. Không tồn tại, nhiều kết quả, ID model mâu thuẫn hoặc danh mục lỗi thì `clarify_branch`, không gọi báo cáo. ID được nêu trực tiếp và phạm vi toàn chuỗi giữ nguyên quy tắc trước đó.
- Không còn lookup ADMIN riêng biệt theo từng tên; tránh prompt và guard dùng hai nguồn khác nhau. Các tool chưa hỗ trợ vẫn không gọi API báo cáo; việc tải danh mục công khai diễn ra lúc dựng prompt business.

## File thay đổi trong nhiệm vụ

Các đường dẫn dưới đây thuộc `cinezo-cinema-platform-ai/`:

- `src/cinezo_ai/assistant/tools.py`: tải/kiểm tra/phân trang/cache danh mục backend.
- `src/cinezo_ai/assistant/prompt.py`: nhận danh mục, giữ mặc định demo cho mock/test.
- `src/cinezo_ai/assistant/guards.py`: nhận cùng danh mục để tìm tên/alias; nhận diện tên chưa biết sau rạp, chi nhánh, Cinezo và quận có số.
- `src/cinezo_ai/assistant/orchestrator.py`: dùng chung snapshot cho prompt/guard và phân giải ADMIN; giữ ID MANAGER khi danh mục lỗi.
- `tests/test_2026_12_15_assistant_business.py`: fixture demo tường minh cho các test cũ; cập nhật test lookup để kiểm tra danh mục chung; thêm 19 trường hợp với tên/ID thật, lỗi API/schema, TTL, phân trang và refresh lỗi. Test RC9 nguyên bản được giữ nguyên.

## Kiểm chứng và checkpoint

- Ruff lint: PASS. Ruff format: PASS, 39 file. Mypy: PASS, 20 source file.
- Business: 65 passed, gồm test prompt RC9 so khớp từng ký tự.
- Hồi quy chạy với bộ lọc loại riêng `test_api`: 198 passed, 1 deselected, 15 warnings Torch/NVML.
- Chạy toàn bộ: BLOCKED tại `test_2026_12_15_assistant_service.py::test_api` trong FastAPI TestClient. Lượt chẩn đoán có giới hạn 45 giây; stack trace lưu `/tmp/cinezo-branch-regression.log`. Không thay đổi, xóa hoặc làm yếu test này. Chưa xác định nguyên nhân gốc của việc treo.
- Không chạy backend Java vì không thay đổi Java; chưa chạy model thật hoặc gọi backend thật. Test HTTP sử dụng MockTransport.
- Trạng thái: implementation và kiểm thử business đã xác minh; toàn bộ suite còn blocker TestClient. Bước tiếp theo: chạy toàn bộ suite trong môi trường hỗ trợ TestClient và kiểm thử end-to-end với backend thật.

Lệnh từ thư mục `cinezo-cinema-platform-ai`:

```sh
UV_CACHE_DIR=/tmp/cinezo-uv-cache uv run --offline --group dev ruff check .
UV_CACHE_DIR=/tmp/cinezo-uv-cache uv run --offline --group dev ruff format --check .
UV_CACHE_DIR=/tmp/cinezo-uv-cache uv run --offline --group dev mypy
HF_HUB_OFFLINE=1 UV_CACHE_DIR=/tmp/cinezo-uv-cache uv run --offline --group train --group serve pytest -q tests/test_2026_12_15_assistant_business.py
HF_HUB_OFFLINE=1 UV_CACHE_DIR=/tmp/cinezo-uv-cache uv run --offline --group train --group serve pytest -q -k 'not test_api'
HF_HUB_OFFLINE=1 UV_CACHE_DIR=/tmp/cinezo-uv-cache timeout 45s uv run --offline --group train --group serve pytest -vv -o faulthandler_timeout=20
```

Dùng cache UV trong `/tmp` vì cache mặc định của host chỉ đọc trong sandbox.


## Bản sửa MANAGER tự xưng — 15/12/2026

Trace `23572e8f897e49abb44a835467003cc6` xác nhận câu “Doanh thu chi nhánh tôi tháng này” bị guard clarify_branch chặn dù model đã gọi đúng ID 1 và khoảng ngày 01–15/12/2026. Đã bỏ toàn bộ nhánh whitelist tự xưng trong orchestrator. MANAGER còn thiếu branch_id tin cậy vẫn bị từ chối như trước; yêu cầu toàn chuỗi/toàn hệ thống, ID chi nhánh khác được nhận diện hoặc ID model khác đều bị unauthorized_branch. Các trường hợp còn lại luôn được ép ID tin cậy. Logic ADMIN không đổi.

File sửa trong lượt này: `src/cinezo_ai/assistant/orchestrator.py`, thêm `tests/test_2026_12_15_manager_branch_scope.py` trong module AI, và cập nhật báo cáo này. Test mới dùng MockTransport và danh mục đầy đủ gồm Nguyễn Huệ ID 1, Hai Bà Trưng ID 2; bao phủ 11 ca, gồm đủ các câu người dùng yêu cầu, toàn hệ thống, tên không biết, ID model sai và lỗi danh mục. Trước sửa: 5 failed / 6 passed, tái hiện đúng lỗi. Không sửa `.env`, không commit/push hoặc chuyển branch.

Lệnh xác minh bổ sung từ module AI:

```sh
HF_HUB_OFFLINE=1 UV_CACHE_DIR=/tmp/cinezo-uv-cache uv run --offline --group train --group serve pytest -q tests/test_2026_12_15_manager_branch_scope.py tests/test_2026_12_15_assistant_business.py
HF_HUB_OFFLINE=1 UV_CACHE_DIR=/tmp/cinezo-uv-cache uv run --offline --group train --group serve pytest -q --deselect tests/test_2026_12_15_assistant_service.py::test_api
```

Kết quả sau sửa: Ruff lint/format và mypy PASS; test MANAGER + business 76 passed; hồi quy 233 passed, 1 deselected (TestClient đã ghi nhận blocker ở các lượt trước), 15 warnings Torch/NVML. git diff --check PASS. Checkpoint: READY_FOR_REVIEW; chưa chạy model/backend thật. Bước tiếp theo: chạy toàn bộ pytest ngoài sandbox và thử lại câu trong trace với runtime thật.

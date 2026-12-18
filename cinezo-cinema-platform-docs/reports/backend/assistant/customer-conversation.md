# Customer Assistant — hội thoại và kết quả rỗng

Ngày 15/12/2026. Agent Codex; branch `dev/codeser`. Phạm vi: trải nghiệm customer trong AI runtime, theo yêu cầu trực tiếp của người dùng. Không train, không sửa prompt/contracts/dataset train, không commit/push, không đổi branch hoặc sửa `.env`.

## Bằng chứng và hành vi

Đã đọc 8 dòng cuối `~/Documents/cinezo-log/assistant-traces/2026-12-15-assistant-traces.jsonl`. Các ca lỗi gồm danh sách rạp rỗng tiếp tục được đưa vào model để hỏi ngày, câu trả lời ngày mất câu hỏi gốc, booking_reference thiếu căn cứ, confirmation không phù hợp và thông báo not_available nối vào danh sách phim hợp lệ.

1. API customer dựng một câu user duy nhất từ lịch sử request. Chỉ ghép khi assistant liền trước khớp chính xác một template clarify, có user ngay trước đó. Duyệt ngược tối đa hai chu kỳ user–clarify–user; không lưu phiên. Không áp dụng cho business hoặc template confirmation. Trace có `original_question` và `question`; cả hai được redact theo cơ chế cũ.
2. Guard thay clarify confirmation của customer trong mọi trường hợp; booking_reference chỉ được giữ khi có từ vé/mã/đặt/booking sau chuẩn hóa. Reply hướng dẫn cố định theo yêu cầu và event `unsupported_customer_clarify` được ghi trace. Template confirmation được loại khỏi bản template runtime customer, vẫn giữ trong cấu hình dùng chung cho business và bộ kiểm tra taxonomy.
3. Khi search_cinemas trả `data=[]`, hoặc search_movies có title trả `data=[]`, dừng vòng model ngay. Reply nêu từ khóa không tìm thấy; rạp gợi ý từ danh mục API thật có cache, tối đa 10 tên. Phim gợi ý qua search_movies status NOW_SHOWING, tối đa 5 tên. Mock dùng executor mock. Tra gợi ý lỗi thì chỉ giữ câu không tìm thấy. Lookup gợi ý là tra cứu phụ tất định, không phải lời gọi tool do model tạo nên không đưa vào `Answer.tool_calls` hoặc lượt model mới.
4. Thêm refuse reason no_results theo câu yêu cầu. Customer tool ngoài catalogue không được executor thực thi; được biểu diễn nội bộ như not_available. Khi có kết quả hợp lệ khác thì bỏ thông báo không hỗ trợ. Nếu chỉ có tool không hỗ trợ, vẫn hiển thị câu đang phát triển. Quy tắc bỏ thông báo chỉ áp dụng customer.

```mermaid
flowchart TD
    A[Lịch sử trong request] --> B[Ghép tối đa hai clarify]
    B --> C[Model với một câu user]
    C --> D{Kết quả}
    D -->|Clarify thiếu căn cứ| E[Hướng dẫn cố định]
    D -->|Tra cứu rỗng| F[Gợi ý từ API rồi dừng]
    D -->|Tool hợp lệ| G[Render kết quả]
    G --> H[Bỏ thông báo tool chưa hỗ trợ nếu có kết quả]
```

## File đã sửa

Trong `cinezo-cinema-platform-ai/`:

- `src/cinezo_ai/assistant/app.py`: ghép ngữ cảnh stateless và chuyển câu gốc để trace.
- `src/cinezo_ai/assistant/guards.py`: guard clarify và câu hướng dẫn customer.
- `src/cinezo_ai/assistant/orchestrator.py`: dừng kết quả rỗng, gợi ý tất định, lọc template customer và thông báo không hỗ trợ, trace câu gốc/câu đã ghép.
- `configs/reply_templates.yaml`: thêm refuse no_results.
- `tests/test_2026_12_15_customer_conversation.py`: 24 test mới, Fake LLM/mock executor/MockTransport, không nạp GPU. Gồm ghép chính xác, giới hạn hai lần, trace, các câu trong log, danh mục thật, lỗi mạng, giới hạn số tên và tool không hỗ trợ.
- `tests/test_2026_12_15_assistant_display.py`: bổ sung assertion template no_results.
- `tests/test_2026_12_15_assistant_guards.py`: fixture search_movies trả phim tồn tại để giữ ý nghĩa của test chống lặp và cảnh báo title; giữ nguyên assertion.

## Kiểm chứng và checkpoint

- Ruff check PASS; format PASS (40 file); mypy PASS (20 source file).
- Test mới: 24 passed.
- Hồi quy: 222 passed, 1 deselected, 15 warnings Torch/NVML. Bao gồm business và test exact prompt RC9.
- Chạy đầy đủ bằng timeout 25 giây: treo tại TestClient cũ, mã thoát 124. Sau đó chỉ loại chính xác `tests/test_2026_12_15_assistant_service.py::test_api` để chạy phần còn lại; test API mới gọi endpoint trực tiếp vẫn được chạy. Không xóa hoặc sửa test TestClient bị treo.
- Chưa kiểm thử model/backend thật end-to-end. Trạng thái READY_FOR_REVIEW với giới hạn kiểm thử TestClient nêu trên. Bước tiếp: chạy lại toàn bộ suite ngoài sandbox và thử các câu trong log với model/backend thật.

Lệnh từ thư mục AI:

```sh
UV_CACHE_DIR=/tmp/cinezo-uv-cache uv run --offline --group dev ruff check .
UV_CACHE_DIR=/tmp/cinezo-uv-cache uv run --offline --group dev ruff format --check .
UV_CACHE_DIR=/tmp/cinezo-uv-cache uv run --offline --group dev mypy
HF_HUB_OFFLINE=1 UV_CACHE_DIR=/tmp/cinezo-uv-cache uv run --offline --group train --group serve pytest -q tests/test_2026_12_15_customer_conversation.py
HF_HUB_OFFLINE=1 UV_CACHE_DIR=/tmp/cinezo-uv-cache timeout 25s uv run --offline --group train --group serve pytest -q
HF_HUB_OFFLINE=1 UV_CACHE_DIR=/tmp/cinezo-uv-cache uv run --offline --group train --group serve pytest -q --deselect tests/test_2026_12_15_assistant_service.py::test_api
```

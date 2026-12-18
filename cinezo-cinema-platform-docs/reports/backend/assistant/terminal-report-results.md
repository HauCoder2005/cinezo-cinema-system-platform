# Kết quả báo cáo business và hành vi model lượt sau

Ngày 15/12/2026. Agent: Codex. Branch: `dev/codeser`. Phạm vi: orchestrator, render template và test AI. Không train lại, không sửa prompt train, `.env`, không commit/push hoặc chuyển branch.

## Bằng chứng và thay đổi

Đã đọc trace `56c6a266f98c4d6e8342f1b02a01e9ca` trong `~/Documents/cinezo-log/assistant-traces/2026-12-15-assistant-traces.jsonl`. MANAGER ID 1 đã nhận báo cáo Nguyễn Huệ đúng ngày 01–15/12/2026 với toàn bộ chỉ số 0; clarify metric từ lượt model thứ hai ghi đè reply.

- Sau bước tool business thành công với get_revenue_report, compare_revenue_periods, get_branch_performance, get_movie_performance, vòng model kết thúc và render template. Batch được thực thi trong giới hạn cũ; compare vẫn thực hiện đủ hai request báo cáo. not_available và unauthorized tiếp tục kết thúc bằng template như trước.
- Cả customer và business bỏ qua clarify/refuse của model khi trước đó đã có ToolResult ok chứa dữ liệu. Trace ghi event `ignored_late_behavior`, step và behavior bị bỏ qua. Kết quả được render như behavior tool. Payload `data=[]` không được tính là đã có dữ liệu; payload báo cáo có các số 0 vẫn có dữ liệu. Guard quyền tại tool executor/orchestrator tiếp tục có hiệu lực.
- Khi cả totalRevenue, totalTicketsSold, totalPaidBookings đều bằng 0, render vẫn giữ đủ tiêu đề phạm vi, ngày dd/MM/yyyy, doanh thu, số vé, số đơn; thêm template business_no_revenue: “Chưa phát sinh doanh thu trong khoảng này.” Không xem số 0 là lỗi hoặc thiếu dữ liệu. Báo cáo so sánh vẫn hiển thị cả hai giai đoạn và xử lý baseline 0 như trước.

```mermaid
flowchart TD
    A[Model đề xuất tool] --> B[Kiểm quyền và thực thi]
    B --> C{Báo cáo business thành công?}
    C -->|Có| D[Render template và kết thúc]
    C -->|Không, tiếp tục được| E[Lượt model tiếp theo]
    E --> F{Clarify hoặc refuse sau dữ liệu hợp lệ?}
    F -->|Có| G[Ghi ignored_late_behavior]
    G --> D
    F -->|Không| H[Xử lý theo luồng hiện có]
```

## File thay đổi

Trong module AI:

- `src/cinezo_ai/assistant/orchestrator.py`: kết thúc báo cáo và guard hành vi muộn.
- `src/cinezo_ai/reply_renderer.py`: render thông báo báo cáo toàn số 0.
- `configs/reply_templates.yaml`: template business_no_revenue.
- `tests/test_2026_12_15_terminal_tool_results.py`: 11 test mới, Fake LLM và MockTransport, không GPU.
- `tests/test_2026_12_15_assistant_business.py`: test redaction sau báo cáo cập nhật assertion một lần model theo hành vi mới; test chống lặp customer giữ nguyên.

## Kiểm chứng và checkpoint

Test mới tái hiện trước sửa: 7 failed, 1 passed. Sau sửa và bổ sung kiểm tra rỗng/unauthorized/not_available: 11 passed. Ruff check, format (42 file), mypy (20 source file) PASS. Không chạy model/backend thật. Test RC9 exact prompt nằm trong bộ hồi quy, không sửa.

Lệnh từ thư mục AI:

```sh
UV_CACHE_DIR=/tmp/cinezo-uv-cache uv run --offline --group dev ruff check .
UV_CACHE_DIR=/tmp/cinezo-uv-cache uv run --offline --group dev ruff format --check .
UV_CACHE_DIR=/tmp/cinezo-uv-cache uv run --offline --group dev mypy
HF_HUB_OFFLINE=1 UV_CACHE_DIR=/tmp/cinezo-uv-cache uv run --offline --group train --group serve pytest -q tests/test_2026_12_15_terminal_tool_results.py
HF_HUB_OFFLINE=1 UV_CACHE_DIR=/tmp/cinezo-uv-cache uv run --offline --group train --group serve pytest -q --deselect tests/test_2026_12_15_assistant_service.py::test_api
```

TestClient cũ bị treo trong sandbox ở các lượt trước, không chạy lại và không sửa test đó trong lượt này. Chỉ loại chính xác test này khỏi hồi quy. Bước tiếp theo: chạy toàn bộ pytest ngoài sandbox và thử lại câu trong trace với runtime thật.

Kết quả hồi quy cuối: 244 passed, 1 deselected, 15 warnings Torch/NVML; git diff --check PASS. Trạng thái READY_FOR_REVIEW, giới hạn TestClient như trên.

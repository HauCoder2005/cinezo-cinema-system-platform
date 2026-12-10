# ADR 0003 — Tool contract dùng JSON Schema

- Trạng thái: Accepted
- Ngày: 2026-12-10
- Phạm vi: `cinezo_data.models`, `contracts/tools.yaml`, reader tối thiểu trong `cinezo_ai`

## Bối cảnh

Catalogue cũ có `endpoint` đơn lẻ và `ToolParameter` dạng phẳng. Một tool có thể cần nhiều endpoint, trong khi Qwen function calling cần JSON Schema object. Metadata của data sẽ tăng theo nghiên cứu mà không được làm vỡ AI.

## Quyết định

Thay `endpoint` bằng danh sách `backend_mapping` gồm method/path/controller/exists/notes. `ToolSpec` và `ToolCatalogue` giữ `frozen=True`, `extra=forbid`, version `0.1.0`. `parameters` được kiểm bằng Draft 2020-12 và bắt buộc `type: object`, `properties`. Chặn caller identity (`user_id`, `customer_id`, `account_id`, `session_id`, `staff_id`); cho phép `branch_id` là bộ lọc có kiểm scope ở backend. Kiểm status với `exists`, tên tool duy nhất, tham chiếu distractor hợp lệ, vai trò không rỗng. `read_only=True` cho mọi tool.

AI đọc cùng YAML bằng model tối thiểu (`name`, `agent`, `description`, `parameters`, `allowed_roles`) với `extra=ignore`; AI không import data.

## Hệ quả

Các route `exists: false` là đề xuất, không được executor gọi. `available` chỉ có ý nghĩa endpoint đã có, vẫn cần lớp executor kiểm principal và quyền. `needs_change` bao gồm lỗi scope dashboard đã quan sát trong `DashboardService`. `ToolParameter` dạng phẳng chỉ còn là projection phục vụ phân tích.

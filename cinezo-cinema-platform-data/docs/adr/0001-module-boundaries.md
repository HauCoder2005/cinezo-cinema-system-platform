# ADR 0001 — Ranh giới module data và ai

| Thuộc tính | Nội dung |
|---|---|
| Trạng thái | Accepted (giai đoạn khung) |
| Ngày | 2026-12-10 |
| Phạm vi | `cinezo-cinema-platform-data`, `cinezo-cinema-platform-ai` |

## Bối cảnh

Hai Agent (Cinezo Assistant, Business Copilot) dùng chung Qwen qua function calling. Cần một pipeline
tạo dataset (xLAM 60k + kịch bản tiếng Việt Cinezo) và một pipeline đánh giá model. Nếu hai việc nằm
chung một codebase không có ranh giới, bước đánh giá dễ chia lại dữ liệu, đọc nhầm benchmark khi
tinh chỉnh, hoặc phụ thuộc vào code nội bộ của pipeline dữ liệu.

AGENTS.md mục 4.4 ghi Data Engineering, ML và AI Engineering nằm trong project Data và không tạo project
độc lập ngoài kiến trúc đã thống nhất. Draw.io trang 20 tách ba package `cinezo-data`, `cinezo-ml`,
`cinezo-ai`. Người dùng đã phê duyệt (2026-12-10) tạo thư mục gốc riêng `cinezo-cinema-platform-ai`.

## Quyết định

- `cinezo-cinema-platform-data` **sản xuất**: ingest, chuẩn hóa, kiểm chất lượng, EDA, chia tập, đóng gói release.
- `cinezo-cinema-platform-ai` **tiêu thụ**: load release, chạy Qwen, chấm điểm. Không sửa, không chia lại dataset.
- `cinezo_ai` không import `cinezo_data`. Hai bên chỉ gặp nhau qua:
  - `contracts/sample.schema.json` và `contracts/tools.yaml` (do data sở hữu);
  - `datasets/releases/<version>/` cùng `manifest.json` (sha256, schema version, tools version).
- Mỗi module có `pyproject.toml`, môi trường `uv` và `Makefile` riêng.
- Benchmark tách trước mọi bước chia; ai từ chối dùng `benchmark/` cho training.

## Hệ quả

- ai khai báo lại model đọc (`EvalSample`, `ToolDefinition`) thay vì import `Sample`, `ToolSpec`.
  Đổi contract phải tăng `schema_version`; ai kiểm `SUPPORTED_SCHEMA_VERSION` khi load.
- Có thể thay pipeline dữ liệu hoặc runtime model độc lập, miễn giữ contract.
- ai đọc release bằng đường dẫn cấu hình (`paths.data_module`), không cần cài package data.
- `tests/test_scaffold.py` của ai kiểm bằng AST rằng không có import `cinezo_data`.

## Phương án đã cân nhắc

| Phương án | Lý do không chọn |
|---|---|
| Một package chung data + ai | Không ngăn được evaluator chia lại hoặc đọc benchmark khi training |
| ai import model của data | Ràng buộc phiên bản code; contract thật là file JSON, không phải class Python |
| `ai/` nằm trong project Data | Tuân thủ AGENTS.md 4.4 nhưng lệch Draw.io trang 20; người dùng chọn thư mục gốc riêng |

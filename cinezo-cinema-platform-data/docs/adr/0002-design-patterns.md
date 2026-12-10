# ADR 0002 — Design pattern cho module data và ai

| Thuộc tính | Nội dung |
|---|---|
| Trạng thái | Accepted (giai đoạn khung) |
| Ngày | 2026-12-10 |
| Phạm vi | `cinezo_data`, `cinezo_ai` |

## Bối cảnh

Pipeline cần đổi được nguồn dữ liệu, thuật toán outlier/chia tập và runtime model mà không sửa code gọi,
đồng thời tránh dựng abstraction không có vấn đề cụ thể (AGENTS.md mục 10.1). Chỉ dùng các pattern dưới
đây; thêm pattern mới cần một vấn đề cụ thể và một ADR mới.

## Quyết định

| Pattern | Vị trí | Vấn đề giải quyết | Ghi chú |
|---|---|---|---|
| Settings object | `cinezo_data/config.py` (`Settings`), `cinezo_ai/config.py` (`ExperimentConfig`) | Không hardcode đường dẫn, seed, ngưỡng, token budget, version thí nghiệm | Settings đọc env `CINEZO_DATA_*`; ExperimentConfig đọc YAML để mỗi lần chạy có một file cấu hình được version |
| Immutable domain model | `cinezo_data/models.py` | Một định dạng `Sample` chung cho xLAM và kịch bản Cinezo; không bước nào sửa ngầm mẫu của bước trước | Pydantic `frozen=True, extra="forbid"`; phản chiếu `sample.schema.json`, test đối chiếu tên trường |
| Protocol + Repository | `DatasetSource` (`sources.py`), `LLMClient` (`llm.py`) | Đổi Hugging Face ↔ file local, Ollama ↔ transformers/vLLM mà không sửa adapter/evaluator | Dùng `typing.Protocol` (structural), không bắt kế thừa |
| Proxy | `CachedSource` | Không tải lại dataset mỗi lần chạy; khóa cache theo `name` + `revision` | Cùng interface `DatasetSource` nên trong suốt với code gọi |
| Adapter | `XlamAdapter`, `ScenarioAdapter` | Mỗi nguồn có cấu trúc riêng (xLAM chuỗi JSON, kịch bản templates × slots) | `adapt` trả `Iterator[Sample]` vì một kịch bản sinh nhiều mẫu |
| Specification | `QualityRule` (`quality.py`) | Mỗi rule nhỏ, test riêng, bật/tắt bằng danh sách truyền vào `run_rules` | Rule trả `RuleResult`, không sửa mẫu |
| Strategy | `OutlierDetector` (IQR, MAD, TokenBudget), `SplitStrategy` (`GroupAwareSplit`), `FunctionCategorizer` (`RuleBasedCategorizer`, ADR 0007) | Đổi thuật toán qua cấu hình, so sánh trong notebook | `hold_out_benchmark` là hàm cố định, cố ý **không** là Strategy để không thể bỏ qua |

`Metric` trong `cinezo_ai/metrics.py` dùng cùng cách Protocol để runner duyệt một danh sách metric;
đây là ứng dụng của Strategy, không phải pattern mới.

## Không dùng

| Pattern | Lý do |
|---|---|
| Factory / Registry plugin | Số nguồn, rule, metric còn ít; khởi tạo trực tiếp đọc dễ hơn |
| Pipeline / Chain of Responsibility framework | Luồng tuyến tính, gọi hàm theo thứ tự là đủ |
| Dependency Injection container | Constructor injection thủ công đã đủ |
| Abstract base class | Protocol đủ cho kiểm kiểu tĩnh, không ép kế thừa |

## Hệ quả

- Mọi điểm mở rộng có type hint và được `mypy --strict` kiểm.
- Thêm nguồn = thêm một `DatasetSource` + một `SampleAdapter`; thêm rule = thêm một class `check`.
- Model frozen nhưng trường `dict` bên trong vẫn có thể bị sửa tại chỗ; quy ước không sửa, tạo bản mới
  bằng `model_copy(update=...)`.

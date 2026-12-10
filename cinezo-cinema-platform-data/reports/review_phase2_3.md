# Review độc lập giai đoạn 2–3 (Codex → Claude Code)

- Người review: Claude Code
- Ngày: 2026-12-10
- Nhánh: `feature/data/llm-dataset-scaffold` (chưa commit)
- Phạm vi: `src/cinezo_data`, `src/cinezo_ai`, `contracts/tools.yaml`, notebook, test
- Cách làm: đọc code, đối chiếu với `SecurityConfig` và model backend, chạy pipeline offline, kiểm mẫu thật bằng `jsonschema`

Mức độ: **Lớn** = sai contract hoặc dữ liệu, cần quyết định, chỉ ghi lại. **Nhỏ** = rõ ràng và cục bộ, đã sửa kèm test. **Ghi chú** = cải thiện, không chặn.

## 1. Ranh giới module và design pattern

| # | Mức | Vị trí | Vấn đề và bằng chứng | Xử lý |
|---|---|---|---|---|
| 1.1 | Lớn | `models.Sample` ↔ `contracts/sample.schema.json` | `Sample.model_dump_json()` **không hợp lệ** theo schema. Kiểm bằng `jsonschema`: mẫu Cinezo có 5 lỗi (`null` cho `authorization_context`/`source`/`tool_calls`; `tools[*]` mang `agent`, `backend_mapping`, `allowed_roles`… trong khi `$defs.tool` cấm thêm trường). Mẫu xLAM trong `processed` có 6 lỗi (`split: null`, `source.license: null`…) | Ghi lại. Bước release cần lớp chiếu (`exclude_none`, chiếu `ToolSpec` → `{name, description, parameters}`) và test validate mọi dòng JSONL bằng schema trước khi ghi manifest |
| 1.2 | Lớn | `DataOrigin` | Có cả `XLAM` và `xlam` (ADR 0004); adapter sinh `xlam`. Hai giá trị cho một nguồn làm group-by và manifest đếm sai | Ghi lại. Đề xuất chuẩn hóa về `XLAM` ở schema 1.2.0, chấp nhận `xlam` khi đọc (`decisions-pending.md` #2) |
| 1.3 | Nhỏ | `cinezo_ai.data.EvalSample` | Không đọc `xlam_tools`, nên mẫu xLAM khi đánh giá sẽ có danh sách tool rỗng | **Đã sửa**: thêm `xlam_tools` (bổ sung, mặc định rỗng) + test `test_eval_sample_reads_xlam_tools_from_schema_1_1` |
| 1.4 | Nhỏ | `quality.UniqueQuery` | Rule có trạng thái, giữ bản đầu theo thứ tự duyệt, vi phạm tính chất Specification (rule không phụ thuộc lần gọi trước) | **Đã sửa** (ADR 0007) |
| 1.5 | Nhỏ | `processing.process_xlam` | `suppress(ImportError, OSError, ValueError)` nuốt lỗi nạp tokenizer, nên token có thể là `None` mà pipeline vẫn chạy | **Đã sửa**: lỗi nạp làm dừng pipeline, trừ khi bật fallback rõ ràng; nguồn tokenizer ghi vào `xlam_summary.json` |
| 1.6 | Ghi chú | `sources.CachedSource.cache_path` | Hardcode trường hợp riêng cho tên `Salesforce/xlam-function-calling-60k`; đường dẫn cache không chứa revision, nên đổi revision sẽ ghi đè snapshot cũ | Ghi lại. Hành vi đọc lại khi đổi revision đã có test mới |
| 1.7 | Ghi chú | `sources.HuggingFaceSource` | Đọc `HF_TOKEN` trực tiếp từ `os.environ`, bỏ qua `Settings.hf_token` mà `cli.download` dùng; hai đường cấu hình | Ghi lại. Đề xuất truyền token qua constructor |
| 1.8 | Ghi chú | `quality.JsonFieldsParseable`, `TokenBudget` | `JsonFieldsParseable.check` nhận bản ghi thô, không khớp `QualityRule`. `TokenBudget.check` trả `passed=True` khi thiếu tokenizer (pass im lặng) | Ghi lại. Pipeline hiện dùng `check_count`, không đi vào nhánh pass im lặng |
| 1.9 | Ghi chú | `processing.process_xlam` | Hàm ~170 dòng gộp I/O, rule, đếm và ghi file; `token_count_failed` vẫn giữ mẫu là hợp lệ với `qwen_tokens = None` | Ghi lại. Quy tắc chọn mẫu trộn đã loại mẫu không có số token |
| 1.10 | Đạt | `cinezo_ai` | Không import `cinezo_data` (test AST); chỉ đọc `contracts/tools.yaml` bằng model tối thiểu `extra=ignore` | — |

## 2. Hàm vẽ và notebook

| # | Mức | Vị trí | Vấn đề | Xử lý |
|---|---|---|---|---|
| 2.1 | Ghi chú | `viz.plot_rule_failures`, `plot_split_composition`, `plot_feature_distribution` | Có tính toán bên trong (`Counter`, làm phẳng dict, `getattr`), trái docstring “không tính toán”. Hiện không có nơi gọi | Ghi lại. Đổi chữ ký là thay đổi không bổ sung, để giai đoạn sau |
| 2.2 | Nhỏ | `eda_pages._save` | Đường dẫn hình suy từ `processed_dir.parent.parent`; đổi `CINEZO_DATA_PROCESSED_DIR` là hình ghi sai chỗ | **Đã sửa**: dùng `MODULE_ROOT / "reports" / "figures"` |
| 2.3 | Ghi chú | `eda_pages` ↔ `eda_report` | Cùng đếm rule từ Parquet ở hai nơi, có thể lệch nhau | Ghi lại. Đề xuất `eda_report` dùng lại hàm của `eda_pages` |
| 2.4 | Ghi chú | `viz.plot_box` | Nhãn trục `xLAM` cố định | Ghi lại |
| 2.5 | Đạt | `notebooks/*.ipynb` | Mỗi notebook chỉ gọi một hàm của `eda_pages`; không có logic nghiệp vụ. Đã thêm ô Markdown giải thích mức rule và loại hàm | — |

## 3. Test còn thiếu cho nhánh quan trọng

| # | Nhánh | Trước | Sau |
|---|---|---|---|
| 3.1 | Adapter: `answers` không phải list, tool không phải dict, thiếu `query` | Chỉ có test `json_parse` | **Đã thêm** `test_adapter_structure_errors` |
| 3.2 | Bộ chuyển kiểu: `Union` không phải số → `anyOf`, `Dict[K,V]`, `Callable`, định nghĩa tham số không phải dict | Chưa có | **Đã thêm** `test_converter_union_dict_and_non_dict_definitions` |
| 3.3 | `UniqueQuery` khi thứ tự file đảo | Chưa có | **Đã thêm** 3 test và test tích hợp `process_xlam` với bản trùng đứng trước |
| 3.4 | `CachedSource` đổi revision; nguồn lỗi giữa chừng | Chưa có | **Đã thêm** 2 test: đọc lại khi revision đổi; không để lại cache hoặc file tạm |
| 3.5 | Validator catalogue: `ANONYMOUS` (bị từ chối từ ADR 0005 bản 2), role lặp, role lạ | Chưa có | **Đã thêm** |
| 3.6 | Tokenizer thiếu file | Chưa có | **Đã thêm**: chế độ mặc định ném `TokenizerUnavailableError` |
| 3.7 | Mẫu đầu ra hợp lệ theo `sample.schema.json` | Chưa có | **Chưa thêm**: sẽ fail vì lỗi 1.1; cần làm cùng `release.write_jsonl` |
| 3.8 | `eda_report`, `eda_pages`, `cli.download` | Chưa có | Chưa thêm; `make eda` là kiểm tra khói |

## 4. `contracts/tools.yaml`

| # | Mức | Tool | Vấn đề | Xử lý |
|---|---|---|---|---|
| 4.1 | Đạt | Tất cả | Không tool nào có tham số danh tính người gọi; validator chặn `user_id`, `customer_id`, `account_id`, `session_id`, `staff_id` | — |
| 4.2 | Lớn | `calculate_booking_price` | Bản 1 cho `ANONYMOUS` dùng tool, nhưng `POST /api/bookings/calculate` là `authenticated()` | **Đã xử lý** theo ADR 0005 bản 2: Assistant chỉ cho người đã đăng nhập, tool dùng route sẵn có, status `available` |
| 4.3 | Nhỏ | `calculate_booking_price.combos[].comboId`, `products[].productId` | Thiếu `minimum: 1`, trong khi mọi ID khác đều có | **Đã sửa** |
| 4.4 | Ghi chú | `calculate_booking_price` | `comboId`/`productId` dạng camelCase, các tham số khác snake_case (khớp DTO backend) | Ghi lại; không đổi để giữ ánh xạ 1-1 với DTO |
| 4.5 | Ghi chú | `search_policy.topic` | Tập chủ đề thực chất đóng nhưng là chuỗi tự do | **Đã xử lý**: `topic` là `enum` (ADR 0006) |
| 4.6 | Ghi chú | `get_promotion_performance` | Mô tả “how promotions affected sales” gợi quan hệ nhân quả, trái nguyên tắc Copilot không khẳng định nhân quả | Ghi lại; sửa cùng lúc định nghĩa promotion |
| 4.7 | Ghi chú | `forecast_revenue.horizon_days` | `maximum: 90` chưa có căn cứ từ ML | Ghi lại; chờ ML serving |
| 4.8 | Nhỏ | `get_trending_movies`, `get_occupancy_report` | Mô tả mơ hồ (“measured demand”, “share of seats”) | **Đã sửa** theo định nghĩa đã duyệt (ADR 0006) |
| 4.9 | Đạt | `get_my_bookings.status` | Enum khớp `Booking.PaymentStatus` (`PENDING`, `PAID`, `FAILED`, `CANCELLED`) | — |

## 5. Bộ phân loại hàm (mới)

Kết quả `rule_based_v1` trên 3.605 hàm xLAM: 3.330 `api_like`, 275 `compute_like`. Ở mức mẫu hợp lệ: 70.65% `api_like`. Ca biên đã thấy khi soát tay:

- `simulate_query_database` → `api_like` (vì từ “database”) nhưng thực chất là mô phỏng.
- `count_of_days` (“Fetches…”) → `compute_like` vì tên bắt đầu bằng `count`.
- `get_range` (“Helper function to format the range string.”) → `api_like` vì tên bắt đầu bằng `get`.

Chưa có tập nhãn nên chưa có precision/recall. Mẫu gán nhãn: `reports/labeling/function_category_sample.csv` (`decisions-pending.md` #1).

## 6. Không xác minh được

- Số token từ tokenizer đầy đủ: **đã gỡ chặn** ngày 2026-12-10, đếm bằng `Qwen3_5Tokenizer`; so sánh trước/sau trong `eda_summary.md`.

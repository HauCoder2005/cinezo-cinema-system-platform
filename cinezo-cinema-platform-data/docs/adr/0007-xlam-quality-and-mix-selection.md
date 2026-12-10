# ADR 0007 — Rule chất lượng xLAM, phân loại hàm và chọn mẫu cho tập trộn

- Trạng thái: Accepted (theo yêu cầu người dùng 2026-12-10)
- Ngày: 2026-12-10
- Phạm vi: `cinezo_data.quality`, `cinezo_data.categorize` (mới), `cinezo_data.analysis`, `cinezo_data.processing`, `cinezo_data.config`
- Bổ sung ADR 0002 (Specification, Strategy) và ADR 0004

## Bối cảnh

Review giai đoạn 3 tìm thấy bốn vấn đề:

1. `UniqueQuery` có trạng thái và giữ bản “đầu tiên theo thứ tự duyệt”. Kết quả chỉ đúng vì file thô tình cờ đã sắp theo `id`. Ngoài ra, nếu bản đầu bị lỗi parse thì bản thứ hai sẽ thành “đầu”.
2. `defaults_match` gộp default rỗng (cách xLAM nói “không có default”) với default sai kiểu thật.
3. Có mẫu tới 52 lời gọi. Mẫu loại này không sai, nhưng không hợp để trộn.
4. Tokenizer: khi cache thiếu snapshot đầy đủ, bộ nạp âm thầm lùi về Qwen2 BPE. Trong `processing`, lỗi nạp còn bị `suppress`, nên số token có thể là `None` mà không ai biết.

## Quyết định

### Rule (Specification)

| Rule | Mức | Hành vi |
|---|---|---|
| `unique_query` | ERROR | Không trạng thái. Chỉ mục `query → id nhỏ nhất` được tính trước trên **toàn bộ** bản ghi thô (`UniqueQuery.from_records`). Bản `id` nhỏ nhất pass, mọi bản sau là ERROR. |
| `empty_default` | INFO | Default `None` ở mọi kiểu, hoặc `""` ở tham số không phải string. |
| `stringified_default` | INFO | Default là số bọc trong chuỗi mà bỏ ngoặc thì hợp lệ (`'250'` cho `int`, `'3.14'` cho `float`). Bổ sung 2026-12-10. **Không ép kiểu** trong adapter: giá trị gốc giữ nguyên. |
| `default_type_mismatch` | WARNING | Default không hợp lệ theo JSON Schema và không thuộc hai nhóm INFO trên (ví dụ `0.7` hoặc `'0.5'` cho `int`, `'false'` cho `bool`). |
| `max_calls` | FLAG | Số lời gọi > `Settings.max_calls` (mặc định 6). Mẫu **vẫn** ở `processed/xlam.parquet`, cột `exclude_from_mix = true`. |

`xlam_warnings.parquet` thêm cột `level` (`WARNING`/`INFO`/`FLAG`).

### Phân loại hàm (Strategy)

- Protocol `FunctionCategorizer.categorize(tool) -> FunctionCategory` (`api_like` | `compute_like`).
- Bản đầu `RuleBasedCategorizer` (`rule_based_v1`) cộng điểm theo tín hiệu:
  - mô tả nhắc API/dịch vụ/nguồn dữ liệu: +3 api;
  - động từ đầu mô tả: +1 cho bên tương ứng;
  - token đầu của tên hàm: +1 cho bên tương ứng;
  - thuật ngữ dữ liệu hoặc toán học trong tên: +1 cho bên tương ứng.
- Hòa điểm nghiêng về `compute_like` để không ưu tiên nhầm khi trộn.
- Mức mẫu: `api_like` nếu ít nhất một hàm **được gọi** là `api_like`. Tool distractor không tính.
- `processed/xlam.parquet` thêm cột `category`. `process_xlam` nhận `categorizer` tùy chọn, nên có thể thay Strategy mà không sửa pipeline.

### Đo bộ phân loại (bổ sung 2026-12-10)

- `cinezo_data.labeling` xuất `reports/labeling/function_category_sample.csv`: 100 hàm được gọi trong mẫu hợp lệ, seed `Settings.seed`.
- Mẫu phân tầng theo nhãn dự đoán và **chia đều** giữa hai tầng (không theo tỷ lệ), để tầng `compute_like` nhỏ vẫn đủ mẫu. Tầng thiếu thì nhường phần dư cho tầng kia.
- Cột: `name`, `description`, `predicted_category`, `human_label` (để trống).
- File `.meta.json` đi kèm lưu kích thước quần thể từng tầng, seed và tên bộ phân loại.
- `evaluate_labels` cho precision theo tầng dự đoán; recall và accuracy có trọng số `kích thước tầng / số mẫu đã gán của tầng` để ước lượng trên toàn quần thể.
- Lệnh: `make label-sample`, `make label-eval`. `label-sample` không ghi đè file đã có nhãn tay.
- **Chưa chốt quota `api_like`** cho tới khi có kết quả đo.

### Tokenizer

- `load_qwen_tokenizer(repo_id, allow_fallback=False)` trả `LoadedTokenizer(tokenizer, source, repo_id)`.
- Mặc định chỉ chấp nhận `AutoTokenizer` từ cache (`source="full"`). Nếu thiếu, ném `TokenizerUnavailableError` kèm hướng dẫn.
- Fallback Qwen2 BPE chỉ chạy khi `CINEZO_DATA_ALLOW_TOKENIZER_FALLBACK=true`, với `source="qwen2_bpe_fallback"`. Nguồn này được ghi vào `processed/xlam_summary.json` và hiển thị trong `eda_summary.md`.
- `load_local_qwen_tokenizer` giữ nguyên để tương thích; tham số `allow_fallback` là bổ sung.

### Chọn mẫu xLAM cho tập trộn

Một mẫu được chọn khi thỏa đồng thời:

1. Không ERROR, không `out_of_scope`.
2. `exclude_from_mix = false`.
3. Tổng token ≤ `Settings.mix_soft_max_tokens` (2048).
4. Ưu tiên `api_like`; chỉ bổ sung `compute_like` khi thiếu quota.

## Thay đổi interface (chỉ bổ sung)

- Settings: thêm `max_calls`, `mix_soft_max_tokens`, `allow_tokenizer_fallback`.
- Thêm module `categorize`.
- `quality`:
  - thêm `EmptyDefault`, `DefaultTypeMismatch`, `MaxCalls`;
  - `UniqueQuery.__init__` nay nhận chỉ mục và có `from_records`. Constructor không tham số cũ bị bỏ vì là nguồn gây lỗi; chỉ test dùng nó.
  - `DefaultsMatch` bị thay bằng hai rule mới, không còn nơi nào gọi.
- Processed Parquet: thêm cột `category`, `exclude_from_mix`; warning Parquet thêm cột `level`; thêm file `xlam_summary.json`.

## Hệ quả

- Số `unique_query` không đổi (1.820), vì file hiện tại đã sắp theo `id`. Khác biệt chỉ lộ ra khi đổi nguồn hoặc đổi thứ tự. Đã có regression test với thứ tự ngược.
- `make eda` mặc định **thất bại có chủ đích** khi cache thiếu tokenizer đầy đủ. Từ 2026-12-10 cache đã đủ: số token chuẩn đếm bằng `Qwen3_5Tokenizer` (`source="full"`). Baseline Qwen2 BPE theo từng mẫu lưu ở `reports/token_baseline/qwen2_bpe_fallback.parquet` để đối chiếu.
- Bộ phân loại chưa có tập nhãn để đo độ chính xác (xem `decisions-pending.md`).

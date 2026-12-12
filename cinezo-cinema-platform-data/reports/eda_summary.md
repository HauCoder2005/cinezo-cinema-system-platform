# EDA xLAM — giai đoạn 3 (cập nhật sau review)

Nguồn: `datasets/raw/xlam/xlam.parquet`, xử lý offline qua `cinezo_data` (`HF_HUB_OFFLINE=1`). Provenance của lượt chạy: `datasets/processed/xlam_summary.json`.

Token đếm bằng `AutoTokenizer` từ snapshot đầy đủ của `Qwen/Qwen3.5-4B` (offline).

## Chất lượng

- Trước lọc: **60,000**; sau lọc: **56,187** (93.64%). Giai đoạn 3 trước review: 54,561.
- ERROR: **3,580** (5.97%); `out_of_scope`: **233** (0.39%).
- WARNING ở **8,626** mẫu (14.38%); INFO ở **21,442** mẫu (35.74%). WARNING/INFO có thể chồng với ERROR.
- `exclude_from_mix` (nhiều hơn 6 lời gọi hoặc có tên tham số nhạy cảm): **1,359** mẫu hợp lệ; vẫn giữ trong processed.

| Rule | Số lần ghi | Tỷ lệ trên tập thô |
|---|---:|---:|
| `ERROR:argument_types_match` | 1,357 | 2.26% |
| `ERROR:required_arguments_present` | 558 | 0.93% |
| `ERROR:unique_query` | 1,820 | 3.03% |
| `FLAG:max_calls` | 83 | 0.14% |
| `FLAG:sensitive_credentials` | 1,320 | 2.20% |
| `INFO:dropped_unsupported_distractor` | 360 | 0.60% |
| `INFO:empty_default` | 6,962 | 11.60% |
| `INFO:stringified_default` | 17,475 | 29.12% |
| `OUT_OF_SCOPE:unsupported_type` | 233 | 0.39% |
| `WARNING:default_type_mismatch` | 8,456 | 14.09% |
| `WARNING:meaningful_descriptions` | 192 | 0.32% |

### Trước/sau các rule đã sửa

Số đếm là số mẫu vi phạm. Cột “Codex” là giai đoạn 3 gốc, “Review 1” là sau lần review trước.

| Rule | Codex | Review 1 | Hiện tại | Ghi chú |
|---|---:|---:|---:|---|
| `ERROR:unique_query` | 1,820 | 1,820 | 1,820 | Giữ bản `id` nhỏ nhất, không phụ thuộc thứ tự file |
| `WARNING:defaults_match` | 27,561 | — | — | Tách thành ba rule bên dưới |
| `INFO:empty_default` | — | 6,962 | 6,962 | `None`/`""` ở tham số không phải string |
| `INFO:stringified_default` | — | — | 17,475 | Số bọc trong chuỗi (`'250'` cho `int`); không ép kiểu |
| `WARNING:default_type_mismatch` | — | 24,125 | 8,456 | Sai kiểu thật (`0.7` cho `int`) |
| `FLAG:max_calls` | — | 83 | 83 | > 6 lời gọi → `exclude_from_mix` |

| Kiểm tra | Trước sửa ngữ nghĩa | Sau sửa ngữ nghĩa, trước allowlist | Lượt EDA này |
|---|---:|---:|---:|
| `ERROR:required_arguments_present` | 1,906 | 558 | 558 |
| `OUT_OF_SCOPE:unsupported_type` | 593 | 233 | 233 |
| `FLAG:sensitive_credentials` | — | 1,404 | 1,320 |

Hợp của ba rule default: **27,561** mẫu (bằng `defaults_match` cũ nếu không thiếu mẫu nào).

## Token: trước/sau tokenizer

So sánh trên **54,561** mẫu hợp lệ có mặt ở cả hai lượt (khớp theo `id`). Trước: `qwen2_bpe_fallback`; sau: `full`.

| Chỉ số | Trước | Sau |
|---|---:|---:|
| Tổng token p50/p95/p99 | 644/1144/1405 | 614/1104/1364 |
| Tối đa | 3,521 | 3,192 |
| Mẫu > 2048 token (ngưỡng mềm) | 21 | 21 |
| Mẫu > 4096 token (hard cap) | 0 | 0 |

| Chênh lệch theo mẫu (sau − trước) | Giá trị |
|---|---:|
| Mẫu đổi số token | 54,561 (100.00%) |
| Trung bình | -30.29 token |
| Nhỏ nhất / lớn nhất | -329 / -20 token |
| Tỷ lệ sau/trước p50 / p99 | 0.9531 / 0.9784 |
| Mẫu có token câu hỏi giống hệt | 54,555 (99.99%) |

Tokenizer đầy đủ thay đổi số token ở **54,561/54,561** mẫu (100.00%). Token câu hỏi gần như trùng khớp, nên vocab/merges như nhau; chênh lệch đến từ phần chat template: cùng chuỗi render, nhưng bản fallback không đăng ký các token điều khiển như `<tool_call>`/`</tool_call>` là special token và tách chúng thành nhiều token. Số liệu `full` là chuẩn từ nay; baseline chỉ để đối chiếu.

## Phân bố feature trên mẫu hợp lệ

| Feature | p50 | p95 | p99 |
|---|---:|---:|---:|
| Tổng token Qwen3.5 (token/mẫu) | 617 | 1110 | 1368 |
| Token câu hỏi (token/mẫu) | 28 | 67 | 96 |
| Tool khả dụng (tool/mẫu) | 3 | 6 | 8 |
| Distractor (tool/mẫu) | 1 | 4 | 6 |
| Lời gọi (lần/mẫu) | 2 | 3 | 4 |
| Độ dài query (ký tự/mẫu) | 100 | 219 | 308 |

Token câu hỏi p50/p95/p99: **28/67/96**.

## Loại hàm: `api_like` / `compute_like`

Bộ phân loại `rule_based_v1` (rule-based, `cinezo_data.categorize`). Mẫu là `api_like` nếu ít nhất một hàm được gọi là `api_like`.

| Loại | Mẫu hợp lệ | Tỷ lệ mẫu | Hàm duy nhất (baseline gán nhãn) | Tỷ lệ hàm |
|---|---:|---:|---:|---:|
| `api_like` | 39,765 | 70.77% | 2,868 | 91.95% |
| `compute_like` | 16,422 | 29.23% | 251 | 8.05% |

Số hàm duy nhất theo tên lấy từ `reports/labeling/function_category_sample.meta.json`.

Chưa có nhãn tay nên chưa có precision/recall và **chưa chốt quota `api_like`**. Mẫu 100 hàm để gán nhãn: `reports/labeling/function_category_sample.csv` (phân tầng 50/50 theo nhãn dự đoán); điền cột `human_label` rồi chạy `make label-eval`. Ca biên đã biết: `reports/review_phase2_3.md`.

## Quy tắc chọn mẫu xLAM cho tập trộn

Một mẫu xLAM được đưa vào tập trộn khi **đồng thời**:

1. Nằm trong `xlam.parquet` (không ERROR, không `out_of_scope`).
2. `exclude_from_mix = false` (qua rule số lời gọi và rule tên tham số nhạy cảm).
3. Tổng token ≤ **2048** (ngưỡng mềm; hard cap 4096 đã áp ở bước lọc).
4. Ưu tiên `api_like`: lấy hết `api_like` đủ điều kiện trước, chỉ bổ sung `compute_like` khi chưa đủ quota xLAM. Quota chưa chốt, chờ kết quả đo bộ phân loại.

WARNING/INFO không loại mẫu; giữ metadata và không dùng default sai kiểu làm ground truth.

| Nhóm | Số mẫu |
|---|---:|
| Qua kiểm tra chất lượng và cờ loại, trước ngưỡng token | 54,828 |
| Qua kiểm tra chất lượng, cờ loại và ngưỡng ≤ 2048 token | 54,806 |
| Đủ điều kiện, `api_like` | 38,456 |
| Đủ điều kiện, `compute_like` | 16,350 |
| Hợp lệ nhưng vượt ngưỡng mềm token | 22 |
| Hợp lệ nhưng `exclude_from_mix` | 1,359 |

## Năm phát hiện chính

1. **33,359/56,187** mẫu hợp lệ (59.4%) có distractor.
2. **30,263/56,187** mẫu (53.9%) có nhiều lời gọi; tối đa **52** lời gọi, nên cần cờ `max_calls`.
3. Tách `defaults_match` (27,561 mẫu): **17,475** mẫu có số bọc trong chuỗi (INFO), **6,962** mẫu có default rỗng (INFO), chỉ **8,456** mẫu có default sai kiểu thật (WARNING). Một mẫu có thể thuộc nhiều nhóm.
4. Thiếu required (**558**) và argument sai kiểu (**1,357**) là các lỗi chính bị lọc.
5. `api_like` chiếm 70.77% mẫu hợp lệ, đủ để ưu tiên loại gần với tool Cinezo.

## Khuyến nghị cho dataset Cinezo

- Trộn **70% Cinezo / 30% xLAM** theo quy tắc chọn mẫu ở trên; giữ cùng `scenario_id` trong một split.
- Chèn **1–4 distractor tool**, chọn theo `distractor_group` của catalogue.
- Ngưỡng token: **2048 mềm / 4096 cứng**; xác nhận lại khi có tokenizer đầy đủ.

## Top 30 hàm

| Hàm | Số lời gọi |
|---|---:|
| `search` | 1,413 |
| `loginuser` | 455 |
| `calculate_standard_deviation` | 380 |
| `calculate_investment_return` | 373 |
| `find_n_largest_numbers` | 349 |
| `sort_numbers` | 338 |
| `is_sum_of_cubes` | 332 |
| `is_power_of_two` | 329 |
| `is_perfect_square` | 317 |
| `bacterial_growth` | 312 |
| `get_ip_zipcode` | 310 |
| `get_order` | 301 |
| `structural_analysis` | 300 |
| `get_ip_location` | 295 |
| `circle_area` | 294 |
| `auto_complete` | 293 |
| `get_product` | 289 |
| `whois` | 280 |
| `predict_forest_area` | 269 |
| `batting_average` | 269 |
| `chi_square_independence_test` | 267 |
| `neuronal_activity_rate` | 266 |
| `triangle_area` | 264 |
| `euclidean_distance` | 264 |
| `get_city_from_zipcode` | 264 |
| `reverse_string` | 261 |
| `average` | 260 |
| `std_deviation` | 259 |
| `calculate_quarterly_dividend` | 257 |
| `final_velocity` | 257 |

## Hình và notebook

- [01_calls_bar.png](figures/01_calls_bar.png)
- [01_calls_box.png](figures/01_calls_box.png)
- [01_query_chars_box.png](figures/01_query_chars_box.png)
- [01_query_chars_hist.png](figures/01_query_chars_hist.png)
- [01_qwen_tokens_box.png](figures/01_qwen_tokens_box.png)
- [01_qwen_tokens_hist.png](figures/01_qwen_tokens_hist.png)
- [01_tools_bar.png](figures/01_tools_bar.png)
- [01_tools_hist.png](figures/01_tools_hist.png)
- [02_filter_funnel.png](figures/02_filter_funnel.png)
- [02_outlier_detectors.png](figures/02_outlier_detectors.png)
- [02_rule_failures.png](figures/02_rule_failures.png)
- [02_token_thresholds.png](figures/02_token_thresholds.png)
- [03_call_distribution.png](figures/03_call_distribution.png)
- [03_cinezo_descriptions.png](figures/03_cinezo_descriptions.png)
- [03_cinezo_params.png](figures/03_cinezo_params.png)
- [03_cinezo_tool_tokens.png](figures/03_cinezo_tool_tokens.png)
- [03_feature_correlation.png](figures/03_feature_correlation.png)
- [03_function_category.png](figures/03_function_category.png)
- [03_mix_candidates.png](figures/03_mix_candidates.png)
- [03_tool_call_heatmap.png](figures/03_tool_call_heatmap.png)
- [03_top30_functions.png](figures/03_top30_functions.png)

Notebook: [01_overview](../notebooks/01_overview.ipynb), [02_quality_outliers](../notebooks/02_quality_outliers.ipynb), [03_findings](../notebooks/03_findings.ipynb). Tính toán nằm trong `cinezo_data.eda_pages`; hàm vẽ chỉ nhận dữ liệu đã tính.

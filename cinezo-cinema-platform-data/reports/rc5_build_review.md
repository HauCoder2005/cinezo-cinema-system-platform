# Rà soát release RC5

Phase 4.5b, nối tiếp RC4 của Codex (`6859582`, `a246158`, `504f287`). Nhánh `dev/codeser`, `now = 2026-12-10T10:00:00+07:00`.

## Phân bố `agent × split × data_origin`

| Agent | Split | cinezo_scenario | cinezo_paraphrase | llm_freeform | Tổng |
|---|---|---:|---:|---:|---:|
| customer | train | 140 | 387 | 33 | 560 |
| customer | validation | 55 | 0 | 3 | 58 |
| customer | test | 10 | 0 | 5 | 15 |
| customer | benchmark | 55 | 0 | 60 | 115 |
| business | train | 150 | 435 | 14 | 599 |
| business | validation | 20 | 0 | 2 | 22 |
| business | test | 10 | 0 | 4 | 14 |
| business | benchmark | 70 | 0 | 36 | 106 |

Tỷ lệ template trong train: customer 140/560 = 0,250; business 150/599 ≈ 0,250 (mục tiêu 0,25 ± 0,03). `human_written`: 0 mẫu (50 ô vẫn rỗng).

## Freeform (LLM)

- Nhãn lấy từ `scenarios/freeform/freeform_benchmark_labels.yaml`, ưu tiên hơn nhãn tự suy; thiếu nhãn cho ô nào thì build lỗi.
- 49/50 ô vào `benchmark/freeform`. `ff2_c05` dùng `status: PAID`, `ff2_c06` dùng `limit: 5`, `ff2_c15` đổi category sang `out_of_scope`.
- FAIL 1 ô: `ff2_c11`. Placeholder `SEAT_IDS_FROM_CATALOG:B5,B6,B7` với suất 425 (phòng 2): `seat.csv` mỗi phòng chỉ có cột 1–5 (A1…H5), không có B6, B7. Theo quy tắc không đoán, ô bị loại. Cần sửa câu hoặc nhãn (ví dụ B3, B4, B5) rồi build lại.
- Chi tiết: [freeform_benchmark_labels.md](freeform_benchmark_labels.md).

## Paraphrase

- Nhận 835/870 (RC4: 783/870). Train giữ 822 sau cân bằng category.
- 57/58 câu bị loại vì ngày ở RC4 được cứu nhờ quy đổi ngày tương đối; 1 câu còn lại nay bị loại vì `entity_code`.
- 5 câu RC4 nhận nay bị loại: 4 câu gọi 7/12 là chủ nhật (7/12/2026 là thứ hai), 1 câu "so dt 2 tuan" không rõ hai tuần nào.
- Vẫn loại 35 câu: `entity_name` 23, `entity_time` 4, `entity_code` 3, `invalid_entity_date_or_time` 3, `entity_date` 1, `entity_date_missing` 1.
- Bảng từng câu: [paraphrase_date_recheck.md](paraphrase_date_recheck.md), [paraphrase_review.md](paraphrase_review.md).

## Intent

- Taxonomy `contracts/reply_intents.yaml`; build từ chối intent không khai báo. `ask_missing_information`, `refuse_out_of_scope` được đánh dấu deprecated; `sec_customer_write` đổi sang `refuse_out_of_scope_write`.
- 15 intent chỉ có 1 mẫu, chưa gộp: [reply_intent_singletons.md](reply_intent_singletons.md).

## Tên mô hình

- Nguồn freeform cũ đổi tên thành `scenarios/freeform/llm_freeform_v1.yaml`, báo cáo ánh xạ thành [llm_freeform_v1_mapping.md](llm_freeform_v1_mapping.md). `writer`/`generator` là `llm`; `data_origin` giữ nguyên.
- `Settings.paraphrase_model` (cấu hình provider sinh paraphrase trực tuyến) vẫn chứa tên mô hình; giá trị này không vào release hay báo cáo.

## Kiểm chứng

| Lệnh | Kết quả |
|---|---|
| `make lint` (offline) | PASS |
| `make test` (offline) | 213 PASS, 1 FAIL: `test_eda_notebooks` vì `notebooks/01_overview.ipynb` trong working tree có kernelspec `python3` do IDE ghi; bản đã commit dùng `cinezo-data`. Không thuộc thay đổi Phase 4.5b. |
| Leakage (notebook 06, `assert_no_leakage` khi build) | `scenario_disjoint`, `exact_query_disjoint`, `near_duplicate_train_benchmark`: PASS |
| Notebook 04–07 trên RC5 | PASS, HTML 0,32–0,46 MB |
| `dvc add datasets/releases` | `datasets/releases.dvc` cập nhật (33 file). `dvc status` chỉ báo `datasets/processed` chưa có trong cache cục bộ, giống RC4. |

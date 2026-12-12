# Rà soát release RC4

## Hiện trạng khi bắt đầu

- Nhánh `dev/codeser`, HEAD `fc9aed5`; ba file đầu vào chưa được Git theo dõi là paraphrase JSONL, freeform YAML và human-written YAML.
- Release gần nhất là RC3, 620 mẫu. Phase 4.3 chưa có `catalog-v2` bỏ “Demo”, fuzzy match, `depends_on` hoặc ≥40 mẫu test mỗi agent. RC4 tiếp tục dùng `catalog-v1`; các thay đổi 4.3 cần thực hiện riêng.
- File nguồn paraphrase thực tế nằm ở `scenarios/paraphrases/paraphrases.jsonl` (thư mục số nhiều). Cả 870 `source_sample_id` đều khớp mẫu `cinezo_scenario`/train trong RC3, `scenario_id` cũng khớp: không cần ánh xạ ID. Nếu 4.3 đổi ID về sau, phải đối chiếu lại; không đoán.

## Quyết định dữ liệu

- Static provider nhận 783/870 câu. Loại 87 câu: mất tên thực thể 23, mất hoặc lệch ngày 58, giờ 4, mã 2. Chi tiết từng ID ở [paraphrase_review.md](paraphrase_review.md). Các cách ghi ngày rõ ràng như “11 tháng 12”, “mai”, “hnay” được hiểu tương đương; ngày ngầm hiểu hoặc mơ hồ bị loại.
- Train RC4 giữ 385 paraphrase customer và 394 business sau cân bằng theo category; 4 câu hợp lệ còn lại không được chọn. Tỷ lệ template: customer 140/560 = 25%, business 150/558 ≈ 26,9% (trong 25% ±3 điểm phần trăm).
- 50 ô human-written đều rỗng: 0 câu đưa vào release, 0 `needs_review`. Xem [human_written_labels.md](human_written_labels.md).
- 50 ô freeform Claude: 25 đưa vào benchmark, 25 `needs_review` vì thiếu căn cứ suy ra arguments hoặc chủ đề policy. Xem [freeform_benchmark_labels.md](freeform_benchmark_labels.md). Mẫu security gán `refuse`, không có expected call.
- 10 mẫu `hw_*` cũ được chuyển sang `benchmark/freeform` và nhãn `llm_freeform`.

## Sửa câu hỏi

| Trước | Sau |
|---|---|
| `cust_ask_ticket_count`: suất 13:00 ngày 9/12 (5 template) | suất 13:00 ngày 11/12 (5 template) |
| `cust_numeric_price_one_seat`: 13:00 ngày 9/12, showtime 302 (5 template) | 22:00 ngày 11/12, showtime 424, cùng phim/rạp/ghế (5 template) |
| `trong vào hôm qua`, `trong đúng hôm qua` | `trong ngày hôm qua`, `trong ngày 9/12` |
| `xem lịch của vào ngày mai`, `suất vào ngày mai của…` | biến thể ngày cụ thể, không chèn `vào/đúng` |
| `Hôm ngày…` | `Ngày…, …` |
| `Cinezo Demo Gò Vấp ở rạp Gò Vấp` | chỉ nhắc một lần thực thể rạp |

Số mẫu template sau sửa: 510; test kiểm tra số lượng và các mẫu lỗi ngữ pháp trên toàn bộ câu đã render.

## Kiểm chứng

- `HF_HUB_OFFLINE=1 UV_NO_SYNC=1 UV_OFFLINE=1 make lint test`: PASS, 163 test.
- Notebook 04–07 chạy bằng papermill trên RC4, HTML đều dưới 5 MB.
- `leakage_checks`: `scenario_disjoint`, `exact_query_disjoint`, `near_duplicate_train_benchmark` đều PASS.
- DVC đã cập nhật `datasets/releases.dvc`. `dvc status` chỉ còn báo `datasets/processed` chưa có trong cache cục bộ; đây là trạng thái cache hiện hữu, không phải khác biệt dữ liệu RC4.

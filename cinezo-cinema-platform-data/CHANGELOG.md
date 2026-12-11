# Changelog

## agent-dataset-v0.1.0-rc5

- Áp nhãn freeform tường minh từ `freeform_benchmark_labels.yaml`; 50/50 ô vào benchmark. `ff2_c11` đổi ghế B5–B7 thành B3–B5 vì phòng của suất 425 không có B6, B7.
- Thêm taxonomy `contracts/reply_intents.yaml`; bỏ intent chung `ask_missing_information`, `refuse_out_of_scope`.
- Bỏ tên mô hình khỏi báo cáo freeform; nguồn cũ đổi thành `llm_freeform_v1.yaml`.
- Quy đổi ngày tương đối khi kiểm tra paraphrase theo ADR 0009; nhận 835/870 câu.

## agent-dataset-v0.1.0-rc4

- Nạp paraphrase LLM từ JSONL tĩnh, kiểm tra theo từng dòng và giữ provenance trong schema 1.5.0.
- Chuyển 10 mẫu `hw_*` cũ khỏi `benchmark/handwritten` sang `benchmark/freeform` với `data_origin=llm_freeform`: các câu đó do agent soạn, không phải người dùng viết.
- `benchmark/handwritten` chỉ nhận câu đã điền trong `human_written.yaml`; hiện có 0 câu.
- Nạp 50 ô freeform (LLM); 25 ô có nhãn đủ căn cứ, 25 ô `needs_review` bị loại khỏi release.
- Sửa ngày suất chiếu và các biến thể câu hỏi sai ngữ pháp; thêm cổng kiểm tra tỷ lệ train, nguồn dữ liệu và leakage.

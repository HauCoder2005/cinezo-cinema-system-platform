# Changelog

## agent-dataset-v0.1.0-rc4

- Nạp paraphrase Claude từ JSONL tĩnh, kiểm tra theo từng dòng và giữ provenance trong schema 1.5.0.
- Chuyển 10 mẫu `hw_*` cũ khỏi `benchmark/handwritten` sang `benchmark/freeform` với `data_origin=llm_freeform`: các câu đó do agent soạn, không phải người dùng viết.
- `benchmark/handwritten` chỉ nhận câu đã điền trong `human_written.yaml`; hiện có 0 câu.
- Nạp 50 ô Claude freeform; 25 ô có nhãn đủ căn cứ, 25 ô `needs_review` bị loại khỏi release.
- Sửa ngày suất chiếu và các biến thể câu hỏi sai ngữ pháp; thêm cổng kiểm tra tỷ lệ train, nguồn dữ liệu và leakage.

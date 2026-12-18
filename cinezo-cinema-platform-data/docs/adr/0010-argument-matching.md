# ADR 0010 — So khớp đối số lời gọi tool

- Trạng thái: Accepted cho RC6.
- Contract di động: `contracts/argument_matching.yaml`; module AI đọc YAML, không import `cinezo_data`.

ID, ngày, enum và mã voucher dùng `exact` (chuỗi không phân biệt hoa thường). `seat_ids` và
`combos` dùng `set`, giữ số lần xuất hiện của từng phần tử. `search_cinemas.search` và
`search_movies.title` dùng `entity_resolve`: chuẩn hóa chữ thường, bỏ dấu, dấu câu và các từ
`cinezo`, `rạp`, `chi nhánh`, `phim`, rồi tra tên chuẩn và alias trong catalog v2. Chỉ chấm đúng
khi cả đáp án và dự đoán ánh xạ duy nhất đến cùng ID. Giá trị không khớp hoặc khớp nhiều ID bị
chấm sai. `ExactMatcher`, `SetMatcher`, `EntityResolveMatcher` là hiện thực tham chiếu.

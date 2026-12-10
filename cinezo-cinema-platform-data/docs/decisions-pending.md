# Quyết định chờ duyệt

Các quyết định đã duyệt nằm trong ADR:

| Chủ đề | ADR |
|---|---|
| Assistant chỉ cho người đã đăng nhập, 9 tool customer `[CUSTOMER]`, `calculate_booking_price` dùng route sẵn có, hạn mức endpoint chat, branch scope | [ADR 0005](adr/0005-tool-authorization.md) |
| Trending (PAID, trượt 7×24h `Asia/Ho_Chi_Minh`, loại vé hoàn/hủy, hòa theo `movie_id`), occupancy (Σ PAID / Σ sức chứa), nguồn và `enum` của `search_policy` | [ADR 0006](adr/0006-business-metric-definitions.md) |
| `XlamTool` + `Sample.xlam_tools` | [ADR 0004](adr/0004-xlam-type-mapping.md) |
| Tokenizer đầy đủ bắt buộc, `stringified_default`, mẫu gán nhãn bộ phân loại | [ADR 0007](adr/0007-xlam-quality-and-mix-selection.md) |

Bảng dưới chỉ còn vấn đề mới, chưa có quyết định.

| # | Bối cảnh | Đề xuất hiện tại | Phương án khác | Chặn việc gì |
|---|---|---|---|---|
| 1 | Quota `api_like` khi trộn xLAM chưa chốt; cần precision/recall của `RuleBasedCategorizer` | Điền `human_label` trong `reports/labeling/function_category_sample.csv`, chạy `make label-eval`. Nếu precision `api_like` ≥ 0.9 thì giữ quy tắc “lấy hết `api_like` trước” | Sửa luật phân loại rồi gán nhãn lại | Bước build tập trộn |
| 2 | `data_origin` có cả `XLAM` và `xlam` cho cùng một nguồn (review 1.2); adapter sinh `xlam` | Chuẩn hóa về `XLAM` ở schema 1.2.0, vẫn chấp nhận `xlam` khi đọc | Giữ hai giá trị, gộp khi thống kê | Manifest release đếm theo nguồn |

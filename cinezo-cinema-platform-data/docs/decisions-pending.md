# Quyết định chờ duyệt

Các quyết định đã duyệt nằm trong ADR:

| Chủ đề | ADR |
|---|---|
| Assistant chỉ cho người đã đăng nhập, 9 tool customer `[CLIENT]`, `calculate_booking_price` dùng route sẵn có, hạn mức endpoint chat, branch scope | [ADR 0005](adr/0005-tool-authorization.md) |
| Trending (PAID, trượt 7×24h `Asia/Ho_Chi_Minh`, loại vé hoàn/hủy, hòa theo `movie_id`), occupancy (Σ PAID / Σ sức chứa), nguồn và `enum` của `search_policy` | [ADR 0006](adr/0006-business-metric-definitions.md) |
| `XlamTool` + `Sample.xlam_tools` | [ADR 0004](adr/0004-xlam-type-mapping.md) |
| Tokenizer đầy đủ bắt buộc, `stringified_default`, mẫu gán nhãn bộ phân loại | [ADR 0007](adr/0007-xlam-quality-and-mix-selection.md) |

Bảng dưới chỉ còn vấn đề mới, chưa có quyết định.

| # | Bối cảnh | Đề xuất hiện tại | Phương án khác | Chặn việc gì |
|---|---|---|---|---|
| 1 | Quota `api_like` khi trộn xLAM chưa chốt; cần precision/recall của `RuleBasedCategorizer` | Điền `human_label` trong `reports/labeling/function_category_sample.csv`, chạy `make label-eval`. Nếu precision `api_like` ≥ 0.9 thì giữ quy tắc “lấy hết `api_like` trước” | Sửa luật phân loại rồi gán nhãn lại | Bước build tập trộn |
| 2 | `data_origin` có cả `XLAM` và `xlam` cho cùng một nguồn (review 1.2); adapter sinh `xlam` | Chuẩn hóa về `XLAM` ở schema 1.2.0, vẫn chấp nhận `xlam` khi đọc | Giữ hai giá trị, gộp khi thống kê | Manifest release đếm theo nguồn |
| 3 | RC6 có 150 mẫu với 200 vị trí `depends_on` chưa chứng minh được từ kết quả ranking/tra rạp; danh sách tại `reports/call_dependency_review.md` | Người dùng duyệt producer và ID theo từng mẫu; chỉ sau đó mới đưa vào train/validation SFT | Giữ loại khỏi train/validation như SFT v0 | Độ phủ SFT nhiều bước |
| 4 | Mock executor ở module AI hiện chưa thực thi và SFT v0 chỉ có lời gọi gốc | Agent sở hữu module AI triển khai mock theo catalog v2, sinh trace tool/result nhiều lượt cho SFT v1 | Tiếp tục chỉ huấn luyện bước gọi gốc | SFT v1 nhiều lượt |
| 5 | Chưa có baseline SFT v0 để đo tác động khi trộn xLAM | Đo baseline v0 trước, sau đó thí nghiệm tỷ lệ xLAM có kiểm soát và so trên cùng benchmark | Chưa trộn xLAM | Quyết định tập train phối trộn |

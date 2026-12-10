# ADR 0006 — Định nghĩa chỉ số nghiệp vụ cho tool

- Trạng thái: Accepted (người dùng duyệt 2026-12-10)
- Ngày: 2026-12-10
- Phạm vi: `contracts/tools.yaml` (`description`, `returns`, `notes`), `docs/tool-design.md`
- Thay thế: dòng 2, 3, 5 của `decisions-pending.md` bản giai đoạn 2; bổ sung chi tiết duyệt 2026-12-10 (mục trending, occupancy, `topic`)

## Bối cảnh

`get_trending_movies`, `get_occupancy_report` và `search_policy` có route đề xuất nhưng chưa có định nghĩa nghiệp vụ. Mô tả tool là phần model đọc để chọn tool, nên định nghĩa phải nằm ngay trong `description`. Nếu chỉ ghi ở tài liệu, model không thấy.

## Quyết định

| Chủ đề | Quyết định |
|---|---|
| Trending | Xếp hạng theo **số vé bán trong 7 ngày gần nhất**: chỉ vé của booking `PAID`, **loại vé đã hoàn/hủy**; cửa sổ **trượt 7×24h** kết thúc tại thời điểm gọi, theo `Asia/Ho_Chi_Minh`; hòa thì xếp theo `movie_id` tăng dần. Ghi trong `description`, `returns`, `notes` của `get_trending_movies`. |
| Occupancy | Mỗi suất: **vé `PAID` / sức chứa phòng của suất chiếu**. Gộp nhiều suất: **Σ vé `PAID` / Σ sức chứa** (có trọng số theo sức chứa), không lấy trung bình các tỷ lệ. Ghi trong `description`, `returns`, `notes` của `get_occupancy_report`. |
| Promotion, ML | Giữ `new_endpoint` / `needs_ml`; không suy đoán công thức hay đầu ra. |
| `search_policy` | Giữ `new_endpoint`. Nguồn là tài liệu chính sách Markdown có version, được nghiệp vụ duyệt. Vị trí đề xuất: `docs/tool-design.md`, mục “Nguồn của `search_policy`”. Chưa viết nội dung. Bài viết marketing không phải policy. Tham số `topic` là `enum`: `refund_exchange`, `age_rating`, `food_and_drink`, `membership_points`, `payment_methods`, `ticket_pickup`, `other`. |

## Hệ quả

- Mẫu dataset cho trending/occupancy phải dùng đúng các định nghĩa này trong câu trả lời kỳ vọng. Ví dụ không mô tả trending là “đang chiếu”.
- Các chi tiết trước đây còn mở (vé nào được tính, múi giờ, cửa sổ, thứ tự khi hòa, cách gộp occupancy) đã chốt ở bảng trên; endpoint có thể triển khai theo đúng định nghĩa này.
- `topic` dạng `enum` làm argument trong benchmark ổn định và so khớp chính xác được; test `test_search_policy_topic_is_closed_enum`.

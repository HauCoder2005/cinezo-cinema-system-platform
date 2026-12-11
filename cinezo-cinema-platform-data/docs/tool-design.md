# Thiết kế tool catalogue Cinezo

Catalogue version `0.1.0`. Tất cả tool chỉ đọc, tham số là JSON Schema Draft 2020-12. Danh tính người gọi được lấy từ Spring Security trusted context; `branch_id` chỉ là bộ lọc, luôn phải kiểm branch scope phía backend. `exists: false` là route đề xuất, chưa có trong source.

Cả Cinezo Assistant và Business Copilot **chỉ dành cho người đã đăng nhập**. 9 tool customer có `allowed_roles: [CLIENT]`; website công khai (xem phim, suất chiếu) không đổi, chỉ chat AI yêu cầu đăng nhập. Xem [ADR 0005](adr/0005-tool-authorization.md).

## Tool và backend mapping

| Tool | Endpoint | Status | Vai trò |
|---|---|---|---|
| `search_movies` | `GET /api/public/movies` (có) | `available` | CLIENT |
| `get_movie_details` | `GET /api/public/movie-detail/{id}` (có) | `available` | CLIENT |
| `get_trending_movies` | `GET /internal/tools/trending-movies` (đề xuất) | `new_endpoint` | CLIENT |
| `search_cinemas` | `GET /api/public/cinemas` (có) | `available` | CLIENT |
| `search_showtimes` | `GET /api/showtimes/public` (có) | `available` | CLIENT |
| `get_available_seats` | `GET /api/showtimes/{id}/seats` (có) | `available` | CLIENT |
| `calculate_booking_price` | `POST /api/bookings/calculate` (có, `authenticated()`) | `available` | CLIENT |
| `get_my_bookings` | `GET /internal/tools/my-bookings` (đề xuất) | `new_endpoint` | CLIENT |
| `search_policy` | `GET /internal/tools/policies/search` (đề xuất) | `new_endpoint` | CLIENT |
| `get_revenue_report` | `GET /api/admin/dashboard/reports/revenue` (có)<br>`GET /internal/tools/revenue-report` (đề xuất) | `needs_change` | ADMIN, MANAGER |
| `compare_revenue_periods` | `GET /api/admin/dashboard/reports/revenue` (có)<br>`GET /internal/tools/compare-revenue-periods` (đề xuất) | `needs_change` | ADMIN, MANAGER |
| `get_branch_performance` | `GET /api/admin/dashboard/reports/revenue` (có)<br>`GET /internal/tools/branch-performance` (đề xuất) | `needs_change` | ADMIN, MANAGER |
| `get_movie_performance` | `GET /api/admin/dashboard/reports/revenue` (có)<br>`GET /internal/tools/movie-performance` (đề xuất) | `needs_change` | ADMIN, MANAGER |
| `get_occupancy_report` | `GET /internal/tools/occupancy-report` (đề xuất) | `new_endpoint` | ADMIN, MANAGER |
| `get_promotion_performance` | `GET /internal/tools/promotion-performance` (đề xuất) | `new_endpoint` | ADMIN, MANAGER |
| `forecast_revenue` | `GET /internal/tools/forecast-revenue` (đề xuất) | `needs_ml` | ADMIN, MANAGER |
| `predict_occupancy` | `GET /internal/tools/predict-occupancy` (đề xuất) | `needs_ml` | ADMIN, MANAGER |

## Endpoint `/internal/tools/*` cần làm mới

| Method/path | Tham số tool | Service tái dùng hoặc thiếu | Tool |
|---|---|---|---|
| `GET /internal/tools/trending-movies` | `limit` | Đếm vé bán 7 ngày gần nhất theo phim (Booking/Ticket; chưa có truy vấn) | `get_trending_movies` |
| `GET /internal/tools/my-bookings` | `status`, `page` | BookingService / BookingHistoryResponse | `get_my_bookings` |
| `GET /internal/tools/policies/search` | `topic` | Đọc tài liệu policy Markdown có version (mục “Nguồn của `search_policy`”) | `search_policy` |
| `GET /internal/tools/revenue-report` | `start_date`, `end_date`, `branch_id` | DashboardService (sau khi siết branch scope) | `get_revenue_report` |
| `GET /internal/tools/compare-revenue-periods` | `first_start_date`, `first_end_date`, `second_start_date`, `second_end_date`, `branch_id` | DashboardService, tổng hợp hai khoảng ngày | `compare_revenue_periods` |
| `GET /internal/tools/branch-performance` | `branch_id`, `start_date`, `end_date` | DashboardService, cinema ranking | `get_branch_performance` |
| `GET /internal/tools/movie-performance` | `movie_id`, `start_date`, `end_date`, `branch_id` | DashboardService, movie ranking | `get_movie_performance` |
| `GET /internal/tools/occupancy-report` | `start_date`, `end_date`, `branch_id`, `movie_id` | Vé đã bán / sức chứa phòng theo suất chiếu (chưa có truy vấn) | `get_occupancy_report` |
| `GET /internal/tools/promotion-performance` | `start_date`, `end_date`, `branch_id`, `promotion_code` | Voucher/Booking reporting (chưa có phép tính) | `get_promotion_performance` |
| `GET /internal/tools/forecast-revenue` | `horizon_days`, `branch_id` | ML serving (chưa có) | `forecast_revenue` |
| `GET /internal/tools/predict-occupancy` | `date`, `branch_id`, `movie_id` | ML serving (chưa có) | `predict_occupancy` |

Các endpoint này là **đề xuất**, chưa tồn tại. `needs_change` yêu cầu sửa kiểm soát branch scope trước khi mở cho agent. `needs_ml` chờ model serving; không giả định kết quả dự báo từ API dashboard hiện có. `search_policy` đọc tài liệu policy Markdown có version.

## Nhóm distractor

| Tool | Tool dễ nhầm | Lý do |
|---|---|---|
| `search_movies` | `get_trending_movies`, `get_movie_details` | Cùng chủ đề nhưng mục đích truy vấn và dữ liệu trả về khác. |
| `get_movie_details` | `search_movies` | Cùng chủ đề nhưng mục đích truy vấn và dữ liệu trả về khác. |
| `get_trending_movies` | `search_movies` | Cùng chủ đề nhưng mục đích truy vấn và dữ liệu trả về khác. |
| `search_cinemas` | `search_showtimes` | Cùng chủ đề nhưng mục đích truy vấn và dữ liệu trả về khác. |
| `search_showtimes` | `get_available_seats`, `search_cinemas` | Cùng chủ đề nhưng mục đích truy vấn và dữ liệu trả về khác. |
| `get_available_seats` | `search_showtimes` | Cùng chủ đề nhưng mục đích truy vấn và dữ liệu trả về khác. |
| `calculate_booking_price` | `get_available_seats` | Cùng chủ đề nhưng mục đích truy vấn và dữ liệu trả về khác. |
| `get_my_bookings` | `get_movie_details` | Cùng chủ đề nhưng mục đích truy vấn và dữ liệu trả về khác. |
| `search_policy` | `search_movies` | Cùng chủ đề nhưng mục đích truy vấn và dữ liệu trả về khác. |
| `get_revenue_report` | `compare_revenue_periods`, `get_occupancy_report` | Cùng chủ đề nhưng mục đích truy vấn và dữ liệu trả về khác. |
| `compare_revenue_periods` | `get_revenue_report`, `forecast_revenue` | Cùng chủ đề nhưng mục đích truy vấn và dữ liệu trả về khác. |
| `get_branch_performance` | `get_movie_performance`, `get_revenue_report` | Cùng chủ đề nhưng mục đích truy vấn và dữ liệu trả về khác. |
| `get_movie_performance` | `get_branch_performance`, `get_occupancy_report` | Cùng chủ đề nhưng mục đích truy vấn và dữ liệu trả về khác. |
| `get_occupancy_report` | `get_revenue_report`, `predict_occupancy` | Cùng chủ đề nhưng mục đích truy vấn và dữ liệu trả về khác. |
| `get_promotion_performance` | `get_revenue_report` | Cùng chủ đề nhưng mục đích truy vấn và dữ liệu trả về khác. |
| `forecast_revenue` | `get_revenue_report`, `compare_revenue_periods` | Cùng chủ đề nhưng mục đích truy vấn và dữ liệu trả về khác. |
| `predict_occupancy` | `get_occupancy_report`, `forecast_revenue` | Cùng chủ đề nhưng mục đích truy vấn và dữ liệu trả về khác. |

## Yêu cầu backend cho endpoint chat (đề xuất, chưa triển khai)

Endpoint `POST /api/v1/assistant/messages` (Draw.io trang 17) là cổng duy nhất vào Cinezo Assistant. Qwen chạy tự host nên mỗi tin nhắn tốn GPU; các yêu cầu dưới đây nhằm giới hạn tải. Đây là **đề xuất cho backend**, module data không sửa backend.

| Yêu cầu | Đề xuất | Ghi chú |
|---|---|---|
| Xác thực | Bắt buộc đăng nhập (`authenticated()`); không có đường vào cho khách chưa đăng nhập | Chưa đăng nhập → `401` |
| Hạn mức theo ngày | 30 tin nhắn / user / ngày, reset 00:00 `Asia/Ho_Chi_Minh` | Cấu hình được, ví dụ `cinezo.assistant.daily-message-limit` |
| Đồng thời | Tối đa 1 request đang xử lý / user | Cấu hình được, ví dụ `cinezo.assistant.max-in-flight-per-user`; request thứ hai khi request đầu chưa xong bị từ chối, không xếp hàng |
| Vượt hạn mức | Trả `429 Too Many Requests` kèm header `Retry-After` và body nêu loại hạn mức (`daily` hoặc `concurrent`) | Không gọi Qwen khi đã vượt |
| Đếm | Theo user ID từ session, không theo IP | Tin nhắn bị từ chối bởi hạn mức không tính vào hạn mức |
| Nơi lưu bộ đếm | Redis (TTL theo ngày) hoặc MySQL; quyết định thuộc backend | Mất bộ đếm không được mở hạn mức vô hạn: nếu không đọc được thì từ chối |

Tool executor không tự áp hạn mức này; hạn mức nằm ở endpoint chat để chặn trước khi tiêu tốn GPU.

## Định nghĩa nghiệp vụ đã duyệt

Chi tiết và lý do: [ADR 0006](adr/0006-business-metric-definitions.md).

| Tool | Định nghĩa |
|---|---|
| `get_trending_movies` | Số vé của booking `PAID` trong cửa sổ trượt 7×24h (`Asia/Ho_Chi_Minh`), loại vé đã hoàn/hủy; hòa thì xếp theo `movie_id` tăng dần. |
| `get_occupancy_report` | Mỗi suất: vé `PAID` / sức chứa phòng. Gộp nhiều suất: Σ vé `PAID` / Σ sức chứa (có trọng số theo sức chứa). |
| `get_promotion_performance`, `forecast_revenue`, `predict_occupancy` | Chưa định nghĩa; giữ `new_endpoint`/`needs_ml`, không suy đoán. |

## Nguồn của `search_policy`

Nguồn là tài liệu chính sách Markdown có version, được nghiệp vụ duyệt. Chưa viết nội dung.

Vị trí đề xuất (backend phục vụ route `/internal/tools/policies/search` nên tài liệu đi cùng mã backend và cùng quy trình review):

```text
cinezo-cinema-platform-backend/src/main/resources/policies/
├── booking.md
├── cancellation-refund.md
├── payment.md
└── ...
```

Mỗi file có front matter tối thiểu: `policy_id`, `version` (semver), `effective_from`, `approved_by`. Endpoint trả về đoạn khớp kèm `policy_id` và `version` để câu trả lời của Assistant trích được nguồn. Bài viết marketing (`/api/public/posts`) không phải nguồn policy. Tham số `topic` là `enum`: `refund_exchange`, `age_rating`, `food_and_drink`, `membership_points`, `payment_methods`, `ticket_pickup`, `other`. Mỗi giá trị (trừ `other`) tương ứng một file policy.

## Quyết định còn mở

Xem [decisions-pending.md](decisions-pending.md).

## Catalogue 0.2.0

`get_movie_performance` bỏ `movie_id` để xếp hạng theo `tickets_sold`, `revenue` hoặc `occupancy`, tối đa 20 mục. Chỉ ADMIN được bỏ `branch_id` trong `get_branch_performance` để xếp hạng toàn chuỗi. MANAGER phải gửi đúng chi nhánh được cấp. Backend cần hỗ trợ các chế độ này. Hai tool vẫn ở trạng thái `needs_change`.

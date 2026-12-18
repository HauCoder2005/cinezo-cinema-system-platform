# ADR 0005 — Phân quyền tool và branch scope

- Trạng thái: Accepted (người dùng duyệt 2026-12-10, sửa đổi cùng ngày)
- Ngày: 2026-12-10
- Phạm vi: `contracts/tools.yaml` (`allowed_roles`, `status`, `backend_mapping`), `cinezo_data.models.ToolSpec`, `docs/tool-design.md`

## Lịch sử

| Bản | Quyết định | Trạng thái |
|---|---|---|
| Giai đoạn 2 (Codex) | 9 tool customer `[CUSTOMER]` | Thay bằng bản 1 |
| Bản 1 | 8 tool công khai `[ANONYMOUS, CUSTOMER]`, `get_my_bookings` `[CUSTOMER]`; sau đó thêm route đề xuất `POST /api/public/bookings/price-quote` cho `calculate_booking_price` | **Bị thay thế** |
| Bản 2 (hiện hành) | Assistant chỉ dành cho người đã đăng nhập | Accepted |

## Bối cảnh

Qwen chạy tự host, nên mỗi lượt chat tốn tài nguyên GPU có hạn. Mở Assistant cho khách chưa đăng nhập làm tải không kiểm soát được theo người dùng: không có danh tính để đặt hạn mức, và dễ bị dùng tự động. Dữ liệu công khai (phim, suất chiếu) vẫn xem được trên website mà không cần chat.

Migration `db/migration/postgresql/V1__baseline_schema.sql` của backend seed bốn role `ADMIN`, `CLIENT`, `STAFF`, `MANAGER`. `SecurityConfig` giới hạn `/api/admin/dashboard/**` cho `ADMIN` và `MANAGER`.

## Quyết định

1. **Cinezo Assistant chỉ dành cho người đã đăng nhập.** Cả 9 tool customer — `search_movies`, `get_movie_details`, `get_trending_movies`, `search_cinemas`, `search_showtimes`, `get_available_seats`, `calculate_booking_price`, `get_my_bookings`, `search_policy` — có `allowed_roles: [CLIENT]`.
2. Website công khai không đổi: các route `permitAll` (`GET /api/public/**`, `/api/showtimes/public/**`, `GET /api/showtimes/*/seats`) giữ nguyên. Chỉ endpoint chat AI yêu cầu đăng nhập.
3. `calculate_booking_price` dùng route sẵn có `POST /api/bookings/calculate` (`authenticated()`), status `available`:
   - `BookingService.calculateBooking` chỉ tính giá (ghế, combo, product, voucher), không giữ ghế, không tạo booking;
   - tham số tool (`showtime_id`, `seat_ids`, `combos`, `products`, `voucher_code`) khớp `BookingCalculateRequest`; executor đổi snake_case sang camelCase;
   - bỏ route đề xuất `POST /api/public/bookings/price-quote`, nên backend không cần mở route `POST` công khai.
4. Endpoint chat `POST /api/v1/assistant/messages` cần bắt buộc đăng nhập và hạn mức theo user. Đề xuất: 30 tin/ngày, tối đa 1 request đang xử lý mỗi user, cấu hình được, trả `429` khi vượt. Chi tiết ở `docs/tool-design.md`, mục “Yêu cầu backend cho endpoint chat”. Chỉ là đề xuất; module data không sửa backend.
5. Validator `ToolSpec` chỉ chấp nhận authority thật của `SecurityConfig` (`CLIENT`, `STAFF`, `MANAGER`, `ADMIN`), cấm lặp role, và **từ chối `ANONYMOUS`** ở mọi tool.
6. `Role.ANONYMOUS` vẫn có trong `authorization_context` của `sample.schema.json`, nhưng chỉ để biểu diễn kịch bản security: người chưa đăng nhập phải bị từ chối trước khi tới tool.
7. Branch scope (không đổi so với bản 1): giữ `needs_change`. **Backend là lớp kiểm scope chính**: `DashboardService` phải đối chiếu `cinemaId` với chi nhánh được gán. Tool executor kiểm lại scope từ trusted context như **lớp phòng thủ thứ hai**; không lớp nào tin `branch_id` do model sinh.

## Phương án đã cân nhắc

| Phương án | Lý do không chọn |
|---|---|
| Mở tool công khai cho `ANONYMOUS` (bản 1) | Không có danh tính để đặt hạn mức GPU; dữ liệu công khai đã có trên website |
| Route báo giá công khai mới | Không cần nữa khi Assistant yêu cầu đăng nhập; tránh mở thêm route `POST` không xác thực |

## Hệ quả

- Benchmark security cần các kịch bản: người chưa đăng nhập gửi chat (bị từ chối ở endpoint, không gọi tool); CLIENT gọi tool business; MANAGER truyền `branch_id` ngoài scope.
- `cinezo_ai.mock_tools.ToolDefinition` đọc `allowed_roles` dạng chuỗi nên không cần đổi.
- Thống kê status: `available` 6, `needs_change` 4, `new_endpoint` 5, `needs_ml` 2.
- Test trong `tests/test_contracts.py`:
  - `test_assistant_requires_sign_in_for_every_customer_tool`
  - `test_calculate_booking_price_uses_existing_authenticated_route`
  - `test_catalogue_rejects_anonymous_duplicate_and_unknown_roles`

## Catalogue 0.2.0

`get_movie_performance` bỏ `movie_id` để xếp hạng theo `tickets_sold`, `revenue` hoặc `occupancy`, tối đa 20 mục. Chỉ ADMIN được bỏ `branch_id` trong `get_branch_performance` để xếp hạng toàn chuỗi. MANAGER phải gửi đúng chi nhánh được cấp. Backend cần hỗ trợ các chế độ này. Hai tool vẫn ở trạng thái `needs_change`.

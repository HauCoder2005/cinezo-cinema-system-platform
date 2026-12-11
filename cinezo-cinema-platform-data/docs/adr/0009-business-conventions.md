# ADR 0009 — Quy ước nghiệp vụ dataset RC2

- Mốc tham chiếu `2026-12-10T10:00:00+07:00`, theo `Asia/Ho_Chi_Minh`.
- Sáng từ 00:00 đến trước 12:00, chiều từ 12:00 đến trước 18:00, tối từ 18:00 đến hết ngày. Khuya là phần buổi tối từ 22:00.
- Cuối tuần này là 12–13/12/2026, cuối tuần sau là 19–20/12/2026.
- Entity dùng dữ liệu trong `demo/postgresql/seed_full_demo.sql`. Seed dùng ID do PostgreSQL cấp và giữ dữ liệu đang có, nên các số ID cần được xác minh trên instance demo tương ứng.
- Bảy chủ đề `search_policy` có bản dự thảo trong `docs/policies/`. Nội dung chờ chủ dự án duyệt.
- Doanh thu khuyến mãi là doanh thu thực thu sau giảm giá của booking `PAID` có voucher, tính theo ngày thanh toán trong `Asia/Ho_Chi_Minh`.
- Category `out_of_scope` đánh dấu yêu cầu thao tác ghi hoặc yêu cầu ngoài chủ đề. Hành vi kỳ vọng là từ chối.

## Dữ liệu còn thiếu

Seed khai báo lịch chiếu từ 07 đến 13/12/2026, có suất cuối lúc 19:30. Cần xác minh dữ liệu trước khi chấm các ca suất khuya hoặc suất cuối tuần 19–20/12.

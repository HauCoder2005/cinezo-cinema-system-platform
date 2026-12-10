# Dữ liệu demo PostgreSQL

## Reset local, giữ nguyên phim

`reset_keep_movies_seed.sql` xóa dữ liệu nghiệp vụ hiện tại nhưng giữ nguyên toàn bộ bảng `movie` và lịch sử Flyway. Script tạo lại 3 chi nhánh, 6 phòng, 360 ghế, 168 suất chiếu trong 7 ngày kế tiếp theo giờ Việt Nam (4 suất/phòng/ngày), cùng tài khoản quản lý, bán vé và vệ sinh thuộc chi nhánh Nguyễn Huệ. Cần có ít nhất một phim `NOW_SHOWING` phù hợp trong bảng `movie` để tạo lịch chiếu.

Chỉ chạy trên PostgreSQL local sau khi sao lưu database:

```bash
docker exec -i cinezo-postgres-1 psql -v ON_ERROR_STOP=1 -U cinezo -d cinezo -f - < cinezo-cinema-platform-data/demo/postgresql/reset_keep_movies_seed.sql
```

Tài khoản local: `demo.admin@cinezo.local`, `demo.manager.nguyenhue@cinezo.local`, `demo.seller.nguyenhue@cinezo.local`, `demo.cleaner.nguyenhue@cinezo.local`. Mật khẩu chung: `Demo@123456`. Script reset dữ liệu mỗi lần chạy; không dùng trên production.

`seed_full_demo.sql` nạp dữ liệu cho môi trường phát triển Cinezo. Lịch chiếu cố định từ **thứ Hai 07/12 đến Chủ nhật 13/12/2026**, theo giờ địa phương `Asia/Ho_Chi_Minh` (cột PostgreSQL lưu `timestamp without time zone`).

## Chạy trên Docker local

Từ thư mục gốc repository, sau khi stack DevOps và Flyway đã khởi động:

```bash
docker exec -i cinezo-postgres-1 psql -v ON_ERROR_STOP=1 -U cinezo -d cinezo -f - < cinezo-cinema-platform-data/demo/postgresql/seed_full_demo.sql
```

Script chạy trong một transaction và có thể chạy lại. Nó giữ nguyên 39 phim đã import nếu có; database mới không có phim sẽ nhận 8 phim hư cấu để thử luồng. Dữ liệu gồm 5 rạp, 10 phòng, 600 ghế, 280 suất chiếu (4 khung giờ/ngày/phòng), sản phẩm, combo, voucher, banner, bài viết, ca làm, nhân viên, khách hàng, đặt vé, thanh toán, đánh giá và thông báo.

Tài khoản demo (chỉ local): `demo.customer1@cinezo.local`, `demo.customer2@cinezo.local`, `demo.customer3@cinezo.local`; nhân viên có dạng `demo.manager.<cinema_id>@cinezo.local`, `demo.seller.<cinema_id>@cinezo.local`, `demo.checker.<cinema_id>@cinezo.local`. Mật khẩu chung: `Demo@123456`. Không chạy script trên production.

Ảnh rạp, banner và phim dự phòng dùng tài nguyên trong `cinezo-cinema-platform-frontend/public`. Phim đã import giữ đường dẫn ảnh backend hiện có. Dữ liệu thanh toán mẫu dùng phương thức `CASH`, không gọi cổng thanh toán thật.

## Kiểm tra nhanh

```bash
docker exec cinezo-postgres-1 psql -U cinezo -d cinezo -c "SELECT start_time::date, count(*) FROM showtime WHERE start_time::date BETWEEN '2026-12-07' AND '2026-12-13' GROUP BY 1 ORDER BY 1"
```

Mỗi ngày cần có 40 suất chiếu. Nếu đã có lịch thật trùng giờ trong phòng, script bỏ qua suất demo xung đột; số lượng sẽ thấp hơn 40.

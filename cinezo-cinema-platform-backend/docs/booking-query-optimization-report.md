# Tối ưu truy vấn luồng ghế và booking

## Phạm vi và hiện trạng

- Backend hiện dùng `JdbcTemplate`, không có Spring Data JPA trong `pom.xml`; vì vậy không có cấu hình Hibernate/JPA để chỉnh.
- `SeatStatusService.getSeatStatusByShowtime` gọi thêm một truy vấn cho mỗi ghế đang giữ để xác định chủ sở hữu.
- `BookingService.calculateSeatPrices` gọi truy vấn ghế và trạng thái booking cho từng ghế. `createBooking` và `createWalkInBooking` còn kiểm tra lặp trạng thái ghế trước bước tính tiền.

## Thay đổi

- Lấy danh sách ghế người dùng đang giữ bằng một truy vấn cho cả suất chiếu; bỏ truy vấn trong vòng lặp dựng seat map.
- Lấy ghế được yêu cầu và danh sách ghế đã đặt bằng hai truy vấn, rồi kiểm tra trong bộ nhớ. Truy vấn ghế chỉ lấy đúng các ID thuộc phòng của suất chiếu.
- Bỏ lượt kiểm tra trạng thái ghế trùng lặp ở hai luồng tạo booking, nhưng giữ kiểm tra trước khi ghi booking. Dùng lại `Showtime` đã đọc trong cùng luồng.
- Bỏ `DISTINCT` và phép JOIN qua `room` không cần thiết trong truy vấn danh sách ghế theo suất chiếu.
- Xóa một method truy vấn ghế đã bị comment toàn bộ trong `SeatRepository`.

Số truy vấn trạng thái ghế của người dùng giảm từ `1 + số ghế đang giữ` xuống `1`. Phần tra cứu ghế và trạng thái đã đặt khi tính giá giảm từ `2 × số ghế yêu cầu` xuống `2` truy vấn. Đây là đếm tĩnh từ source, chưa phải số đo độ trễ thực tế.

## Xác minh

- Chạy bằng Maven/Java 25 trong Docker: `mvn -q -o -Dtest=SeatStatusServiceTest,BookingQueryTest test` — 2 test đạt, 0 lỗi.
- Chưa có `EXPLAIN ANALYZE`, benchmark hoặc số đo trên dữ liệu thực. Chưa điều chỉnh Hikari pool vì thiếu số liệu tải và giới hạn kết nối database.

## Điểm cần đo tiếp

- Theo dõi thời gian và số kết nối đang dùng ở các endpoint booking/seat map dưới tải thực tế.
- Luồng MoMo gọi HTTP khi transaction tạo booking còn mở; cần đo thời gian provider và thiết kế lại ranh giới transaction trước khi thay đổi hành vi thanh toán.
- Repo đang có đợt di chuyển thư mục chưa commit; backend mới là untracked. Không tạo branch hoặc commit để tránh gom các thay đổi ngoài nhiệm vụ.

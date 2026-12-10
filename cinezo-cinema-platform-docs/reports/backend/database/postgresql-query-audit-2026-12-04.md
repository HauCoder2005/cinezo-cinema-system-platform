# Rà soát SQL backend trên PostgreSQL — 2026-12-04

## Phạm vi và kết luận

Đã quét 32 file trong `src/main/java/com/cinezo/repositories`, đối chiếu các vị trí có dấu hiệu rủi ro với migration PostgreSQL V1, cấu hình runtime và các vị trí gọi JDBC ngoài repository. Đây là **rà soát tĩnh toàn bộ repository**, kèm một số câu SQL chạy trực tiếp bằng `psql` trên PostgreSQL 16.15. Chưa có bộ kiểm thử tích hợp cho từng method hoặc dữ liệu đủ lớn để đo hiệu năng. Vì vậy **không thể xác nhận toàn bộ query hiện ổn**. Ứng dụng khởi động được với profile `dev,postgres`, nhưng các luồng nghiệp vụ bên dưới vẫn có lỗi chắc chắn hoặc rủi ro dữ liệu.

Tổng quan tĩnh: 32 file repository; 31 file gọi JDBC, một file `SearchLogicMovie` chỉ chứa logic phụ trợ; khoảng 339 lời gọi dạng `query`, `update`, `execute` (có thể gồm method trùng tên không thuộc JDBC). Không có `@Entity`/`JpaRepository` hay dependency Spring Data JPA. Có 44 dấu backtick trong 5 file, 21 lần gọi hàm MySQL trong 8 file, 28 tham chiếu `FROM/JOIN/INTO/UPDATE user` không quote trong 6 file. Có 111 `catch (Exception/RuntimeException)` trong 14 file; nhiều nhánh trả `false`, `0`, `null` hoặc danh sách rỗng, che lỗi SQL.

## Bằng chứng lỗi trên database hiện tại

| Mức | Vị trí | Bằng chứng | Hậu quả |
|---|---|---|---|
| P0 | `UserRepository` và các query `user` không quote | `select count(*) from user where email = 'x@example.com'` trả `column "email" does not exist`. `FROM user` đơn lẻ được PostgreSQL hiểu là giá trị người dùng hiện tại, không phải bảng `"user"`. `INSERT INTO user` lỗi cú pháp. | Đăng ký/đăng nhập và các truy vấn người dùng không tin cậy; `existsByEmail` nuốt exception và trả `false`. |
| P0 | `SeatHoldRepository.holdSeat` | Query chỉ bỏ qua hold **còn hạn**, nhưng V1 có `UNIQUE(showtime_id, seat_id)` cho cả hold hết hạn. Khi hold cũ chưa được dọn, `INSERT` vướng unique và method trả `false`. | Không giữ lại được ghế sau khi hold cũ hết hạn; lỗi bị che. Chưa kiểm thử đồng thời. |
| P0 | `BookingRepository.generateBookingCode` | `IFNULL(MAX(id), 0) + 1` không chạy trên PostgreSQL; catch trả cố định `BK00000001`. Ngay cả khi đổi `IFNULL` thành `COALESCE`, `MAX(id)+1` vẫn có race giữa hai booking. | Trùng mã booking và lỗi khi ghi; cần sinh mã từ ID đã cấp/sequence hoặc cơ chế duy nhất được thiết kế theo giao dịch. |
| P1 | `MovieRepository`, `MovieReviewRepository`, `InvoiceRepository`, `BookingRepository`, `AuditLogRepository` | Backtick gây `syntax error at or near "`"` trên PostgreSQL. `MovieRepository` còn dùng cột `cast` trong SQL. | Đọc/ghi phim, review, invoice, booking history, audit log có thể lỗi. |
| P1 | `MovieRepository`, `ShowtimeRepository`, `ShowtimeSchedulerAdminRepository` | `CURDATE()` không tồn tại trên PostgreSQL. | Tìm phim/lịch chiếu theo trạng thái lỗi. |
| P1 | `InvoiceRepository`, `BookingRepository` | `GROUP_CONCAT()` không tồn tại; PostgreSQL dùng `string_agg` với cú pháp khác. | Danh sách hóa đơn/lịch sử booking lỗi. |
| P1 | `ShowtimeSchedulerAdminRepository.insertShowtime` | `LAST_INSERT_ID()` không tồn tại; còn phụ thuộc connection khi tách `INSERT` và đọc ID. | Tạo suất chiếu không trả được ID. Dùng `RETURNING id`/`KeyHolder` theo dialect. |
| P1 | `OtpRepository`, `RefreshTokenRepository`, `BookingRepository` | `DATE_SUB()` không tồn tại. | Rate limit OTP, dọn token và hủy booking quá hạn lỗi hoặc trả kết quả sai do catch. |
| P1 | `PriceAdjustmentAdminRepository` | `FIND_IN_SET()` không tồn tại. | Kiểm tra trùng lịch điều chỉnh giá lỗi. |
| P1 | `AuditLogRepository` | Query `select * from \`audit_log\` where name` không có điều kiện hợp lệ; `create` ghi cột `resouce_type`, trong khi schema là `resource_type`. | Search và insert audit log lỗi; catch trả rỗng/false. |

Các repository còn có SQL MySQL DDL trong `@PostConstruct` (`ScheduleRepository`, `StaffScheduleSwapRequestRepository`, `StaffScheduleUrgentRequestRepository`, `UserNotificationRepository`). Runtime đã bỏ qua các DDL đó khi Flyway bật; V1 là nguồn schema PostgreSQL. SQL nghiệp vụ bên trong các repository này chưa được kiểm thử hết.

## JDBC và JPA

Không có cơ sở để nói JPA nhanh hơn JDBC ở đây; database hiện chỉ có schema và vài dòng vai trò gốc, chưa có tải hoặc `EXPLAIN ANALYZE`. Việc thêm JPA cho mọi bảng sẽ tạo mapping và đường ghi song song khi SQL hiện còn sai dialect. Ưu tiên sửa tính đúng trước, sau đó mới đo query count và execution plan.

Ứng viên JPA sau khi thống nhất PostgreSQL làm đích: CRUD đơn bảng của `BannerRepository`, `ProductRepository`, `CinemaRepository`, `OtpRepository`, `RefreshTokenRepository`. Giữ JDBC cho booking/seat hold, lịch chiếu có lock và conflict, báo cáo tổng hợp, truy vấn pricing động. Mỗi chuyển đổi cần test hành vi trước/sau, xác minh transaction, SQL sinh bởi Hibernate và N+1. Không tự chuyển mô hình ID integer hiện hữu sang UUID hoặc sửa migration V1 đã áp dụng.

## Thứ tự sửa đề xuất

1. Chốt PostgreSQL là database vận hành chính hay chỉ là baseline thử nghiệm: `AGENTS.md` và sơ đồ kiến trúc vẫn ghi MySQL là authoritative, trong khi `.env` hiện dùng PostgreSQL. Quyết định này ảnh hưởng mọi query, migration và test.
2. Sửa auth/user, booking code và seat hold bằng test PostgreSQL thực; không nuốt lỗi SQL thành kết quả nghiệp vụ.
3. Chuyển từng nhóm repository theo feature: movie/showtime, booking/payment, pricing, reporting, staff. Giữ query phức tạp bằng JDBC với tham số bind; dùng JPA cho CRUD đơn bảng sau khi có test.
4. Bổ sung bộ test tích hợp PostgreSQL cho mỗi repository và các luồng API; chạy fixture có dữ liệu, case đồng thời, rollback. Đo `EXPLAIN (ANALYZE, BUFFERS)` sau khi có lượng dữ liệu đại diện trước khi thêm index hoặc tuyên bố cải thiện hiệu năng.

## Giới hạn xác minh

Rà soát tĩnh tìm được lỗi chắc chắn nhưng không chứng minh mọi query còn lại đúng. Chưa chạy 339 lời gọi JDBC với đủ nhánh tham số/dữ liệu. Không thay đổi business logic, migration V1 hoặc schema production trong lượt rà soát này.

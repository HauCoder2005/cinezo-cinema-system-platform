# Kết quả kiểm chứng database — 2026-12-04

## Database tests đã thực thi

Môi trường: container tạm `mysql:8.4`, server báo `8.4.13`; không mở cổng. Database `cinezo_audit` chạy `V01`, `V02`, `V03`, `V06`, nạp `src/test/resources/db/schema-integrity-fixture.sql` và thực hiện các case bên dưới. Database mới `cinezo_full` chạy từ trống theo `V01`, `V02`, `V03`, `V04`, `V06`, tạo 29 bảng. Sau khi thêm unique payment success, database `cinezo_final` chạy lại SQL tổng hợp từ trống, tạo 29 bảng, nạp fixture và kiểm thử unique đó. Đây là chạy SQL bằng MySQL client, chưa phải Flyway engine.

| Case | Kết quả quan sát |
|---|---|
| Duplicate `(showtime_id,seat_id)` | Bị từ chối `1062`, key `uq_showtime_seat` |
| Booking tham chiếu showtime không tồn tại | Bị từ chối `1452`, FK `fk_booking_showtime` |
| Payment amount âm | Bị từ chối `3819`, CHECK `ck_payment_amount` |
| Trùng MoMo provider reference | Bị từ chối `1062`, key `uq_payment_reference` |
| Cinema status UNKNOWN | Bị từ chối `3819`, CHECK `ck_cinema_status` |
| Hai ticket cùng booking seat | Bị từ chối `1062`, key `uq_ticket_booking_seat` |
| Hai payment attempt cùng SUCCEEDED cho một booking | Bị từ chối `1062`, key `uq_payment_one_success` |
| Transaction insert booking rồi ROLLBACK | `COUNT(*) = 0` |
| Hai lệnh cập nhật inventory tuần tự với `WHERE status='AVAILABLE'` | Lệnh đầu `ROW_COUNT=1`, lệnh sau `ROW_COUNT=0` |
| Hai transaction MySQL tranh chấp cùng inventory row | Giao dịch thứ nhất giữ lock 2 giây và cập nhật 1 row; giao dịch thứ hai chờ rồi cập nhật 0 row |

Đây là test DDL thủ công trên MySQL, **không phải** test Flyway engine, concurrent HTTP hoặc end-to-end. `V06` là migration cũ; chưa xác nhận Spring Session JDBC tương thích. Test lock chỉ chứng minh cập nhật inventory có điều kiện; chưa có test double booking qua service, callback lặp, payment amount mismatch, session schema hay mọi workflow.

## Existing Backend tests

Thử `./mvnw test -q` dừng trước khi chạy test: `JAVA_HOME environment variable is not defined correctly`; `java` không có trong PATH và `/usr/lib/jvm` không tồn tại. Vì vậy **không có kết quả pass/fail** của legacy tests. Test resource hiện dùng H2 `schema-test.sql`, không xác nhận MySQL DDL mới.

## Compatibility blockers

`pom.xml` chưa có Flyway; source JDBC còn dùng schema cũ và `schema.sql`; schema session JDBC chưa có. Không thể bật schema mới cho ứng dụng hiện tại mà không sửa query theo từng domain. Có các bất biến liên bảng không thể bảo vệ bằng CHECK: `booking_seat` phải thuộc cùng showtime của booking; trạng thái chi nhánh/phòng/phim phải được kiểm tra khi thao tác. Unique generated column chặn hai attempt SUCCEEDED ở thời điểm hiện tại nhưng không thay thế kiểm tra transition và callback idempotent. Những việc này nằm trong [backlog](../business-audit/repair-backlog.md).

## Regression tests cần làm

Sau khi chốt business rules và mapping: test MySQL Testcontainers cho migration từ trống, hai booking cùng ghế đồng thời, callback lặp/song song, callback muộn, voucher usage đồng thời, thay đổi trạng thái chi nhánh khi có booking, room overlap, transaction rollback trên failure external payment, session JDBC. Mọi test executable đặt trong Backend module.

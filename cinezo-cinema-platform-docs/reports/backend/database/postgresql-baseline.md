# PostgreSQL baseline cho backend hiện tại

## Phạm vi

Migration `V1__baseline_schema.sql` tạo schema mới từ `backend/src/main/resources/schema.sql`, là cấu trúc 28 bảng đang được JDBC repositories sử dụng. File `backend/docs/generated-core-schema.sql` là bản thiết kế đề xuất khác cấu trúc hiện tại nên không dùng làm baseline. Migration không chuyển dữ liệu nghiệp vụ từ MySQL; chỉ thêm bốn vai trò gốc của dump.

## Cách chạy

- Tạo database PostgreSQL **trống** và đặt `DB_URL=jdbc:postgresql://<host>:5432/<database>`, `DB_USERNAME`, `DB_PASSWORD`.
- Khởi động backend với Spring profile `postgres` (có thể ghép với `dev` hoặc `prod`). Flyway sẽ tự chạy migration một lần và ghi vào `flyway_schema_history`.
- Nếu chỉ cần tạo schema bằng `psql`: `psql -X -v ON_ERROR_STOP=1 -1 -d <database> -f cinezo-cinema-platform-backend/src/main/resources/db/migration/postgresql/V1__baseline_schema.sql`. Chỉ dùng cách này khi không định bật Flyway trên chính database đó, vì Flyway cần baseline trạng thái đã có sẵn.

## Quy đổi chính

- `AUTO_INCREMENT` thành PostgreSQL identity; `enum` thành `varchar` có `CHECK`; `tinyint` thành `smallint` để giữ các giá trị 0/1 mà JDBC hiện tại đang đọc/ghi; `json` thành `jsonb`; `datetime` thành timestamp không múi giờ.
- Giữ khóa chính, unique, 36 khóa ngoại, 37 chỉ mục phụ không trùng unique/primary, 14 mô tả cột. Hai bảng yêu cầu đổi ca/cấp bách có trigger cập nhật `updated_at` tương đương `ON UPDATE CURRENT_TIMESTAMP`.
- Tên bảng `user` và cột `movie.cast` phải đặt trong dấu nháy kép ở PostgreSQL vì là từ khóa SQL.

## Kiểm chứng

Áp dụng bằng `psql -v ON_ERROR_STOP=1 -1` trên PostgreSQL 18 database trống: thành công. Metadata xác nhận 28 bảng, 36 khóa ngoại, 4 vai trò gốc và 2 trigger. `mvn -q -DskipTests compile` chạy thành công trong container Maven/JDK 25. Chưa kiểm chứng Spring khởi động với profile `postgres` và toàn bộ JDBC repository.

## Giới hạn chuyển đổi

Đây là migration **schema**, chưa phải chuyển đổi toàn bộ ứng dụng sang PostgreSQL. Nhiều JDBC query hiện còn cú pháp MySQL (`GROUP_CONCAT`, `IFNULL`, `DATE_SUB`, `CURDATE`, `INSERT IGNORE`...), tham chiếu `user`/`cast` chưa quote và thao tác ghi `jsonb` bằng chuỗi cần đổi sang kiểu PostgreSQL phù hợp. Cần sửa repository SQL và kiểm thử luồng nghiệp vụ trước khi dùng profile `postgres` cho vận hành. Migration chỉ áp dụng cho database trống; database MySQL hiện có cần quy trình xuất/biến đổi/nạp dữ liệu riêng.

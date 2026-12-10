# Tạo database PostgreSQL trên máy khác bằng Flyway

Cần PostgreSQL đang chạy, `psql`, `createdb`, JDK 25 và Maven Wrapper của repo. Script tự dùng JDK tại `/opt/intellij/jbr` nếu máy này chưa có `java` trong `PATH`; trên máy khác hãy cài JDK 25 hoặc đặt `JAVA_HOME`. Tài khoản trong `DB_USERNAME` cần quyền `CREATEDB` nếu database chưa tồn tại. Migration `V1__baseline_schema.sql` tạo 28 bảng và bốn vai trò gốc; không chuyển dữ liệu nghiệp vụ MySQL.

Từ thư mục backend trên **máy đích**, đặt kết nối tới PostgreSQL của chính máy đó rồi chạy:

```bash
export DB_URL='jdbc:postgresql://localhost:5432/cinezo'
export DB_USERNAME='postgres'
export DB_PASSWORD='your-password'
bash scripts/bootstrap-postgres.sh
```

Script tạo database `cinezo` nếu chưa có, chạy Flyway migration, sau đó in `flyway_schema_history`. Chạy lại sẽ không tạo bảng lần hai. Nếu dùng `.env`, có thể nạp biến bằng `set -a; source .env; set +a` trước khi gọi script. Không chạy script với `DB_URL` trỏ sang máy khác ngoài ý định.

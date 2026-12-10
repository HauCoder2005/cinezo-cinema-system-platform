# Đồng bộ đường dẫn Java và root package `com.cinezo`

**Agent:** Codex · **Role:** Senior Backend Engineer · **Branch:** `main` (không tạo được nhánh mới) · **Status:** `IN_PROGRESS`

## Phạm vi và nguyên nhân

Trước thay đổi, 298 file production và 21 file test legacy nằm dưới `src/{main,test}/java/Cinezo-Cinema/Dev-Cinezo-Cinema/`, nhưng khai báo `package CinemaBooking.Group2...`. Kiểm kê tĩnh cho thấy 319/320 file Java có đường dẫn không khớp package; file thứ 320 là architecture test mới ở `com/cinezo`. Tên thư mục có dấu gạch nối không thể biểu diễn thành Java package hợp lệ. IDE/navigation và quy ước Maven bị lệch dù javac có thể đọc source từ thư mục khác package.

Root `com.cinezo` đã được người dùng phê duyệt. Đây là thay đổi cơ học theo root package; chưa gom các layer legacy (`service`, `models`, `repositories`...) thành từng `modules/<domain>` trong cùng một thay đổi. API route, tên JSON field, SQL, authentication mechanism và migration không được sửa.

## Thực hiện

| Nhóm | Trước | Sau | Số file |
|---|---|---|---:|
| Production | `src/main/java/Cinezo-Cinema/Dev-Cinezo-Cinema/...`, `CinemaBooking.Group2...` | `src/main/java/com/cinezo/...`, `com.cinezo...` | 298 |
| Test legacy | `src/test/java/Cinezo-Cinema/Dev-Cinezo-Cinema/...`, `CinemaBooking.Group2...` | `src/test/java/com/cinezo/...`, `com.cinezo...` | 21 |
| Architecture test có sẵn | `src/test/java/com/cinezo/architecture/BackendArchitectureTest.java` | Đổi importer chỉ quét `com.cinezo` | 1 |

Mọi `package`, `import` và fully qualified reference `CinemaBooking.Group2` trong Java được thay bằng `com.cinezo`. Class name và tên subpackage hiện hành được giữ nguyên để giới hạn phạm vi. Không có class bị gộp/tách; không thêm design pattern hoặc generic contract. Bản sao cây Java trước thay đổi nằm ở `/tmp/cinezo-java-pre-root-migration.tar` cho phiên hiện tại.

```mermaid
flowchart LR
    A[Java source và test legacy] --> B[Đổi prefix package và import]
    B --> C[Di chuyển theo package declaration]
    C --> D[src/main/java/com/cinezo]
    C --> E[src/test/java/com/cinezo]
    D --> F[Spring Boot scan từ com.cinezo]
```

`CinemaBookingBeApplication` hiện nằm ở `com.cinezo`, nên component scan mặc định bao phủ các subpackage. `ServletInitializer` tham chiếu cùng class sau khi đổi package. Kết luận này dựa trên cấu trúc source; chưa được xác minh bằng runtime.

## Kiểm chứng thực tế

| Kiểm tra | Kết quả |
|---|---|
| So sánh đường dẫn với package declaration cho toàn bộ 320 file Java | **PASS tĩnh:** 0 mismatch, 0 file thiếu package |
| Tìm `CinemaBooking.Group2` hoặc đường dẫn legacy trong `src/main`, `src/test` | **PASS tĩnh:** 0 match |
| Resolve import nội bộ `com.cinezo.*` trong production và test theo class source | **PASS tĩnh:** 0 unresolved import |
| So sánh với bản sao trước migration, chỉ cho phép thay `CinemaBooking.Group2` → `com.cinezo` | **PASS tĩnh:** 319/319 file legacy khớp từng byte sau phép thay thế dự kiến |
| `./mvnw test -q` trong Backend | **BLOCKED:** exit 1 trước test, `The JAVA_HOME environment variable is not defined correctly` |
| Biên dịch, Spring context, API regression, ArchUnit runtime | **NOT RUN** vì thiếu JDK hợp lệ |

Architecture test hiện vẫn sẽ báo vi phạm đối với `modules/<domain>` chưa được tạo và `PaymentController` còn phụ thuộc `BookingRepository`. Không làm yếu rule chỉ để có trạng thái PASS.

## Git, hạn chế và checkpoint

Trước thay đổi, `main` đã có hàng trăm file cũ bị đánh dấu deleted và toàn bộ cây `cinezo-*` chưa được theo dõi. Lệnh `git switch -c refactor/backend/java-package-root` thất bại vì `.git/refs/heads/...` không ghi được; không có commit, stage hay merge. Chỉ chỉnh source/test Backend và báo cáo Backend trong workspace hiện tại. Các tài liệu lịch sử trong `backend/docs` vẫn giữ tên package cũ để bảo toàn record; khi dùng phải đối chiếu source mới.

**Next action:** có JDK/`JAVA_HOME` hợp lệ rồi chạy `./mvnw test` và `./mvnw verify`; xử lý các lỗi biên dịch/runtime nếu có. Sau đó tiếp tục feature nhỏ để di chuyển vào `com.cinezo.modules.<domain>` theo chuẩn đã duyệt, kiểm thử API và ranh giới module, không thực hiện mass move package by feature trong một commit.

# Gom package backend theo nghiệp vụ và đưa movie search vào luồng truy vấn

**Ngày:** 2026-12-04 · **Agent:** Codex · **Nhánh:** `main` · **Trạng thái:** `READY_FOR_REVIEW`

## Bối cảnh

Các package gốc `com.cinezo.service`, `com.cinezo.repositories`, `com.cinezo.dtos` chứa nhiều class khác miền; exception của post nằm ở `com.cinezo.exceptions.post`, exception auth nằm trong `ultis`. `SearchLogicMovie` là helper không có caller; danh sách phim chỉ dùng điều kiện title `LIKE` tiền tố, nên tìm cụm giữa tiêu đề không khớp.

Working tree đã có trước đợt chuyển cây lớn: 744 đường dẫn cũ bị xóa và các thư mục `cinezo-*` untracked. Bản sửa này chỉ đụng backend và báo cáo này; không stage, commit hoặc sửa Git state.

## Thay đổi

| Nhóm | Vị trí sau khi sửa | Ví dụ |
|---|---|---|
| Service nghiệp vụ | `com.cinezo.service.<domain>` | `service.booking`, `service.movies`, `service.auth`, `service.content` |
| Repository nghiệp vụ | `com.cinezo.repositories.<domain>` | `repositories.booking`, `repositories.movies`, `repositories.staff` |
| DTO nghiệp vụ | `com.cinezo.dtos.<domain>.<feature>` | `dtos.movies.movie`, `dtos.movies.movie_review`, `dtos.showtime.scheduler` |
| Contract dùng chung | `com.cinezo.common.dtos`, `com.cinezo.common.persistence` | `ApiResponse`, `Icrud` |
| Exception nghiệp vụ | `service.content.exceptions`, `service.auth.exceptions` | `PostNotFoundException`, `AuthException` |
| Email integration | `service.mail` | `EmailService`, `ResendClient` |

Sau khi gom, ba cây package có **37 service/exception, 32 repository/helper, 121 DTO**, không còn file Java ở gốc mỗi cây; package khai báo khớp đường dẫn vật lý. Đã cập nhật import ở source/test. Giữ class name, public method, route, DTO JSON và truy vấn SQL ngoại trừ truy vấn tìm movie. Không ép mọi repository kế thừa `Icrud`; contract này chỉ giữ cho các repository thực sự đang dùng.

### Movie search

`SearchLogicMovie` chuyển vào `repositories.movies`, chuẩn hóa keyword tiếng Việt về ASCII, chữ thường và escape `%`, `_`, `!` cho `LIKE`. `MovieRepository` dùng kết quả đó trong cả danh sách và count của public/admin. Title được so khớp không dấu, gồm cụm ở giữa; SQL ưu tiên tiền tố đúng dấu, tiền tố không dấu, rồi từ giữa tiêu đề **trước `LIMIT/OFFSET`**. Nhờ vậy trang 1/2 và tổng số dùng một điều kiện. Không load cả catalog vào bộ nhớ để xếp hạng.

## Kiểm thử

- Maven JBR 25 `test-compile`: PASS sau khi di chuyển.
- `MovieSearchTest` kiểm chuẩn hóa/escape và cùng predicate list/count: PASS.
- `MovieControllerCharacterizationTest` và payment regression: PASS sau clean build.
- Full suite trừ `BackendArchitectureTest`: **96/96 PASS, 0 FAIL, 0 ERROR** (kiểm thử chạy lại sau khi dời `AuthException`).
- `BackendArchitectureTest` còn 2 rule FAIL từ baseline: test chờ `com.cinezo.modules.*`, trong khi lần này chỉ gom ba cây package được yêu cầu. Không vô hiệu hóa rule để có PASS giả.
- Chưa chạy MySQL integration test; cú pháp `COLLATE utf8mb4_0900_*` và execution plan cần xác nhận trên MySQL 8.4 thực tế. Truy vấn `%keyword%` có thể cần index/search strategy khác nếu catalog lớn; chưa có số liệu để khẳng định hiệu năng.

## Ranh giới tiếp theo

`controllers`, `models`, `mappers` vẫn ở package toàn cục. Việc chuyển toàn bộ sang `com.cinezo.modules.<domain>` và cắt dependency chéo cần task riêng theo từng feature, với contract/transaction test. Bản sửa này giải quyết việc tra cứu service/repository/DTO/exception theo nghiệp vụ mà không tự thay đổi business rule của các module đó.

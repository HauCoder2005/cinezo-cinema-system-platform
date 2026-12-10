# Rà soát và tối ưu logic Movie

## Phạm vi

`MovieService`, `MovieRepository` và các test liên quan. Backend đang dùng `JdbcTemplate`.

## Phát hiện và thay đổi

- Hai luồng danh sách admin/public lặp chuẩn hóa keyword và dựng `MoviePublicDtos`. Dùng chung một hàm dựng DTO, thống nhất xử lý URL media, kể cả URL CDN đã đầy đủ.
- Repository có ba khối mapping đầy đủ `ResultSet -> Movie` giống nhau. Dùng chung `mapFullMovie` và projection SQL; giữ riêng điều kiện lọc, thứ tự và tham số của từng API.
- Cập nhật movie đọc cùng bản ghi hai lần (`getMediaPathById`, `findById`). Dùng một lần `findById` để ghép dữ liệu và xử lý ảnh cũ.
- Bản cập nhật từng phần trước đây ghi đè `ageRating` thành `null` khi request không truyền trường này. Giữ giá trị cũ trong trường hợp đó.
- Bỏ phép ép kiểu `CAST(... AS DATE)` trong biểu thức trạng thái vì `release_date` và `end_date` đều là `DATE` ở cả schema PostgreSQL và MySQL.
- Xóa helper không được dùng, helper trả nguyên input, phép ép kiểu duration không cần thiết, method cập nhật ảnh không có caller và DTO media không còn caller. Giữ `getAllMovie` vì test tích hợp vẫn gọi; method này chuyển sang dùng lại truy vấn danh sách chung.

## Xác minh

`mvn -q -o -Dtest=MovieServiceTest,MovieSearchTest,MovieControllerCharacterizationTest test` bằng Maven/Java 25 trong Docker: 7 test đạt, 0 lỗi.

Chưa chạy benchmark hoặc `EXPLAIN ANALYZE` trên dữ liệu thực, nên chưa kết luận về mức giảm độ trễ. Repo đang có đợt di chuyển thư mục chưa commit; không tạo branch/commit để tránh đưa thay đổi ngoài phạm vi vào Git.

## Rà soát contract URL ảnh

- Database lưu đường dẫn tương đối của ảnh tải lên. Backend chuyển thành đường dẫn public ở tầng service khi dựng DTO; đây là chuẩn hóa API, không phải tối ưu truy vấn hay tốc độ tải ảnh.
- `StaticResourceConfig` phục vụ file theo `app.upload.dir` và `app.upload.public-prefix`. Đã bỏ `MvcConfig` cũ vì đăng ký chồng `/media/**` nhưng hardcode thư mục `uploads`.
- Một số màn hình frontend còn tự nối `NEXT_PUBLIC_IMAGE_URL` vào `posterUrl`; nếu backend trả URL tuyệt đối từ CDN, phép nối này tạo URL sai. Cần thống nhất frontend dùng hàm resolve URL một lần. Phần đó thuộc phạm vi frontend và chưa được sửa ở đây.

### Hiện trạng trước khi đồng bộ frontend

| Nguồn / màn hình | Dạng URL hiện tại | Kết quả |
|---|---|---|
| Movie API qua `MovieService` | `/media/...` hoặc URL CDN đầy đủ | Catalog dùng `ResilientImage` và trang chi tiết dùng `resolveMediaUrl`, xử lý được cả hai dạng. |
| Admin movie table và trang sửa movie | Tự nối `NEXT_PUBLIC_IMAGE_URL` với URL từ Movie API | Với `/media/...` chạy được khi cấu hình base đúng; với URL CDN sẽ tạo URL sai. |
| Booking/invoice repository | Lấy trực tiếp `movie.poster_url` từ DB | Thường là `movie/posters/...`, khác contract của Movie API. Admin ticket tự thêm `/media/`, chỉ phù hợp đường dẫn tương đối. |
| Seat map | `ShowtimeService` tự thêm `/media/` | `BookingSidebar` nối image base và hoạt động với ảnh local; URL CDN sẽ bị biến thành `/media/https://...`. |
| Ticket history/detail | Có hai bản `buildPosterSrc` riêng, logic gần như trùng nhau | Có thể thay bằng helper `resolveMediaUrl` hiện có sau khi xác nhận contract API. |

### Hoàn tất đồng bộ URL ảnh

- Backend dùng `PublicMediaUrl` tại tầng service để trả `/<public-prefix>/...` cho ảnh local và giữ nguyên URL CDN `http(s)`. Áp dụng cho Movie, Booking, Invoice, Seat Map và các DTO Showtime/Scheduler mang ảnh phim. DB vẫn lưu đường dẫn gốc.
- Frontend đã chuyển admin movie table, trang sửa movie, admin ticket, booking sidebar và ticket history/detail sang `resolveMediaUrl` hiện có. Đã bỏ biến `urlPoster` không dùng ở payment result.
- Kiểm tra: 15 test Java liên quan đạt; `tsc --noEmit --incremental false` đạt; ESLint các file frontend sửa có 0 lỗi, còn 6 warning không thuộc xử lý URL.

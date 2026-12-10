# Nhập dữ liệu phim vào PostgreSQL Docker

Ngày thực hiện: 2026-12-06.

## Nguồn và đích

- Nguồn: PostgreSQL trên máy host, database `cinezo` ở `localhost:5432` theo cấu hình backend local.
- Đích: service `postgres` trong `cinezo-cinema-platform-devops/compose.yaml`, database `cinezo` trong volume `postgres_data`.
- Hai bên có cùng danh sách bảng, cùng Flyway V1 và V2, và cùng định nghĩa cột bảng `movie`.
- Trước khi nhập: nguồn có 39 phim và 39 poster tương ứng; đích có 0 phim và 0 poster. Các bảng nội dung `banner`, `post` ở nguồn cũng rỗng.

## Thực hiện

Xuất riêng dữ liệu bảng `movie` dưới dạng PostgreSQL custom archive. Khôi phục vào bảng `movie` của Docker bằng một transaction sau khi kiểm tra bảng đích còn rỗng. Archive gồm dữ liệu bảng và giá trị sequence `movie_id_seq`. Sao chép thư mục `uploads/movie/posters` vào volume `/application/uploads` của backend container. Không nhập bảng người dùng, role hoặc refresh token.

## Kiểm chứng

- PostgreSQL Docker: 39 phim, ID từ 1 đến 39; sequence ở 39.
- Volume uploads: 39 poster.
- `GET http://localhost:18080/api/public/movies`: HTTP 200, `meta.total=39` (trang đầu có 15 phim).
- `GET /media/movie/posters/...`: HTTP 200 cho ảnh JPEG và WebP đã kiểm tra.
- Trạng thái phim: 25 `NOW_SHOWING`, 14 `COMING_SOON`.

Nhập lại cùng archive khi bảng `movie` không rỗng sẽ gây trùng khóa chính; quy trình này chỉ dành cho database Docker mới và không phải cơ chế đồng bộ dữ liệu định kỳ.

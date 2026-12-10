# Movie Crawler v2 — Beta / Moveek → PostgreSQL + backend uploads

Mục tiêu: bổ sung dữ liệu phim cho website đặt vé. Không cào lịch chiếu, người dùng, ghế, bình luận. Không tự tạo schema hoặc sửa/xóa phim hiện có. Chỉ dùng nội dung và hình ảnh có quyền sử dụng. Kiểm tra điều khoản nguồn; tôn trọng robots.txt, không vượt HTTP 403/429, không theo redirect. Parser dựa trên HTML/JSON-LD và có thể cần cập nhật nếu website thay đổi.

## Ubuntu

```bash
sudo apt install python3 python3-venv python3-pip
python3 -m venv .venv
source .venv/bin/activate
python3 -m pip install -r requirements.txt
cp .env.example .env
cp mapping.example.json mapping.json
```

Sửa `.env`: `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSWORD`, `PGSSLMODE`. Không chia sẻ file chứa mật khẩu. `APP_UPLOAD_DIR` **phải là đường dẫn tuyệt đối đến thư mục app.upload.dir thực tế của backend**, tồn tại và có quyền ghi. Không đoán theo thư mục hiện tại của crawler. Ví dụ:

```dotenv
APP_UPLOAD_DIR=/home/user/project/backend/uploads
PGHOST=localhost
PGPORT=5432
PGDATABASE=cinema
PGUSER=movie_importer
PGPASSWORD=your_password
```

Nếu chạy dev và cấu hình hiệu lực là `target/dev-uploads`, dùng `/home/user/project/backend/target/dev-uploads`. Nếu Docker, dùng thư mục host tương ứng với volume mount của backend. Nếu DB ở container, kết nối qua cổng được publish hoặc mạng container phù hợp. Tài khoản DB nên chỉ có quyền SELECT/INSERT bảng movie và quyền dùng sequence tương ứng; LOCK TABLE có thể cần quyền phù hợp tùy cấu hình. Không chạy bằng superuser nếu không cần.

## 1. Crawl metadata (chưa tải ảnh, chưa ghi DB)

```bash
python3 crawl_movies.py --source all --limit 20
# hoặc --source beta / --source moveek
```

Kết quả `output/movies.json` chứa URL nguồn poster/banner và metadata camelCase. Nếu không có kết quả hợp lệ, file cũ không bị ghi đè. Không sử dụng ID hash của crawler làm ID DB.

## 2. Kiểm tra schema và chỉnh mapping

```bash
python3 import_movies.py --inspect
```

`mapping.example.json` là **mẫu**, không phải DDL đã được xác minh. Chỉ `movie.poster_url` / `movie.banner_url` và quy ước đường dẫn được xác nhận từ mô tả của dự án. Kiểm tra tên schema/table, tên cột, kiểu dữ liệu, default, ENUM, cột NOT NULL, FK với DDL thực tế. Trong `mapping.json`:

- Đổi `columns` tương ứng với tên cột thật; bỏ các trường không tồn tại hoặc không cần import. `title`, `posterUrl`, `releaseDate`, `status` là các khóa mapping bắt buộc; `releaseDate` phải là DATE. Cột ảnh phải là `poster_url`/`banner_url`.
- Sửa `status_values` và `age_rating_values` theo enum/check constraint thật. Không tự đổi nghiệp vụ.
- `constants` chỉ thêm giá trị nghiệp vụ được xác nhận (ví dụ FK hợp lệ nếu cần); không tạo ID giả. Bản này không tự xử lý bảng liên kết thể loại/diễn viên, array, JSONB hoặc custom composite types. Nếu dùng quan hệ, cần adapter riêng hoặc import qua API sau khi sửa SQL backtick của backend.
- `id`, `created_at`, `updated_at` phải dùng cơ chế sinh/default DB đã có nếu bắt buộc. Nếu chúng chỉ được sinh bởi Java service và không có default, script sẽ dừng khi thấy cột bắt buộc chưa mapping.

## 3. Preview (mặc định không ghi DB, không tải ảnh)

```bash
python3 import_movies.py
```

Kiểm tra cột, kiểu cơ bản, enum PostgreSQL, độ dài, NOT NULL và trùng tên + ngày khởi chiếu. Thiếu title, poster hoặc releaseDate thì bỏ qua với lỗi; không bịa giá trị. Preview không kiểm chứng toàn bộ CHECK/FK/trigger hoặc khả năng tải ảnh; xem output và sửa trước khi apply.

## 4. Ghi thật

Sau khi backup DB và thư mục media, thử trên môi trường dev. Kiểm tra quyền sử dụng ảnh. Sửa `confirmed` thành `true` trong mapping.json rồi chạy:

```bash
python3 import_movies.py --apply
```

Mỗi phim được kiểm tra trùng, tải poster/banner từ host đã được cho phép (`MOVIE_IMAGE_HOSTS` trong .env), kiểm tra MIME + định dạng thực + kích thước, lưu file gốc dạng UUID. Chỉ hỗ trợ JPEG/JPG, PNG, WebP. Banner chỉ lấy khi xác định được từ nguồn; nếu không có thì null hoặc default nếu DB có. Poster lỗi thì không insert. Có thể cần duyệt CDN nguồn mới và thêm chính xác hostname vào allowlist; không tự bỏ qua chính sách nguồn.

Transaction theo từng phim, khóa bảng ngắn trong lúc kiểm tra trùng và INSERT, không UPDATE/DELETE. Cột ID để DB sinh. Nếu insert lỗi, transaction rollback; các ảnh có khả năng mồ côi được log để rà soát thủ công, không xóa tự động vì chưa chắc DB đã commit khi mất kết nối. Có thể có một số phim đã insert thành công trước khi phim khác lỗi. Kiểm tra báo cáo `inserted/skipped/valid/failed`; lỗi trả exit code khác 0. Chỉ dùng với JSON tin cậy do crawler sinh, không dùng làm dịch vụ nhận URL tùy ý.

## 5. Contract ảnh

```
<APP_UPLOAD_DIR>/movie/posters/<uuid>.jpg
<APP_UPLOAD_DIR>/movie/banners/<uuid>.webp
```

DB lưu `movie/posters/<uuid>.jpg` hoặc `movie/banners/<uuid>.webp`, không có `/media/`, không có hostname. API hiện tại thêm `/media/`; frontend ghép `NEXT_PUBLIC_IMAGE_URL=http://localhost:8080`. Thử mở URL thực từ backend. Không nhầm thư mục `output/` của crawler với thư mục media. Khi chuyển máy, backup và restore cả DB + thư mục upload. Dữ liệu phim nhập trực tiếp SQL bỏ qua MovieService nên cần xác nhận các invariant nghiệp vụ, cache, audit, FK và lỗi SQL backtick trong backend trước khi dùng production; crawler không sửa repository Java.

## Tests

```bash
python3 -m unittest discover -s tests -v
```

Unit test dùng HTML/ảnh giả lập, không yêu cầu DB. Live website/DB/backend chưa được xác nhận trong môi trường đóng gói.

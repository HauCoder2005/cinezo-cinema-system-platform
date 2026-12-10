# Đồng bộ tiện ích ảnh và rà soát query Movies

**Agent:** Codex · **Vai trò:** Senior Backend Engineer · **Ngày:** 2026-12-08 · **Nhánh:** `main` · **Trạng thái:** `READY_FOR_REVIEW`

## 1. Phạm vi và nguồn chứng cứ

Kiểm tra `FileUltility`, các caller xóa ảnh banner/bài viết, `MovieRepository`, `MovieService`, API phim, migration PostgreSQL V1 và test hiện có. `BUSINESS_ANALYSIS.md`/`IMPLEMENTATION.md` không có trong workspace. Git vẫn có đợt chuyển cây lớn chưa commit trên `main`, nên không tạo nhánh hoặc commit lẫn thay đổi khác.

## 2. Tiện ích ảnh

### AS-IS

`uploadFileImage` trả `prefix/tên-file`, trong khi `deleteFile` nhận tên file thuần; từng caller phải tự cắt prefix. `getBase64EncodedImage` không có caller nhưng đọc toàn bộ file vào RAM và trả chuỗi rỗng khi lỗi. `deleteFile` cũng luôn trả chuỗi rỗng dù xóa thành công hay thất bại. Các contract này khiến caller dễ truyền nhầm đường dẫn và không biết kết quả xóa.

### TO-BE

- Giữ `uploadFileImage(file, folder, prefix)`; đầu ra vẫn là `prefix/tên-file`, không thay đổi chuỗi lưu trong database.
- `deleteFile(folder, prefix, storedPath)` kiểm tra chính prefix và tên file, trả `boolean` cho biết đã xóa được hay không. Banner và Marketing truyền nguyên đường dẫn đã lưu, không tự cắt chuỗi.
- Bỏ hàm Base64 không sử dụng. Từ chối folder/prefix rỗng hoặc sai dạng. Upload tiếp tục ném lỗi khi thất bại; xóa là thao tác dọn dẹp có thể thất bại và trả `false` để không che lỗi nghiệp vụ gốc.

Các thay đổi nằm ở `FileUltility.java`, `HomeAdminController.java`, `MarketingService.java` và `FileUltilityTest.java`.

## 3. Query Movies

### Quan sát

Runtime local hiện là PostgreSQL với 39 phim; migration V1 chưa có index riêng cho bảng `movie`. `EXPLAIN (ANALYZE, BUFFERS)` cho truy vấn danh sách không từ khóa cho thấy seq scan 39 hàng, 12 shared buffer hits, khoảng **0,407 ms** database execution. Truy vấn lọc `NOW_SHOWING` sau thay đổi có seq scan 39 hàng, 12 shared buffer hits, khoảng **0,066 ms**. Đây là hai câu SQL/shape khác nhau và dữ liệu quá nhỏ, **không phải benchmark trước/sau**; không có cơ sở khẳng định query là nguồn gây chậm ứng dụng hoặc tuyên bố phần trăm cải thiện.

### Thay đổi

- Khi lọc một trạng thái public, `MovieRepository` dùng một điều kiện `effectiveStatus = ?` thay cho `IN (?, ?)` cộng thêm điều kiện `= ?` lặp lại.
- Khi chỉ một trạng thái được chọn, bỏ `CASE` sắp xếp trạng thái vì mọi hàng có cùng trạng thái. Khi không lọc, vẫn ưu tiên `NOW_SHOWING` trước `COMING_SOON`.
- `ENDED` trên API public trả danh sách rỗng và count 0 như trước, không gửi query không thể có kết quả.
- Không thêm index theo suy đoán: tìm tên phim dùng `%keyword%` và `translate(lower(title))`; B-tree thông thường không giải quyết mẫu này. Cần workload và dữ liệu đại diện trước khi cân nhắc trigram/expression index hoặc đổi cách tìm kiếm.

### Kiểm chứng

`JAVA_HOME=/opt/intellij/jbr PATH=/opt/intellij/jbr/bin:$PATH ./mvnw -o -Dtest=FileUltilityTest,MovieSearchTest,MovieServiceTest test`: **10 test PASS**, 0 failure/error. `MovieSearchTest` kiểm tra tham số query, filter `ENDED`, thứ tự trạng thái khi không lọc. SQL lọc trạng thái cũng được chạy `EXPLAIN` read-only trên PostgreSQL local. Bốn file báo cáo Surefire cũ do `nobody` sở hữu đã được chuyển sang `/tmp` để test thực sự chạy và tạo báo cáo mới; lần Maven trước đó báo `BUILD SUCCESS` nhưng 0 test vì không ghi được báo cáo.

## 4. Giới hạn

- Chưa đo độ trễ từ ứng dụng đến database, tải đồng thời, hoặc query tìm kiếm trên tập dữ liệu lớn. Báo cáo frontend trước đó đo API phim local khoảng 12–17 ms; chưa chứng minh truy vấn PostgreSQL là điểm nghẽn.
- `/movies/status` vẫn trả toàn bộ phim đang/chuẩn bị chiếu theo contract hiện có. Nếu dữ liệu tăng mạnh, cần chốt yêu cầu phân trang/cache với frontend trước khi đổi response.
- `FileUltility` vẫn dùng working directory trong khi profile dev có `app.upload.dir` khác; cần chuẩn hóa storage và URL trong feature riêng, kèm kiểm tra dữ liệu ảnh cũ.

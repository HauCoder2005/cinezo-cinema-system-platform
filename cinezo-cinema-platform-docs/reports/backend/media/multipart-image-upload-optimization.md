# Tối ưu upload ảnh multipart dùng chung

**Agent:** Codex · **Vai trò:** Senior Backend Engineer · **Ngày:** 2026-12-08 · **Nhánh:** `main` · **Trạng thái:** `READY_FOR_REVIEW` cho phần `FileUltility`

## Phạm vi và hiện trạng

`FileUltility` được banner, bài viết marketing, combo và sản phẩm dùng chung. Trước thay đổi, tiện ích đọc `MultipartFile.getBytes()` vào RAM, ghép tên gốc của client vào đường dẫn, dùng timestamp dễ trùng và trả chuỗi rỗng khi ghi lỗi. `HomeAdminController` truyền cả `banner/<tên file>` vào hàm xóa vốn cần tên file thuần.

Giới hạn multipart trong `application.yml`: 6 MB mỗi file, 12 MB mỗi request. Sơ đồ kiến trúc trang Backend Architecture mô tả Controller → Service → Data Access, không quy định riêng công nghệ lưu ảnh. `BUSINESS_ANALYSIS.md` và `IMPLEMENTATION.md` chưa tồn tại trong workspace. Git đang có đợt chuyển toàn bộ cây thư mục chưa commit trên `main`; không tạo nhánh, commit hoặc đưa thay đổi ngoài phạm vi vào staging.

## Thay đổi

| File | Nội dung |
|---|---|
| `cinezo-cinema-platform-backend/src/main/java/com/cinezo/ultis/FileUltility.java` | Ghi stream trực tiếp; nhận dạng JPEG, PNG, WebP bằng header; tạo tên UUID và phần mở rộng từ nội dung; xóa file dở khi lỗi; chặn tên file/đường dẫn xóa vượt thư mục. Lỗi upload được ném ra thay vì trả chuỗi rỗng. |
| `cinezo-cinema-platform-backend/src/main/java/com/cinezo/controllers/admin/HomeAdminController.java` | Chỉ xóa ảnh nội bộ mang tiền tố `banner/`, truyền tên file thuần cho tiện ích. |
| `cinezo-cinema-platform-backend/src/test/java/com/cinezo/ultis/FileUltilityTest.java` | Kiểm tra ghi stream không gọi `getBytes()`, tên client không lọt vào tên file, từ chối nội dung không phải ảnh, dọn file dở và chặn path traversal khi xóa. |

```mermaid
flowchart LR
    A[Multipart request] --> B[Đọc tối đa 12 byte header]
    B --> C{JPEG, PNG, WebP?}
    C -->|Không| D[Trả lỗi]
    C -->|Có| E[Tạo tên UUID]
    E --> F[Copy stream vào thư mục upload]
    F -->|Lỗi| G[Xóa file dở và trả lỗi]
    F -->|Thành công| H[Lưu đường dẫn ảnh]
```

## Kiểm chứng

`JAVA_HOME=/opt/intellij/jbr PATH=/opt/intellij/jbr/bin:$PATH ./mvnw -o -q -Dtest=FileUltilityTest test`: **PASS**, 4 test, 0 failure, 0 error. Maven biên dịch lại source/test trong lệnh này. Chưa đo throughput hoặc RAM runtime nên không đưa ra tỷ lệ cải thiện hiệu năng.

## Giới hạn và bước tiếp theo

- Thay đổi này chỉ áp dụng cho các caller của `FileUltility`; `MovieService`, `CinemaService`, `UserService` vẫn có mã lưu file riêng. Cần một feature riêng để hợp nhất policy và kiểm tra tương thích URL dữ liệu cũ.
- `FileUltility` hiện dùng thư mục `uploads/...` theo working directory, trong khi profile dev cấu hình `app.upload.dir=target/dev-uploads` và static handler phục vụ `/media/**`. Luồng URL của banner/marketing cần được kiểm tra và chuẩn hóa cùng dữ liệu cũ trước khi đổi contract hoặc chuyển file. Chưa xác minh ảnh upload mới truy cập được qua HTTP trong profile dev.
- Kiểm tra header nhận dạng định dạng, chưa giải mã toàn bộ ảnh hoặc loại bỏ metadata. Không xem đây là xác thực nội dung ảnh hoàn chỉnh.
- File system và database chưa có transaction chung; một số luồng có thể để lại ảnh rác nếu thao tác DB thất bại. Cần kiểm tra và xử lý theo từng feature gọi upload.

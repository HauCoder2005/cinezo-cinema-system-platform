# Đối chiếu và dọn DTO không sử dụng

**Cập nhật:** 2026-12-05 · **Agent:** Codex · **Nhánh:** `main` · **Trạng thái:** `READY_FOR_REVIEW`

## Phạm vi và cách đối chiếu

Cây `com.cinezo.dtos` có 121 file Java trước khi dọn. Kiểm tra từng tên class tại nơi khai báo và mọi file Java trong `src/main` và `src/test`; kiểm tra thêm mã frontend, cấu hình và tài liệu hiện có để tránh xóa contract đang được tham chiếu. Đọc controller, service và DTO liên quan để phân biệt API hiện hành với class chỉ còn ở source. Các tên còn xuất hiện trong `.idea/workspace.xml` là metadata của IDE, không phải dependency chạy ứng dụng. Đối chiếu kiến trúc PDF/Draw.io: REST layer dùng DTO và validation, nhưng sơ đồ không yêu cầu giữ class cụ thể nào.

Working tree đã có đợt di chuyển repository lớn chưa commit: đường dẫn backend cũ hiện báo deleted, cây `cinezo-cinema-platform-backend` mới còn untracked. Không sửa các đường dẫn cũ, Git state hay file ngoài backend và báo cáo này.

## Kết quả

| Nhóm | DTO đã xóa | Bằng chứng |
|---|---|---|
| Auth | `AuthResponseDTO`, `OtpVerifyRequestDTO` | Không có caller trong source/test; `AuthController` dùng `ApiResponse` cho login/refresh và request khác cho OTP. |
| Movies | `MovieFilterDtos` | Không có caller; luồng tìm phim dùng tham số controller/repository hiện hành. |
| Reporting | `AuditLogListResponseDTO`, `paymentResponseDTO` | Không được controller, service, mapper hay test tham chiếu. |
| Showtime | `CinemaOptionsDtos`, `ShowtimeFilterDtos` | Không có caller; endpoint hiện hành dùng DTO và tham số khác. |
| Staff | `AWeekOfScheduleResponseDTO`, `MyWorkShiftResponseDTO`, `staffScheduleResponseDTO` | Không có caller ngoài nơi khai báo. |
| Staff phụ thuộc | `ShiftResponseDTO` | Chỉ được `AWeekOfScheduleResponseDTO` và `MyWorkShiftResponseDTO` tham chiếu; sau khi hai class đó bị xóa thì không còn consumer. Phân biệt với `workShiftResponseDTO` vẫn được `WorkShiftMapper` dùng. |

Đã xóa 11 file Java và các thư mục rỗng còn lại từ đợt gom package. Cây DTO còn 110 file Java; không đổi class đang được dùng, JSON contract, route hay business logic.

## Kiểm chứng

- Trước khi xóa: Maven `-DskipTests test-compile` **PASS**.
- Sau khi xóa: Maven `clean test-compile` **PASS** bằng JBR 25. Lần chạy trong sandbox ban đầu bị chặn khi Maven cần ghi `.lastUpdated` vào `~/.m2`; chạy lại với quyền ghi cache đã thành công.
- Kiểm tra tĩnh sau xóa: không còn tham chiếu Java tới 11 tên đã xóa; `workShiftResponseDTO` vẫn tồn tại và còn được mapper dùng.
- Không chạy test runtime hoặc integration vì thay đổi chỉ xóa class không có consumer; compile sạch đã xác nhận source và test không phụ thuộc các class đó.

## Giới hạn và checkpoint

Kiểm tra tĩnh không chứng minh được một hệ thống ngoài repository có dùng class Java qua reflection, dù không tìm thấy cấu hình reflection hay API endpoint liên quan trong source hiện tại. Không xóa thêm DTO chỉ vì ít caller: một DTO dùng tại một endpoint hoặc mapper vẫn là contract hợp lệ.

## Bổ sung: tên DTO và trường dữ liệu concessions

**Cập nhật tiếp:** 2026-12-05 · **Trạng thái:** `READY_FOR_REVIEW`

Theo ảnh và yêu cầu tiếp theo, đã rút gọn ba package lặp nghĩa: `dtos.concessions.concession` → `dtos.concessions`, `dtos.notification.notification` → `dtos.notification`, `dtos.staff.staff` → `dtos.staff`. Đổi tên `CnPResponseDTO` → `ConcessionItemResponseDTO`, `auditLogResponseDTO` → `AuditLogResponseDTO`, `workShiftResponseDTO` → `WorkShiftResponseDTO`. `ComboCRUDResponseDTO` chỉ là kết quả nội bộ của service, nên chuyển thành `service.concessions.ComboSaveResult`; sửa accessor `isStatus()` thành `getStatus()`. Các import source/test được cập nhật; không đổi endpoint hay tên trường JSON hiện có.

Đối chiếu `ComboItemResponseDTO` với `ComboService`, model `Product` và frontend `IComboItem`: response item còn thiếu `description`, `stock`, `is_active`; frontend trước đó phải suy ra bằng danh sách sản phẩm. Đã bổ sung ba trường từ `Product` khi dựng item. Giữ nguyên các tên JSON đang dùng như `productName`, `image_url`, `is_active`. Rà soát getter của các DTO còn lại cho thấy các tên boolean có tiền tố `is` và `ComboItemResponseDTO.name` được expose qua tên JSON khác có chủ đích; không đổi toàn bộ contract chỉ vì quy ước tên Java.

**Kiểm chứng:** Maven `clean test-compile` PASS; `ConcessionResponseContractTest` PASS, xác nhận các tên JSON cũ và ba trường mới. Chưa chạy full suite hoặc tích hợp frontend. Các tên `*Dtos`, `*DTO`/`*Dto` khác còn thiếu thống nhất nhưng có caller và contract riêng; cần đổi theo từng feature để tránh một đợt rename rộng ngoài phạm vi chỉnh nhẹ này.

**Tiếp theo:** review và tích hợp cùng đợt di chuyển repository khi Git state được xử lý. Không stage hoặc commit riêng trong working tree hiện tại.

## Bổ sung: làm phẳng package DTO hiển thị dấu chấm trong IDE

**Cập nhật tiếp:** 2026-12-05 · **Trạng thái:** `READY_FOR_REVIEW`

IDE gộp các chuỗi package chỉ có một thư mục con thành `auth.auth`, `pricing.price_adjustment.admin`, `ticket.ticket`. Đã chuyển các DTO tương ứng về `dtos.auth`, `dtos.pricing`, `dtos.ticket`. Cùng quy tắc, loại bỏ nhánh lặp `booking.booking`, `cinema.cinema`, `movies.movie`, `showtime.showtime`; giữ các nhánh có hai vai trò khác nhau như `booking.seat`, `cinema.room`, `movies.movie_review`, `showtime.scheduler`. Tất cả package declaration và import Java/test đã cập nhật. Không đổi tên class, trường JSON hay route trong bước này.

Kiểm tra cây DTO sau khi chuyển: 109 file Java; không còn chuỗi package chỉ có một thư mục con để IDE gộp bằng dấu chấm. Package declaration khớp đường dẫn vật lý 109/109. Sau lần sửa import cuối cùng, Maven `clean test-compile` PASS; `ConcessionResponseContractTest`, `MovieReviewClientControllerCharacterizationTest` và `MovieReviewAdminControllerCharacterizationTest` PASS.

# Rà soát thông báo hiển thị cho người dùng

Ngày: 2026-12-10 · Agent: Codex · Nhánh: `fix/backend/booking-principal-ownership`

## Phạm vi và hiện trạng

- Backend có hai dạng lỗi: `common.dtos.ErrorResponse` (`message`, `code`, `statusCode`, `error`) và một lớp lỗi riêng trong `BookingController` (`error` dạng chuỗi, `timestamp`). Trước khi sửa, luồng booking trả một số thông báo tiếng Anh và có thể ghép nguyên văn exception nội bộ vào phản hồi.
- `HomeController`, `ShowtimeSeatMapController`, `MovieReviewClientController`, `RoomController` và một số endpoint khác vẫn dùng các chuỗi như `Success`, `SERVER ERROR.`, `showtimeId invalid.`. Đây là những điểm cần xử lý theo từng feature, giữ nguyên mã HTTP và dữ liệu nghiệp vụ.
- Frontend đã có `sonner` trong `package.json`, wrapper `src/lib/notifications.ts` và một `<SonnerToaster richColors closeButton position="top-right" />` trong `src/app/layout.tsx`. Không cần thêm thư viện toast mới.
- `src/lib/api-client.ts` ưu tiên `data.message`, rồi `data.error`, rồi `err.message`. Nhánh cuối có thể hiện thông báo kỹ thuật của Axios bằng tiếng Anh. Nhiều feature cũng gọi `notify.error(error.message)` trực tiếp.
- `src/hooks/useNotification.ts` tạo hộp xác nhận bằng MUI riêng; cần thống nhất với `AppConfirmDialog` và design tokens khi Antigravity xử lý giao diện.

## Thay đổi backend trong đợt này

`BookingController` dùng chung `ErrorResponse`, trả thông điệp tiếng Việt theo ngữ cảnh, che chi tiết exception và giữ mã `401/404/409` cho các lỗi xác thực, không tìm thấy và tranh chấp ghế. Hai phản hồi thành công lấy chi tiết vé và thời gian giữ ghế cũng đổi sang tiếng Việt. Không thay đổi dữ liệu booking hay đường dẫn API.

Sau phản hồi của người dùng, đã kiểm tra ảnh toast “All seats held successfully” và truy tới `SeatHoldService`. Các thông điệp giữ/nhả ghế trong service, facade và controller đã đổi sang tiếng Việt; lỗi bất ngờ không còn ghép `exception.getMessage()` vào phản hồi. `BookingService` cũng đổi thông báo tạo đơn PENDING sang câu hướng dẫn thanh toán.

Frontend: `SeatSelection` dùng thông báo giữ ghế có chủ đích, không chuyển sang bước tiếp khi chỉ giữ được một phần ghế. `src/lib/user-messages.ts` xử lý các thông báo tiếng Anh đã biết và lỗi HTTP/mạng; wrapper Sonner gọi hàm này trước khi hiển thị. `src/app/layout.tsx` và `globals.css` dùng Sonner có sẵn với mẫu toast theo token sáng/tối, viền trạng thái, giới hạn chiều rộng, chữ dễ đọc và nút đóng có nhãn. Đã sửa các toast tiếng Anh trực tiếp tại màn hình phòng chiếu và mã giảm giá, cùng vài thuật ngữ ở đặt vé và quản trị giá.

## Quy tắc nội dung đề xuất

1. Ngôn ngữ hiển thị mặc định: tiếng Việt phổ thông, câu ngắn, nêu sự việc và hành động tiếp theo. Ví dụ: “Ghế bạn chọn không còn khả dụng. Vui lòng chọn ghế khác.”
2. `code` là mã máy đọc; chỉ `message` được hiển thị. Không đưa tên class, SQL, HTTP, JWT, JSON, stack trace, tên provider hoặc nội dung exception chưa kiểm soát vào toast.
3. Lỗi mạng, timeout, 5xx dùng câu an toàn theo ngữ cảnh; lỗi validation gắn cạnh trường tương ứng. Không hiển thị đồng thời toast và lỗi dưới form cho cùng một sự việc.
4. Những thông báo thành công chỉ hiện khi người dùng vừa thực hiện hành động. Không phát toast cho mọi GET tự động, polling hoặc refresh.
5. Việc dịch thông báo backend cần làm ở nơi tạo lỗi nghiệp vụ, theo từng feature. Không thay mọi `ApiResponse.message` bằng một interceptor toàn cục vì các chuỗi hiện tại có thể được client dùng làm tín hiệu điều khiển.

## Mẫu giao diện cho Antigravity

Tiếp tục dùng **Sonner**. Tạo một lớp hiển thị duy nhất quanh `notify` với cấu trúc: biểu tượng theo loại, tiêu đề ngắn, mô tả một đến hai dòng, nút hành động khi lỗi có thể phục hồi, nút đóng. Dùng token màu/chữ/khoảng cách của Cinezo hiện có, không dùng màu hard-code. Bố cục nền đặc, bo góc vừa phải, viền và bóng nhẹ; nội dung dài tự xuống dòng; kích thước phù hợp màn hình nhỏ; hỗ trợ bàn phím và `aria-live` phù hợp.

| Loại | Tiêu đề mẫu | Hành động |
|---|---|---|
| Thành công | Đặt vé thành công | Xem vé |
| Lỗi có thể sửa | Ghế không còn trống | Chọn ghế khác |
| Lỗi kết nối | Chưa thể kết nối | Thử lại |
| Thông tin | Sắp hết thời gian giữ ghế | Quay lại thanh toán |

Các việc frontend cụ thể: (1) đổi `normalizeHttpError` sang câu tiếng Việt cho mạng/timeout/5xx; (2) chỉ hiển thị `message` đáng tin từ backend, ưu tiên bản đồ theo `code` cho lỗi phổ biến; (3) thiết kế toast qua Sonner `toast.custom` hoặc `classNames`, kiểm tra light/dark và mobile; (4) rà các điểm dùng `notify` để bỏ thuật ngữ kỹ thuật, toast trùng và thông báo GET tự động; (5) thống nhất hộp xác nhận.

## Kiểm chứng và giới hạn

- Chạy `JAVA_HOME=/opt/intellij/jbr PATH=/opt/intellij/jbr/bin:$PATH ./mvnw -q -Dtest=BookingControllerOwnershipTest,SeatHoldServiceMessageTest test`: exit 0.
- Chạy `npm exec tsc -- --noEmit`: exit 0. Kiểm tra 5 trường hợp của `userFacingMessage`/`httpErrorMessage`: đạt.
- ESLint các file chung `user-messages.ts`, `notifications.ts`, `api-client.ts`, `layout.tsx`: exit 0. ESLint khi gồm `SeatSelection.tsx` báo `react-hooks/set-state-in-effect` tại dòng 88, đoạn có trước thay đổi này.
- Các endpoint backend ngoài booking/giữ ghế vẫn có phản hồi tiếng Anh. Lớp toast frontend dùng bản dịch cho câu đã biết và câu tiếng Việt chung cho chuỗi chỉ có ký tự Latin; cách này tránh hiện tiếng Anh nhưng có thể mất chi tiết lỗi nghiệp vụ cho tới khi từng endpoint được viết lại tại nguồn. Những nơi hiển thị `message` ngoài toast cần rà tiếp theo feature.

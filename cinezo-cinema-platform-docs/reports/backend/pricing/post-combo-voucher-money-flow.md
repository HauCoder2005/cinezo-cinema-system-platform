# Rà soát bài đăng, combo và tiền voucher

**Agent:** Codex · **Vai trò:** Senior Backend Engineer · **Ngày:** 2026-12-08 · **Nhánh:** `main` · **Trạng thái:** `IN_PROGRESS` — còn quyết định chính sách lượt voucher.

## Luồng tiền đã xác minh

`BookingService.calculateBooking` lấy giá ghế, combo và sản phẩm từ database, cộng thành `subtotal`, sau đó trừ `discountAmount`. Thanh toán MoMo/VNPay so sánh số tiền provider báo với `booking.total_price`. Ví dụ 1 ghế 100.000đ + combo 50.000đ, voucher 10%: `subtotal=150.000`, `discount=15.000`, `booking.total_price=135.000` VND. Đây là chính sách **giảm trên toàn đơn** đang có trong code; cần xác nhận nếu chỉ được giảm tiền vé. Endpoint xem trước nhận `price` từ client nên chỉ phục vụ hiển thị; bước tạo booking tính lại từ dữ liệu backend.

```mermaid
flowchart LR
    Seats[Giá ghế từ DB] --> Subtotal
    Combo[Giá combo từ DB] --> Subtotal
    Product[Giá sản phẩm từ DB] --> Subtotal
    Subtotal --> Discount[VoucherPricing]
    Discount --> Booking[booking.total_price]
    Booking --> Provider[MoMo hoặc VNPay]
```

## Lỗi xác nhận và thay đổi

| Mức | Bằng chứng | Thay đổi |
|---|---|---|
| P0 | Frontend gọi `GET /api/vouchers/check` nhưng backend không có controller; `VoucherRepository.checkDiscount` không có caller, lại trả **giá còn lại** dù tên hàm gợi ý tiền giảm. | Thêm `VoucherController` trả `discountAmount` và `finalPrice`; `VoucherPricing` dùng chung phép tính với booking; bỏ hàm sai không sử dụng. |
| P0 | `BookingService.calculateComboPrices` không chặn quantity âm/0; bước lưu combo đọc lại giá từ repository sau khi đã tính tổng. | Chặn id/quantity không hợp lệ; lưu `booking_concession.price` từ breakdown đã tính, cả online và walk-in; sản phẩm walk-in cũng dùng cùng snapshot. |
| P1 | `MarketingService.updatePost/deletePost` xóa ảnh cũ trước commit database. Commit thất bại có thể để bài viết trỏ vào file đã mất. | Xóa ảnh cũ sau commit; ảnh mới được dọn nếu transaction rollback. |
| P1 | `VoucherRepository.findByCode` nuốt mọi lỗi truy vấn và trả `null`, khiến lỗi database bị báo như voucher không tồn tại. | Chỉ trả `null` khi không có hàng; lỗi database được truyền lên. |

Các file nguồn thay đổi: `service/pricing/VoucherPricing.java`, `controllers/client/VoucherController.java`, `service/booking/BookingService.java`, `repositories/pricing/VoucherRepository.java`, `service/content/MarketingService.java`. Test mới: `VoucherPricingTest`, `VoucherControllerTest`, `BookingVoucherComboTest`, `MarketingImageTransactionTest`.

## Kiểm thử

- `VoucherPricingTest`: voucher phần trăm, giảm cố định không âm, phần trăm >100 và hết lượt.
- `VoucherControllerTest`: JSON xem trước có `discountAmount=15.000`, `finalPrice=135.000` cho subtotal 150.000đ.
- `BookingVoucherComboTest`: ghế 100.000đ + combo 50.000đ + voucher 10% ghi booking 135.000đ, dòng combo vẫn 50.000đ và chỉ đọc giá combo một lần; chặn quantity âm.
- `MarketingImageTransactionTest`: file ảnh bài đăng còn tồn tại trước commit và bị xóa sau commit.
- Lệnh Maven chọn 4 class test mới: **7 test PASS**, 0 failure/error. Chưa chạy test callback thanh toán với provider thật hoặc concurrency voucher. Dữ liệu PostgreSQL local có 3 voucher mẫu, chưa có booking dùng voucher.

## Vấn đề cần chốt để hoàn tất

`PaymentService` đang đánh dấu booking `PAID` rồi mới tăng `used_count`; `VoucherRepository.incrementUsageCount` nuốt lỗi và không có điều kiện `used_count < usage_limit`. Callback trùng hoặc hai đơn đồng thời có thể đếm sai/vượt giới hạn. Walk-in CASH được đánh dấu `PAID` nhưng không tăng lượt dùng. Cần quyết định lượt voucher được **giữ khi tạo booking** hay **chỉ tiêu thụ khi thanh toán thành công** để thiết kế atomic reservation/consumption và giải phóng khi hủy/hết hạn. Không tự đổi chính sách này chỉ từ source hiện tại.

Ngoài ra `FileUltility` lưu ảnh bài đăng trong `uploads/posts` nhưng profile dev phục vụ `app.upload.dir=target/dev-uploads` qua `/media/**`; cần một feature media để chuẩn hóa URL và dữ liệu cũ. Git có đợt chuyển cây chưa commit trên `main`; không stage/commit các file ngoài nhiệm vụ.

# Vòng đời chi nhánh

## AS-IS — VERIFIED

`Cinema.isActive` là `int`; `CinemaService` tạo mặc định 1, cập nhật trực tiếp từ DTO. `CinemaRepository` có lệnh đặt 0/1 và truy vấn public chỉ lấy 1. `ShowtimeRepository` chặn chi nhánh inactive trong một số truy vấn bookable, nhưng một số nhánh còn cho `is_active IS NULL`. `ShowtimeSchedulerAdminService.createShowtime` kiểm tra phòng thuộc chi nhánh và active, không kiểm tra chi nhánh. Không có lý do/thời điểm đóng cửa trong model/schema.

## PROPOSED — mô hình trạng thái

Chỉ đề xuất `ACTIVE`, `TEMPORARILY_CLOSED`, `PERMANENTLY_CLOSED`. `MAINTENANCE` có thể là **lý do/khoảng đóng cửa** chứ không phải lifecycle khác nếu chính sách bán vé giống tạm đóng. Giờ mở cửa mỗi ngày và lịch đóng đặc biệt là dữ liệu riêng, không suy ra từ trạng thái vận hành. Quyền tạo suất chiếu, mở bán và đặt vé phải được quyết định riêng. Không tự động hủy suất chiếu, vé hay hoàn tiền.

```mermaid
stateDiagram-v2
    [*] --> ACTIVE: tạo chi nhánh
    ACTIVE --> TEMPORARILY_CLOSED: đóng tạm có lý do
    TEMPORARILY_CLOSED --> ACTIVE: mở lại sau kiểm tra
    ACTIVE --> PERMANENTLY_CLOSED: đóng vĩnh viễn sau xử lý nghĩa vụ
    TEMPORARILY_CLOSED --> PERMANENTLY_CLOSED: đóng vĩnh viễn sau xử lý nghĩa vụ
```

Mũi tên trên là **PROPOSED**, chưa triển khai. `PERMANENTLY_CLOSED -> ACTIVE` là UNRESOLVED; không xóa vật lý chi nhánh vì FK lịch sử.

## Ma trận thao tác — PROPOSED/UNRESOLVED

| Trạng thái | Tạo suất chiếu | Booking online | Bán tại quầy | Xem vé cũ | Mở lại |
|---|---|---|---|---|---|
| ACTIVE | CONDITIONAL: phòng/phim/thời gian hợp lệ | CONDITIONAL: suất chiếu và ghế hợp lệ | CONDITIONAL: staff được phân công | ALLOWED cho chủ vé/staff có quyền | Không áp dụng |
| TEMPORARILY_CLOSED | UNRESOLVED | PROPOSED BLOCKED | PROPOSED BLOCKED | ALLOWED theo quyền | CONDITIONAL: actor có quyền, xử lý nghĩa vụ |
| PERMANENTLY_CLOSED | PROPOSED BLOCKED | PROPOSED BLOCKED | PROPOSED BLOCKED | ALLOWED theo quyền | UNRESOLVED |

`CONDITIONAL` đòi service xác minh trong transaction. `UNRESOLVED` không được mã hóa thành quyết định mặc định. Các suất chiếu, vé, booking và thanh toán đã tồn tại cần quy trình riêng; thay trạng thái cha không được tự hủy bản ghi con.

## Thiết kế dữ liệu

Đề xuất `cinema.operational_status` với CHECK domain, `status_changed_at`, `status_reason`, `status_changed_by`. Cần lịch sử riêng nếu phải truy vết nhiều lần đóng/mở; việc này còn UNRESOLVED. DDL chỉ lưu trạng thái/lý do; nó không thể tự chặn booking ở các bảng khác.

## Acceptance và kiểm thử cần làm

1. Manager ngoài phạm vi chi nhánh không thể đóng/mở; session/token của staff bị vô hiệu hóa phải bị từ chối.
2. Đóng tạm đồng thời với booking không tạo booking mới sau mốc đóng; cần khóa và thứ tự giao dịch xác định.
3. Vé đã thanh toán vẫn xem được; nghiệp vụ hủy/hoàn tiền chờ quyết định.
4. Mở lại chỉ bởi actor được phép, có lý do/thời điểm và ghi nhận lịch sử nếu được duyệt.

Chưa triển khai service hoặc chạy test. [Thiết kế database](../../database/README.md).

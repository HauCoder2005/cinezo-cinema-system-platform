# Checkout — Combo, món lẻ và phương thức thanh toán

## 1. Thông tin chức năng

| Thuộc tính | Nội dung |
|---|---|
| Project | Backend (phát hiện kèm lỗi Frontend) |
| Business Domain | Booking |
| Feature | Luồng checkout online: chọn ghế → combo + món lẻ → phương thức thanh toán |
| Implemented By | Claude Code |
| Git Branch | `fix/backend/booking-principal-ownership` (nhánh hiện tại, chưa commit) |
| Status | IN_PROGRESS — backend đã sửa và test PASS; frontend chưa sửa (chờ cấp quyền) |
| Last Updated | 2026-12-09 |
| Dependencies | Seat Holding, Pricing/Voucher, Payment (VNPay/MoMo) |

## 2. Tổng quan nghiệp vụ

Khách đặt vé online đi qua 3 bước:

1. **Chọn ghế** (`POST /api/booking/hold-seat`): giữ ghế trong `seat_hold`.
2. **Chọn combo và món lẻ** (`GET /api/public/combo`): một danh sách gồm cả `COMBO` và `SINGLE`.
3. **Chọn phương thức thanh toán** (`POST /api/bookings/create`): tạo booking `PENDING` rồi trả `paymentUrl` VNPay hoặc MoMo.

Business rules liên quan:

- Tổng tiền do backend tính (ghế + phụ thu ghế + combo + món lẻ − voucher). Không tin giá frontend gửi lên.
- Mỗi món khách chọn phải được tính tiền và lưu vào `booking_concession`, đúng loại (`combo_id` hoặc `product_id`).
- Không bán món đã ngừng kinh doanh (`is_active = 0`).
- Khách chỉ đặt được ghế mà chính họ đang giữ (đã có, xem `booking-principal-ownership.md`).

## 3. Hiện trạng trước khi triển khai — AS-IS

Kiểm tra trên dữ liệu thật (`GET /api/public/combo` tại `localhost:18080`):

| type | id | name | price |
|---|---|---|---|
| SINGLE | 4 | Nước suối | 20000 |
| COMBO | 3 | Combo Một Mình | 75000 |
| SINGLE | 3 | Bắp rang bơ | 49000 |
| COMBO | 2 | Combo Cặp Đôi | 115000 |
| SINGLE | 2 | Bắp caramel | 59000 |
| COMBO | 1 | Combo Gia Đình | 185000 |
| SINGLE | 1 | Nước ngọt | 35000 |

Combo và món lẻ nằm ở hai bảng khác nhau nên **id trùng nhau**.

| Vấn đề | Vị trí | Ảnh hưởng |
|---|---|---|
| B1. `createBooking` truyền `null` vào chỗ products, nên `BookingCreateRequest.products` bị bỏ qua | `BookingService.createBooking` | Món lẻ không được tính tiền và không được lưu vào đơn. Có thể mất doanh thu và quầy không biết khách đã mua gì. |
| B2. Tính giá món lẻ không kiểm tra `is_active` (`ProductRepository.findById` không lọc) | `BookingService.calculateProductPrices` | Gọi API trực tiếp vẫn mua được món đã ngừng bán (cả online lẫn walk-in). |
| F1. Frontend gửi **mọi** món trong `combos[]` với `comboId = id`, kể cả món `SINGLE` | `frontend/src/features/booking/Payment.tsx` | Chọn "Bắp rang bơ" (SINGLE 3, 49k) thì bị tính "Combo Một Mình" (COMBO 3, 75k). Chọn "Nước suối" (SINGLE 4) thì báo "Combo not found: 4" và tạo đơn thất bại. |
| F2. State combo phía frontend khóa theo `id`, không theo `type` | `frontend/src/features/booking/ComboSelection.tsx`, `ICombo` | Tăng số lượng "Nước ngọt" (SINGLE 1) có thể tăng luôn "Combo Gia Đình" (COMBO 1). Sidebar hiển thị sai món. |

```mermaid
flowchart TD
    A[ComboSelection: list COMBO + SINGLE] --> B[Payment.tsx]
    B --> C["combos[]: comboId = id cho mọi món"]
    C --> D[BookingService.createBooking]
    D --> E["calculateComboPrices: comboRepository.findById(id)"]
    D --> F["products = null (bị bỏ qua)"]
    E --> G[Sai món, sai giá hoặc Combo not found]
```

## 4. Phân tích nguyên nhân — Root Cause

- **Symptom:** tổng tiền khi thanh toán khác tổng frontend hiển thị; có khi tạo đơn thất bại; món lẻ không xuất hiện trong vé hoặc hóa đơn.
- **Root cause, backend:** API `create` đã có trường `products` nhưng service không dùng tới, chỉ luồng walk-in mới dùng.
- **Root cause, frontend:** danh sách concession trộn hai loại có id trùng nhau, nhưng frontend bỏ mất trường `type` và gửi mọi thứ dưới dạng combo.
- **Business impact:** khách bị tính sai tiền; đơn thất bại khi có món lẻ; dữ liệu `booking_concession` sai.

## 5. Phân tích giải pháp

| Phương án | Ưu điểm | Hạn chế | Quyết định |
|---|---|---|---|
| A. Backend dùng `products[]` sẵn có trong contract; frontend tách món theo `type` | Không đổi API contract; dùng chung logic tính giá và lưu với walk-in | Cần sửa frontend | **Chọn** |
| B. Backend tự đoán loại món từ `comboId` | Không phải sửa frontend | Không đoán được vì id trùng nhau | Loại |
| C. Đổi id concession thành dạng `COMBO-1`/`SINGLE-1` | Hết trùng id | Phá vỡ contract công khai | Loại |

## 6. Kiến trúc sau khi triển khai — TO-BE

```mermaid
flowchart TD
    A[Payment.tsx] --> B["combos[] = type COMBO, products[] = type SINGLE"]
    B --> C[BookingService.createBooking]
    C --> D[requireSeatsHeldBy]
    D --> E[calculateComboPrices: combo active]
    D --> F[calculateProductPrices: product active]
    E --> G[subtotal - voucher = totalPrice]
    F --> G
    G --> H[(booking, booking_seat)]
    H --> I["booking_concession: combo_id hoặc product_id"]
    I --> J[createPaymentUrl VNPay/MoMo theo totalPrice]
```

Transaction boundary không đổi: `createBooking` vẫn nằm trong một `@Transactional`.

## 7. Implementation details

| File | Class/Function | Thay đổi | Mục đích |
|---|---|---|---|
| `backend/src/main/java/com/cinezo/service/booking/BookingService.java` | `createBooking` | Truyền `mapCreateProducts(request.getProducts())` vào bước tính giá; gọi `saveBookingProducts` sau khi lưu combo | Sửa B1 |
| ″ | `mapCreateProducts` (mới) | Map `BookingCreateRequest.ProductItem` sang `BookingCalculateRequest.ProductItem` | Sửa B1 |
| ″ | `saveWalkInProducts` → `saveBookingProducts` | Đổi tên vì giờ dùng chung cho online và walk-in | Tránh trùng code |
| ″ | `calculateProductPrices` | Báo lỗi `Product is not available` khi `isActive != 1` | Sửa B2 |
| `backend/src/test/java/com/cinezo/service/booking/BookingVoucherComboTest.java` | 2 test mới | Xem §10 | Regression |

## 8. Runtime flow

```mermaid
sequenceDiagram
    participant FE as Payment.tsx
    participant API as BookingController
    participant S as BookingService
    participant DB as PostgreSQL
    participant PG as VNPay/MoMo

    FE->>API: POST /bookings/create {seatIds, combos[], products[], voucherCode, paymentMethod}
    API->>S: createBooking(request, callerId)
    S->>DB: seat_hold của caller
    alt Ghế không do caller giữ
        S-->>API: 409 Conflict
    else Hợp lệ
        S->>DB: giá ghế, combo active, product active, voucher
        alt Món không tồn tại hoặc đã ngừng bán
            S-->>API: 400 (rollback)
        else
            S->>DB: INSERT booking, booking_seat, booking_concession
            S->>PG: tạo payment URL (amount = totalPrice)
            S-->>API: 201 {bookingCode, totalPrice, paymentUrl}
            API-->>FE: chuyển hướng sang cổng thanh toán
        end
    end
```

## 9. Cách xử lý và sửa lỗi

1. **Tái hiện:** test `onlineBookingWithSingleProduct_chargesAndSavesTheProduct` gửi 2 × "Bắp rang bơ" 49k. Trước khi sửa: `expected 198000 but was 100000`, tức món lẻ bị bỏ. Test `inactiveProduct_isRejected` trước khi sửa: không có lỗi nào được ném ra.
2. **Code cũ:** `buildCalculateRequest(..., mapCreateCombos(...), null, voucher)`.
3. **Code mới:** `buildCalculateRequest(..., mapCreateCombos(...), mapCreateProducts(...), voucher)`, kèm `saveBookingProducts(...)`.
4. **Rủi ro regression:** thấp. Request không có `products` vẫn chạy như cũ (`null` thành danh sách rỗng). Walk-in vẫn dùng chung hàm lưu.

## 10. Testing and Verification

### Test cases

| Test Case | Input/Scenario | Expected | Actual | Status |
|---|---|---|---|---|
| Online + món lẻ | Ghế 100k + 2 × product 3 (49k) | total 198000; concession có `product_id=3`, `combo_id` null, qty 2, price 98000 | Đúng như expected | PASS |
| Món lẻ đã ngừng bán | product 3 `is_active=0` | Báo lỗi | Báo lỗi | PASS |
| Combo + voucher 10% (có sẵn) | Ghế 100k + combo 50k | total 135000 | 135000 | PASS |
| Số lượng combo âm (có sẵn) | qty −1 | Báo lỗi | Báo lỗi | PASS |
| End-to-end trên trình duyệt | Chọn ghế → món lẻ → VNPay | — | — | NOT RUN (frontend chưa sửa F1/F2) |

### Execution results

| Command | Exit Code | Result | Status |
|---|---|---|---|
| `./mvnw -q -o test -Dtest=BookingVoucherComboTest` (trước khi sửa) | 1 | 2/4 fail đúng như dự đoán | FAIL (tái hiện lỗi) |
| `./mvnw -q -o test` (sau khi sửa) | 1 | 164 tests, 2 failures, 3 skipped. 2 failures là rule ArchUnit có từ trước (package `com.cinezo.modules`), không liên quan | PASS cho phạm vi thay đổi |

## 11. Performance evaluation

Không áp dụng. Mỗi món vẫn tốn 1 query `findById` như luồng combo hiện tại, và số món trong một đơn thường nhỏ.

## 12. Security and reliability

- Giá vẫn chỉ lấy từ DB. Frontend chỉ gửi id và số lượng.
- Số tiền gửi sang cổng thanh toán là `booking.totalPrice`, và IPN có kiểm tra lại số tiền (`matchesAmount`).
- Món lẻ đã ngừng bán giờ bị từ chối ở cả online lẫn walk-in.

## 13. Risks and limitations

| Risk | Impact | Mitigation | Status |
|---|---|---|---|
| F1/F2 phía frontend chưa sửa | Món lẻ vẫn bị gửi nhầm dưới dạng combo, sai giá hoặc lỗi | `Payment.tsx` tách `combos`/`products` theo `type`; `ComboSelection` khóa state theo `type:id`; thêm `type` vào `ICombo` | OPEN — chờ cấp quyền sửa frontend |
| MoMo được gọi bằng `RestTemplate` **bên trong** transaction của `createBooking` | Giữ connection DB trong lúc chờ cổng thanh toán, trái AGENTS.md §10.4 | Commit booking trước rồi mới tạo URL; nếu lỗi thì khách dùng `/payment/retry` | OPEN — cần duyệt vì đổi hành vi khi MoMo lỗi |
| API vẫn nhận `paymentMethod=CASH` cho khách online | Booking `PENDING` giữ ghế đến khi scheduler hủy; frontend không cung cấp lựa chọn này | Từ chối CASH ở `/bookings/create` nếu nghiệp vụ không có "trả tại quầy" | OPEN — cần xác nhận nghiệp vụ |
| `totalPrice.setScale(0)` không có rounding mode | Voucher % cho ra số lẻ thì bị `ArithmeticException` khi tạo URL | Dùng `setScale(0, HALF_UP)` hoặc làm tròn khi tính voucher | OPEN — rủi ro thấp vì giá VND chẵn nghìn |
| `BookingCreateRequest.userId` vẫn `@NotNull` dù bị bỏ qua | Client không gửi `userId` sẽ bị 400 | Bỏ `@NotNull` | OPEN — nhỏ |

## 14. Completion checklist

- [ ] Acceptance Criteria satisfied (còn thiếu phần frontend).
- [x] Implementation completed (backend).
- [x] Unit Tests implemented when applicable.
- [x] Required tests executed.
- [x] Regression checks completed (toàn bộ test backend).
- [ ] Build verified (container `cinezo-backend-1` vẫn chạy image cũ, chưa rebuild).
- [x] Security reviewed.
- [x] Source changes reviewed.
- [x] Mermaid diagrams verified.
- [x] Technical report updated.
- [x] Checkpoint updated.

## 15. Handoff checkpoint

| Field | Value |
|---|---|
| Current Status | IN_PROGRESS |
| Current Branch | `fix/backend/booking-principal-ownership` |
| Last Completed Task | Backend nhận và lưu `products[]` cho booking online; chặn món lẻ đã ngừng bán |
| Current Task | Sửa frontend F1/F2 |
| Modified Files | `BookingService.java`, `BookingVoucherComboTest.java` |
| Last Verified Test | `./mvnw -q -o test`: 164 run, chỉ còn 2 lỗi ArchUnit có từ trước |
| Remaining Work | Frontend F1/F2; rebuild container và chạy E2E; quyết định về MoMo-trong-transaction và CASH online |
| Blockers | Chưa có quyền sửa `Payment.tsx`, `ComboSelection.tsx`, `types/data/booking/type.ts` |
| Exact Next Action | Trong `Payment.tsx`, gửi `combos` = item `type==="COMBO"` (`comboId`) và `products` = item `type==="SINGLE"` (`productId`) |

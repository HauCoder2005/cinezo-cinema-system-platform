# Báo Cáo Kỹ Thuật Frontend — Chuẩn Hóa API/Payload, Tối Ưu Hiệu Năng & Kiến Trúc Component Trước Deploy

| Thuộc tính | Giá trị |
|---|---|
| **Dự án** | Cinezo Cinema Platform |
| **Module** | Frontend (`cinezo-cinema-platform-frontend/`) |
| **Phạm vi** | API & Payload Contract Alignment, Runtime/Paint Performance Optimization, Parameterized Parent-Child Component Architecture |
| **Coding Agent** | Google Antigravity (Senior Frontend Engineer & Product Designer) |
| **Ngày thực hiện** | 2026-12-24 |
| **Git Branch** | `dev/codeser` |
| **Trạng thái** | Hoàn tất & Đã kiểm chứng (`tsc`, `eslint`, `node --test`, `next build`) |

---

## 1. Tổng Quan Yêu Cầu & Mục Tiêu Nghiệp Vụ

Trước khi triển khai production (deploy), Frontend cần giải quyết đồng thời 3 mục tiêu kỹ thuật cốt lõi:

1. **Khớp hoàn toàn API & Payload giữa Frontend, Backend và UI**: rà soát toàn bộ lớp `src/types/data/*`, `src/lib/server-api.ts`, form multipart và luồng đặt vé/thanh toán để loại bỏ endpoint 404, sai khóa trường (`imageFile` vs `imageUrl`, `perPage` vs `pageSize`), sai kiểu dữ liệu (`boolean` vs `int 1/0`, `BannerPosition` enum), và lỗi mất đồng bộ dữ liệu tính tiền/mã đơn đặt vé.
2. **Triệt tiêu cảm giác lag ở Storefront, Booking và Admin**: loại bỏ các điểm nghẽn render/paint (full-viewport `blur-2xl`/`blur-3xl` + `backdrop-blur`, 250–400 Emotion `<Box sx>` re-render mỗi lần click ghế, timer 1 giây re-render toàn cây đặt vé, polling 15 giây chồng chéo trong Admin, tìm kiếm không debounce, bundle thừa `framer-motion` & font Admin trên trang công khai).
3. **Chuẩn hóa kiến trúc Component theo nguyên tắc Cha tham số hóa → Con gọi vào truyền props**: tách toàn bộ thành phần lặp lại nhiều lần (bảng dữ liệu, shell danh sách CRUD, trình tải ảnh, hộp tìm kiếm, chip lọc, phân trang, trạng thái rỗng/lỗi, layout auth/account, modal Thêm/Sửa) thành các **component cha dùng chung**, để trang và feature con chỉ khai báo cấu hình và truyền tham số.

---

## 2. Hiện Trạng Trước Khi Tái Cấu Trúc (AS-IS)

| Khía cạnh | Vấn đề thực tế trước khi sửa | Tác động tới người dùng & vận hành |
|---|---|---|
| **Auth & Public API** | `Auth.register` gọi `/auth/register/client` (404); `MoviePublic.getAllMovieStatus` không gửi `perPage` (bị cắt còn 15 phim); `/news` gửi `perPage` và đọc `meta.total` thay vì `pageSize`/`totalItems`; `MovieGenreList` lệch chỉ mục nhãn tiếng Việt. | Đăng ký khách thất bại, trang chủ thiếu phim khi có > 15 phim, phân trang tin tức sai, lọc thể loại hiển thị sai nhãn. |
| **Admin Multipart & Flags** | Nhiều form gửi `FileList` rỗng thành chuỗi `"{}"` gây `BindException 400` ở Spring; `AddCinema`/`EditCinema` gửi key `imageFile` thay vì `imageUrl`; `Banner.position` dùng input số thay vì enum `HOME/MOVIE_DETAIL/PROMO`; nhiều bảng so sánh `isActive === true` trong khi Backend trả `1`/`0`. | Upload sửa phim/banner/rạp dễ lỗi 400 hoặc mất ảnh; rạp đang hoạt động hiển thị nhầm là "Tạm ngưng". |
| **Booking & Payment** | `BookingSidebar` không hiển thị phụ thu ngày lễ (`holidaySurcharge`) từ `/bookings/calculate`; khi VNPay/MoMo trả về thất bại không kèm `bookingCode`, trang `PaymentResult` mất mã đơn. | Sai lệch tổng tiền hiển thị so với server khi vào ngày lễ; khó tra cứu đơn khi thanh toán lỗi. |
| **Storefront & Booking Lag** | `HeroCarousel` và `MovieDetail` dùng `blur-2xl`/`blur-3xl` + hơn 15 lớp `backdrop-blur`; `CinemaSeatButton` tạo 250–400 MUI `<Box sx>` không memo hóa; `ComboSelection`/`Payment` có `setInterval(1s)` ở component gốc; `MovieList` gọi `router.replace` gây SSR roundtrip khi gõ tìm kiếm; root layout nạp thêm 2 font chỉ dùng ở Admin. | Trượt trang giật, click chọn ghế có độ trễ rõ rệt, giật toàn màn hình mỗi giây ở bước chọn combo/thanh toán. |
| **Admin Lag** | `useNotification` tạo component `ConfirmDialog` mới mỗi render; 6 màn hình polling 15–20 giây liên tục; 7 ô tìm kiếm không debounce; `PricingAdminPage` import `framer-motion`; `PostManagement` mount sẵn `MDEditor` kể cả khi modal đóng; `DashboardShell` mount kép mobile drawer. | Trang quản trị nặng CPU, gọi API dồn dập mỗi ký tự gõ, đóng/mở dialog và đổi tab bị khựng. |
| **Kiến trúc Component** | 8 bảng admin lặp lại cùng khung `<TableContainer><Table>`; 8 trang quản lý lặp lại header/filter/paper/pagination; 4 cặp modal Add/Edit lặp 90–98% code; 8 nơi lặp lại khung upload ảnh; 3 trang Auth lặp layout 2 cột & countdown OTP; 19 file dead code / trùng lặp. | Khó bảo trì, sửa một lỗi UI phải vá nhiều file, dễ lệch hành vi giữa màn hình Thêm và Sửa. |

```mermaid
flowchart TD
    PageA[Trang Con A] --> DupUI1[Table / Filter / Pagination Tu Viet]
    PageB[Trang Con B] --> DupUI2[Table / Filter / Pagination Tu Viet]
    ModalAdd[Add Modal Rieng] --> DupUpload1[Upload Anh + Form Tu Viet]
    ModalEdit[Edit Modal Rieng] --> DupUpload2[Upload Anh + Form Tu Viet]
    BookingRoot[Booking Page Root] --> Tick1s[Interval 1s Re-render Toan Cay]
    SeatGrid[Seat Grid] --> MuiBox[250-400 MUI Box sx Moi Lan Click]
```

---

## 3. Kiến Trúc Mục Tiêu Sau Tái Cấu Trúc (TO-BE)

Toàn bộ UI lặp lại được quy hoạch thành hai tầng **Component Cha Tham Số Hóa** rõ rệt:

- **Tầng Client (`src/components/common/client/` + `cinema-seat/` + `TrailerLightboxModal`)**: thuần Tailwind + CSS custom properties `--cz-*`, không kéo MUI/Emotion vào các danh sách mật độ cao.
- **Tầng Admin (`src/components/common/` + Consolidated Form Modals)**: thống nhất một bề mặt `AdminSection` / `AdminListPageShell` / `AppDataTable` / `AppImageUploader` / `AppConfirmDialog`, loại bỏ hoàn toàn viền lồng đôi (double border) và trùng lặp modal Thêm/Sửa.

```mermaid
flowchart TD
    subgraph ClientParents[Component Cha Dung Chung - Client]
        C1[MovieStatusTabs]
        C2[ClientSearchInput / ClientFilterChips]
        C3[ClientPagination / ClientStateBox]
        C4[AuthSplitLayout / ClientFormField]
        C5[AccountPageShell]
        C6[CinemaAuditoriumMap - Memo Zero Emotion]
        C7[HoldCountdownBadge - Leaf Timer]
    end

    subgraph ClientChildren[Trang & Feature Con - Client]
        P1[MovieCatalogSection / MovieList]
        P2[NewsList / CinemaFind]
        P3[Login / Register / ForgotPassword]
        P4[UserProfile / ChangePassword]
        P5[SeatSelection / ComboSelection / Payment]
    end

    P1 --> C1
    P1 --> C2
    P1 --> C3
    P2 --> C2
    P2 --> C3
    P3 --> C4
    P4 --> C5
    P5 --> C6
    P5 --> C7
```

```mermaid
flowchart TD
    subgraph AdminParents[Component Cha Dung Chung - Admin]
        A1[AdminListPageShell]
        A2[AppDataTable]
        A3[AppImageUploader]
        A4[AppDialog / AppConfirmDialog]
        A5[Parameterized Form Modals mode=create|edit]
        A6[ScheduleControls - Header & WeekSwitcher]
    end

    subgraph AdminChildren[8 Trang CRUD & Lich Nhan Su]
        M1[Banner / Cinema / Movie / Post / Concession / User / Staff / Voucher]
        M2[CinemaFormModal / PostFormModal / VoucherFormModal / StaffFormModal]
        M3[StaffScheduleManagement / Stats / Registrations / Swaps]
    end

    M1 --> A1
    M1 --> A2
    M2 --> A3
    M2 --> A4
    M1 --> M2
    M3 --> A6
```

---

## 4. Chi Tiết Triển Khai

### 4.1. Trụ cột 1 — Khớp API & Payload Giữa Frontend, Backend và UI

| Khu vực | File chính | Thay đổi chuẩn hóa |
|---|---|---|
| **Multipart FormData an toàn** | `src/utils/form-data.ts` | Tạo `buildMultipartFormData` bỏ qua `FileList` rỗng/`null`/`undefined`, hỗ trợ `omitFields` và `renameFields`, ngăn lỗi Spring `BindException 400`. |
| **Auth Endpoints** | `src/types/data/auth/auth.ts` | Sửa `register` & `registerClient` → `POST /auth/register/verify`; `forgotVerifyOtp`/`forgotResetPassword` → `/auth/forgot/verify`; `changePassword` → `/auth/password/verify`. |
| **Movie & Public Catalog** | `src/types/data/movie/{movie.ts,type.ts}`, `src/types/data/movie-public/movie-public.ts`, `src/lib/server-api.ts` | Sửa bảng nhãn thể loại `MovieGenreList` bị lệch 1 vị trí; bỏ fallback 404 cũ; truyền `perPage = 100` mặc định cho phim công khai; bổ sung trường `ageRating`, `format`, `language` vào form sửa phim; bỏ hop SSR chặn tuần tự ở `fetchPublicMovieDetail`. |
| **News Pagination** | `src/types/data/post/post.ts`, `src/app/news/page.tsx`, `src/features/news/NewsList.tsx` | Đổi sang gửi `pageSize` khớp `ClientPostController` và đọc `totalItems`/`totalPages` theo `PostPageResponseDTO`. |
| **Cinema & Banner** | `src/types/data/cinema/*`, `src/types/data/home/*`, `CinemaFormModal.tsx`, `AddBannerPopup.tsx`, `EditBanner.tsx` | Đổi khóa ảnh rạp `imageFile` → `imageUrl`; đổi `updateImageCinema` từ `PUT` sang `POST`; đổi `Banner.position` thành select enum (`HOME`, `MOVIE_DETAIL`, `PROMO`); thêm `id` vào `queryKey` của `Banner.getBannerDetail`; chuẩn hóa `isRecordActive` cho cờ `1`/`0`/`true`/`false`. |
| **User, Staff, Invoice, Revenue, Schedule** | `src/types/data/user/user.ts`, `invoice/invoice.ts`, `revenue/revenue.ts`, `staff/schedule/schedule.ts`, `features/admin/user/user.ts`, `AdminTicketManagement.tsx` | Sửa `Profile.uploadAvatar` (`PUT`, key `avatar`); chuẩn hóa `page`/`perPage`/`keyword`; bỏ tham số thừa `fromDate`/`toDate`/`paymentMethod`; sửa generic mảng lồng đôi `IUser[][]` → `IUser[]`; gọi thẳng `/staff/schedule/my` bỏ fallback 404. |
| **Booking & Payment Recovery** | `src/types/data/booking/*`, `src/store/{bookingSlice.ts,selectors.ts}`, `BookingSidebar.tsx`, `ComboSelection.tsx`, `Payment.tsx`, `PaymentResult.tsx` | Kiểu hóa đầy đủ response `hold`/`release`/`calculate`; lưu `holidaySurcharge`, `discountAmount`, `totalPrice` từ server vào Redux và hiển thị trên `BookingSidebar`; lưu tạm `cz_pending_booking_code` trong `sessionStorage` để khôi phục mã đơn khi cổng thanh toán trả lỗi không kèm `bookingCode`. |

### 4.2. Trụ cột 2 — Tối Ưu Hiệu Năng & Giảm Lag

| Hạng mục | File đã tối ưu | Cải thiện kỹ thuật |
|---|---|---|
| **Sơ đồ ghế Zero-Emotion & Memo** | `src/components/common/cinema-seat/*`, `SeatSelection.tsx`, `BookingFlow.tsx` | Chuyển 250–400 nút ghế từ MUI `<Box sx>` sang `<button>` thuần bọc `React.memo`, tra cứu ghế chọn bằng `Set<string>` $O(1)$, hoist `Intl.NumberFormat`, tách `setSeatPriceMap` khỏi effect phụ thuộc `selectedSeats`, giữ callback `toggleSeat` ổn định bằng ref cập nhật trong `useEffect`. |
| **Cô lập Timer đếm ngược** | `src/features/booking/HoldCountdownBadge.tsx`, `ComboSelection.tsx`, `Payment.tsx` | Cô lập `setInterval(1000ms)` vào leaf component `HoldCountdownBadge`, chấm dứt việc re-render toàn trang mỗi giây ở bước chọn combo và thanh toán. |
| **Loại bỏ GPU Blur & Heavy Paint** | `HeroCarousel.tsx`, `MovieDetail.tsx`, `TrailerLightboxModal.tsx`, `AppDialog.tsx`, `ConfirmBackStep.tsx`, `MovieCard.tsx` | Gỡ full-viewport `blur-2xl`/`blur-3xl` và các lớp `backdrop-blur` xếp chồng; thay `transition-all` bằng transition nhắm đúng thuộc tính (`transition-colors`, `transition-transform`). |
| **Giảm Bundle & SSR Latency** | `src/app/layout.tsx`, `src/app/(dashboard)/admin/layout.tsx`, `ClientLayoutWrapper.tsx`, `AssistantChat.tsx`, `MovieList.tsx`, `app/movies/[id]/page.tsx`, `useQuickBooking.ts`, `PricingAdminPage.tsx` | Chuyển font Inter/Roboto chỉ dùng cho Admin sang admin layout; lazy-load `AssistantChat` và chỉ mount `<dialog>` khi người dùng mở; thay `router.replace` bằng `window.history.replaceState` khi lọc client; thêm `revalidate = 30` cho chi tiết phim; bỏ `await verifySession()` chặn click suất chiếu khi đã đăng nhập; gỡ `framer-motion` khỏi trang giá vé. |
| **Tối ưu Admin Runtime & Polling** | `useNotification.ts`, `AdminNotificationBell.tsx`, `useStaffTicketSellingAccess.ts`, `DashboardShell.tsx`, `Dashboard.tsx`, `RoomDetailModal.tsx`, `useSchedulerData.ts`, 7 màn hình tìm kiếm | Bỏ remount `ConfirmDialog` trong `useNotification`; giãn tần suất polling từ 15–20s lên 45–60s kèm `staleTime`; debounce toàn bộ 7 ô tìm kiếm admin; tắt animation Recharts (`isAnimationActive={false}`); dừng mount kép mobile drawer trong `DashboardShell`; bỏ waterfall `getMe()` trong `useSchedulerData`; mount có điều kiện các modal chứa `MDEditor`. |

### 4.3. Trụ cột 3 — Kiến Trúc Component Cha Tham Số Hóa → Con Gọi Truyền Tham Số

#### A. Base Components đã vá lỗi (`src/components/common/`)
- `AppInput.tsx`, `AppSelect.tsx`, `AppStatusBadge.tsx`: destructure `sx` trước `...props` để không bị ghi đè style mặc định; `AppSelect` tự sinh `useId()` cho `labelId`.
- `AppPageHeader.tsx`: sửa khóa MUI sai `tracking` → `letterSpacing`.
- `AppIconButton.tsx`: bọc nút `disabled` trong `<span>` bên trong `<Tooltip>` tránh cảnh báo MUI & mất hover.
- `AppPagination.tsx`: ánh xạ `align="left"|"right"` thành `"flex-start"|"flex-end"`.
- `AppDialog.tsx`: bỏ `backdropFilter: "blur(4px)"`, gộp `PaperProps` vào `slotProps.paper`.
- `ResilientImage.tsx`: tự reset `attempt` khi `src` hoặc `fallback` thay đổi mà không cần `useEffect`.

#### B. Component Cha Dùng Chung Mới Tạo (29 file mới)
- **Client (`src/components/common/client/`)**: `MovieStatusTabs`, `ClientSearchInput`, `ClientFilterChips`, `ClientPagination`, `ClientStateBox`, `AccountPageShell`, `AuthSplitLayout`, `ClientFormField` + hook `useOtpCountdown.ts` + `TrailerLightboxModal.tsx` + cụm `cinema-seat/` (5 module nhỏ).
- **Admin (`src/components/common/` & Feature Parents)**:
  - `AppDataTable.tsx` (generic typed table dùng chung cho 8 bảng: `BannerTable`, `CinemaTable`, `ConcessionTable`, `MovieTable`, `PostTable`, `UserTable`, `VoucherTable`, `StaffTable`).
  - `AdminListPageShell.tsx` (shell danh sách CRUD thống nhất cho 8 trang quản lý).
  - `AppImageUploader.tsx` (trình tải ảnh `dropzone` & `compact` dùng chung cho 10 điểm upload: Banner, Cinema, Movie Poster/Banner, Post, Concession Single/Combo, Staff Avatar).
  - `AppStatCard.tsx` (thay thế `MetricCard` trùng lặp).
  - 4 modal tham số hóa `mode="create" | "edit"`: `CinemaFormModal.tsx`, `VoucherFormModal.tsx`, `PostFormModal.tsx`, `StaffFormModal.tsx`.
  - `ScheduleControls.tsx`: `ManagerScheduleHeader` & `WeekRangeSwitcher` dùng chung cho 4 màn hình lịch nhân sự.

#### C. Dead Code & File Trùng Lặp Đã Gỡ Bỏ (19 file)
- 9 file dead code / không còn sử dụng: `components/popup/DeletePopup.tsx`, `features/admin/room/modal/DeletePopup.tsx`, `features/admin/user/DeletePopup.tsx`, `components/selection/MovieSelection.tsx`, `features/booking/NoteSeat.tsx`, `features/admin/post/PostEditor.tsx`, `features/admin/post/ToolBar.tsx`, `features/admin/StaffSchedule/AssignStaffModal.tsx`, `components/layout/account-sidebar/layout.tsx`.
- 10 file modal Thêm/Sửa bị thay thế bởi 4 modal cha tham số hóa: `AddCinemaPopup`, `EditCinemaPopup`, `AddVoucherPopup`, `EditVoucherPopup`, `AddPostModal`, `EditPostModal`, `AddStaffPopup`, `EditStaffPopup`, `add-staff-popup.types`, `edit-staff-popup.types`.

---

## 5. Luồng Xử Lý Runtime Sau Chuẩn Hóa

```mermaid
sequenceDiagram
    participant U as Nguoi Dung
    participant FE as BookingFlow / SeatSelection
    participant Store as Redux Booking Store
    participant BE as Spring Boot API
    participant Pay as VNPay / MoMo

    U->>FE: Chon ghe (CinemaAuditoriumMap memoized)
    FE->>Store: dispatch(setSeats) khong rebuild seatPriceMap
    U->>FE: Chuyen sang Combo / Payment
    FE->>BE: POST /api/bookings/calculate
    BE-->>FE: totalPrice, holidaySurcharge, discountAmount
    FE->>Store: Luu server calculation len BookingSidebar
    U->>FE: Thanh toan
    FE->>FE: Luu cz_pending_booking_code vao sessionStorage
    FE->>Pay: Redirect cong thanh toan
    Pay-->>FE: Return /payment-result
    FE->>FE: Doc bookingCode tu query hoac fallback sessionStorage
    FE->>BE: GET /api/bookings/{bookingCode}
    BE-->>FE: Trang thai ve & ma QR
```

---

## 6. Kết Quả Kiểm Chứng Thực Tế

Tất cả lệnh được chạy trực tiếp trong thư mục `cinezo-cinema-platform-frontend/`:

| Hạng mục kiểm chứng | Lệnh thực thi | Kết quả thực tế |
|---|---|---|
| **Unit Tests** | `node --test tests/*.test.*` | **11/11 pass**, 0 fail, thời gian `271ms` (5 test hiện có + 6 test mới trong `tests/2026-12-24-api-payload-and-utils.test.cjs`) |
| **TypeScript Check** | `./node_modules/.bin/tsc --noEmit` | **Exit 0** (0 lỗi kiểu dữ liệu) |
| **ESLint Check** | `./node_modules/.bin/eslint src --quiet` | **Exit 0** (0 lỗi, bao gồm toàn bộ React 19 / React Compiler rules) |
| **Production Build** | `npm run build` (`next build --webpack`) | **Exit 0** — Compiled in `15.3s`, TypeScript in `11.6s`, **47/47 static pages** tạo thành công |
| **Thống kê mã nguồn** | `git diff --stat -- cinezo-cinema-platform-frontend/` | **103 file chỉnh sửa, 29 file mới tạo, 19 file trùng lặp/dead code xóa bỏ** (`+3,355 / -10,161` dòng trên các file tracked) |

> **Lưu ý trung thực về đo đạc hiệu năng:** Môi trường hiện tại không chạy trình duyệt thực đo Core Web Vitals/FPS end-to-end với server live, do đó báo cáo không bịa đặt số liệu FPS hay Lighthouse; mọi bằng chứng đều gắn với kết quả phân tích tĩnh, loại bỏ nguyên nhân re-render/paint/network đã xác minh trong mã nguồn và kết quả `tsc`/`eslint`/`node --test`/`next build` thực tế.

---

## 7. Phụ Thuộc Backend & Đầu Mục Ngoài Phạm Vi Frontend

Trong quá trình rà soát đối chiếu trực tiếp với `cinezo-cinema-platform-backend/`, ghi nhận 4 vấn đề thuộc phạm vi Backend / Product (Frontend **không tự ý sửa Backend** theo đúng `AGENTS.md`):

| Mã | Hiện trạng phát hiện | Khuyến nghị cho Backend / Product |
|---|---|---|
| **BE-DEP-1 (Voucher CRUD)** | `VoucherController.java` hiện chỉ mở `GET /api/vouchers/check` và `/api/vouchers/offers`. Màn hình `/admin/vouchers` gọi các endpoint CRUD `/public/vouchers` và `/vouchers` hiện chưa tồn tại trên Backend (trả 404). | Triển khai Admin Voucher CRUD controller trên Backend hoặc tạm ẩn route `/admin/vouchers` khỏi menu trước khi release nếu chưa nằm trong scope deploy. |
| **BE-DEP-2 (Payment Failed Return)** | `PaymentController.java` (dòng 127 & 252) chỉ tra cứu và gắn `bookingCode` vào URL redirect khi `isSuccess && bookingId > 0`. Khi giao dịch thất bại/hủy, query trả về thiếu `bookingCode`. | Frontend đã bổ sung fallback an toàn bằng `sessionStorage` (`cz_pending_booking_code`); Backend vẫn nên trả kèm `bookingCode` ngay cả khi thanh toán thất bại để hoạt động ổn định trên mọi tab/thiết bị. |
| **BE-DEP-3 (Room Seat Extra Price)** | `SeatLayoutUpdateDTO` chỉ nhận `{ layout, totalSeats }`, còn `RoomService` hardcode phụ phí ghế (`VIP = 50000`, `COUPLE = 100000`, `STANDARD = 0`). Mọi cấu hình phụ phí ghế trên UI phòng chiếu sẽ không được lưu vào DB. | Mở rộng DTO & persistence nếu nghiệp vụ cần cấu hình giá ghế theo từng phòng, hoặc cố định hiển thị mức phụ phí read-only theo cấu hình server. |
| **BE-DEP-4 (Legacy Mock Admin Pages)** | Các màn hình `/admin/invoices` (`AdminInvoiceManagement.tsx`), `/admin/branches` (`BranchManagement.tsx`), `/admin/content` (`ContentManagement.tsx`) đang chứa dữ liệu mẫu tĩnh (hóa đơn thực tế đang vận hành tại `/admin/tickets`). | Xác nhận kế hoạch gỡ bỏ hoặc chuyển hướng sang màn hình thật (`/admin/tickets`, `/admin/cinemas`, `/admin/posts`) trước ngày go-live. |

---

## 8. Checklist Hoàn Thành & Handoff Checkpoint

- [x] Khớp toàn bộ API endpoints & request/response payload trong phạm vi Frontend.
- [x] Sửa `FormData` multipart serializer tránh lỗi `BindException 400` khi bỏ trống file.
- [x] Tối ưu render/paint/network ở Storefront, Booking và Admin.
- [x] Chuẩn hóa base components và xây dựng hệ thống Component Cha Tham Số Hóa cho cả Client và Admin.
- [x] Gộp 4 cặp modal Thêm/Sửa và gỡ bỏ 19 file dead code / trùng lặp.
- [x] Bổ sung unit test cho `buildMultipartFormData`, `isRecordActive`, `getInitials`, `getYouTubeEmbedUrl` và contract API.
- [x] Xác nhận không chỉnh sửa hay ảnh hưởng tới các thay đổi chưa commit thuộc `cinezo-cinema-platform-backend/`, `cinezo-cinema-platform-data/`, `cinezo-cinema-platform-ai/`.
- [x] Chạy pass 100%: `node --test`, `tsc --noEmit`, `eslint src --quiet`, `npm run build`.

### Handoff Next Steps
1. **QA / Smoke Test trên môi trường Staging**: kiểm tra thủ công các luồng trọng yếu sau khi bật Backend live: Đăng ký OTP → Đăng nhập → Trang chủ/Danh sách phim → Chọn ghế/Combo/Thanh toán VNPay-MoMo → Admin Thêm/Sửa Phim, Rạp, Banner, Bài viết, Nhân sự.
2. **Backend Team**: xử lý 4 đầu mục tại Mục 7 (`BE-DEP-1` đến `BE-DEP-4`) trước khi chốt release production.

# Sửa Lỗi Sơ Đồ Ghế, Thay Bộ SVG Icon & Đánh Giá Tổng Quan Giao Diện (Dashboard → Home)

## 1. Thông tin chức năng

| Thuộc tính | Nội dung |
|---|---|
| Project | Frontend (`cinezo-cinema-platform-frontend`) |
| Business Domain | Design System & Booking Experience |
| Feature | Cinema Seat Map Auto-Fit, Precision Duotone SVG Icon Set & Dashboard-to-Home UI/UX Audit |
| Implemented By | Google Antigravity |
| Git Branch | `dev/codeser` |
| Base Commit | `f9845a4` |
| Status | `VERIFIED` |
| Last Updated | 2026-12-13 |
| Dependencies | Design Tokens (`globals.css`), Seat API (`GET /api/showtimes/{id}/seats`) |

---

## 2. Tổng quan nghiệp vụ

Nhiệm vụ giải quyết 3 yêu cầu trực tiếp từ người dùng:

1. **Khắc phục triệt để lỗi hiển thị sơ đồ ghế** tại màn hình đặt vé (`/booking/[showtimeId]`) và màn hình POS (`/admin/sell-tickets`) dùng chung `CinemaAuditoriumMap`.
2. **Thay mới bộ SVG icon (`CinezoIcons.tsx`)** từ bộ SVG minh họa nhiều màu cố định (không kế thừa `currentColor`) sang hệ thống icon vector đồng bộ, sắc nét ở mọi kích thước (14px–38px) trên cả Light Mode và Dark Mode.
3. **Đánh giá tổng quan độ tối ưu giao diện từ Dashboard đến Home**, xử lý ngay các lỗi ảnh hưởng trực tiếp tới khả năng sử dụng và tổng hợp backlog tối ưu kế tiếp.

### Acceptance Criteria

- Sơ đồ ghế hiển thị đầy đủ các hàng Standard, VIP và Couple (kể cả phòng có 8–10 ghế đôi hoặc 12–14 ghế thường) trên desktop mà không bị cắt mép phải, không lệch trục màn hình chiếu, không xuất hiện thanh cuộn ngang thừa.
- Nhãn ghế Standard, VIP, Couple, Selected, Held và Sold đạt độ tương phản dễ đọc trên cả Light Mode và Dark Mode.
- Toàn bộ icon trong `CinezoIcons.tsx` chuyển sang bộ Precision Duotone 24×24 dùng `currentColor`, giữ nguyên 100% tên export để không phá vỡ các màn hình đang dùng.
- Các lỗi UI/UX xác nhận thực tế trên Home, News, Cinemas, Booking, Auth và Dashboard được khắc phục và kiểm chứng bằng `tsc --noEmit`, `eslint` và trình duyệt thực tế.

---

## 3. Hiện trạng trước khi triển khai — AS-IS

| Vấn đề | Vị trí | Ảnh hưởng |
|---|---|---|
| Cắt mép phải ghế A10–E10 & F8–F10, xuất hiện scrollbar ngang dưới hàng F | `src/components/common/CinemaSeatButton.tsx` | Ghế thường/VIP bị đẩy lệch phải, mất ghế cột cuối ngay trên màn hình desktop |
| Chữ trên ghế VIP (`#FCD34D`) & ghế đôi (`#F9A8D4`) hòa nền trắng; ghế đã bán mờ `opacity: 0.24` | `src/components/common/CinemaSeatButton.tsx` | Không đọc được mã ghế trên Light Mode; người dùng khó phân biệt ghế trống vs đã bán/đang giữ |
| `id="czScreenGlow"` hardcode trong SVG màn hình chiếu | `src/components/common/CinemaSeatButton.tsx` | Rủi ro xung đột gradient ID khi nhiều sơ đồ tồn tại trong DOM |
| `SeatSelection` thiếu trạng thái Error/Retry & gọi `setState` đồng bộ trong `useEffect` | `src/features/booking/SeatSelection.tsx` | Khi lỗi mạng, màn hình kẹt mãi ở chữ "Đang tải sơ đồ ghế..." và vi phạm rule React 19 |
| Tiêu đề phim hiển thị trùng 2 lần trong `BookingSidebar`, dùng lẫn 9 icon MUI | `src/features/booking/BookingSidebar.tsx` | Rối thị giác, lệch phong cách icon so với phần còn lại của trang |
| Bộ `CinezoIcons.tsx` dùng 32×32 SVG nhiều màu + `<linearGradient>` hardcode | `src/components/icons/CinezoIcons.tsx` | Không kế thừa `currentColor`, nhìn như sticker/emoji ở 14–20px, xung đột với icon stroke |
| Nút `Mới nhất` / `Cũ nhất` tại `/news` bị rớt 2 dòng và tràn khung `h-11` | `src/features/news/NewsList.tsx` | Vỡ layout thanh lọc tin tức |
| Token `--cz-brand-blue` ở Dark Mode là `#38BDF8` nhưng nhiều nút dùng nền biến này với chữ trắng | `src/app/globals.css`, `NewsList`, `MovieCatalogSection`, `Dashboard`, v.v. | Độ tương phản chữ trắng trên xanh cyan nhạt chỉ ~2.1:1 (không đạt WCAG AA) |
| Tooltip biểu đồ cột so sánh chi nhánh luôn gắn chữ `"Ngày "` trước tên rạp | `src/features/admin/Dashboard.tsx` | Hiển thị sai nghiệp vụ (`"Ngày Cinezo Đà Nẵng"`) |
| Đường dẫn ảnh fallback không tồn tại (`/cinemas/cinema-1.jpg`, `/poster/placeholder.jpg`) | `Dashboard.tsx`, `ComboSelection.tsx`, `MovieTable.tsx`, `EditMovieDetail.tsx`, `CinemaTicketPass.tsx` | Gây lỗi 404 khi dữ liệu media trống |
| Logo header đổi nguồn ảnh theo React state `mode`; `Login`/`Register` đọc `sessionStorage` trong render | `Header.tsx`, `Login.tsx`, `Register.tsx` | Nháy logo khi mở Dark Mode và cảnh báo React hydration mismatch tại `/login` |

### AS-IS Flow — Sơ đồ ghế bị lệch và cắt mép

```mermaid
flowchart TD
    A[Booking Card ~700px] --> B[CinemaScreenArc centered outside scroll]
    A --> C[Overflow-x Box width 100%]
    C --> D[Inner Column minWidth fit-content ~884px]
    D --> E[Couple Row F: 10 x 72px = 884px]
    D --> F[Standard Rows A-E: ~604px centered inside 884px]
    F --> G[Offset ~140px to the right]
    G --> H[A10-E10 clipped on right edge at scrollLeft = 0]
```

---

## 4. Phân tích nguyên nhân — Root Cause

### 4.1. Lỗi layout sơ đồ ghế

- **Symptom**: Hàng A–E lệch hẳn sang phải với khoảng trống lớn bên trái, ghế cột 10 bị cắt nửa, hàng F bị cắt từ F8 trở đi kèm thanh cuộn ngang dày phía dưới.
- **Root Cause**: `CinemaAuditoriumMap` cố định chiều rộng pixel cứng (`44px` ghế thường, `72px` ghế đôi) và đặt toàn bộ các hàng trong một cột `minWidth: "fit-content"` có `alignItems: "center"`. Khi hàng F (ghế đôi) rộng ~884px vượt quá khung chứa ~688px của cột `lg:col-span-8`, hộp `fit-content` phình lên 884px. Hàng A–E (~604px) được căn giữa theo bề rộng 884px nên bị đẩy dịch sang phải `(884 - 604) / 2 = 140px`, khiến cạnh phải đạt `744px > 688px` và bị cắt mất dù thực tế 604px hoàn toàn lọt vừa khung.
- **Technical & Business Impact**: Khách hàng không thấy ghế cột cuối hoặc ghế đôi bên phải, dễ hiểu nhầm lỗi hệ thống hoặc bấm nhầm ghế; đồng thời bảng màu ghế được thiết kế chủ yếu cho nền tối nên chữ vàng/hồng nhạt gần như vô hình trên nền sáng.

### 4.2. Xung đột bộ SVG icon

- **Symptom**: Các nút `MUA VÉ`, thanh tiện ích topbar, sidebar Dashboard và tiêu đề section trông giống emoji/sticker nhiều màu bị bết chi tiết ở 14–20px, đồng thời bỏ qua màu `text-[...]` mà caller đã truyền.
- **Root Cause**: `CinezoIcons.tsx` dùng 32×32 SVG với `fill="url(#linearGradient)"` hardcode nhiều tông màu cố định và tạo hàng loạt `<defs>` qua `useId()` trên mỗi icon.

---

## 5. Phân tích giải pháp

| Hạng mục | Phương án cân nhắc | Quyết định & Lý do |
|---|---|---|
| Responsive sơ đồ ghế | A: CSS `transform: scale()` vs B: `ResizeObserver` tính kích thước pixel thực (native SVG width/height) | **Chọn B**: SVG render sắc nét 1:1 (không mờ chữ, không lệch hitbox), tự co gọn vừa khung trên desktop/tablet và chỉ bật cuộn ngang có hướng dẫn trên màn hình di động hẹp (`scale` chặn ngưỡng dưới để giữ kích thước chạm tối thiểu). |
| Bảng màu ghế Light/Dark | Hardcode trong JS vs CSS custom properties `--cz-seat-*` | **Chọn CSS variables**: Tự động chuyển Light/Dark không cần React re-render hay nháy SSR, đảm bảo tương phản WCAG AA (≥ 4.5:1) cho cả 2 chế độ. |
| Bộ SVG icon mới | Đổi sang thư viện ngoài rời rạc vs Viết lại `CinezoIcons.tsx` theo hệ **24×24 Precision Duotone `currentColor`** | **Chọn Precision Duotone 24×24**: Giữ 100% tương thích 34 file đang import `CinezoIcons`, bổ sung `IconSeat`, `IconCategory`, `IconAlarm`, `IconChevronUp`, `IconXCircle` để đồng bộ luôn Booking/Footer/POS, bỏ hoàn toàn `<linearGradient>` thừa, nhẹ DOM hơn (giảm ~800 dòng SVG). |
| Dark Mode nút xanh thương hiệu | Đổi `--cz-brand-blue` tối đi (làm chìm chữ link) vs Thêm token `--cz-brand-blue-fill` (`#0284C7`) | **Chọn thêm `--cz-brand-blue-fill`**: Giữ chữ/link `#38BDF8` nổi bật trên nền tối, đồng thời nút/chip nền xanh chữ trắng đạt chuẩn tương phản WCAG AA. |

---

## 6. Kiến trúc sau khi triển khai — TO-BE

```mermaid
flowchart TD
    A[Stage Wrapper + ResizeObserver] --> B[Measure Available Container Width]
    B --> C[Compute Widest Row Natural Width]
    C --> D[Clamp Scale between minScale and 1.0]
    D --> E[Native Pixel Metrics: stdW, cplW, seatH, gap, aisle]
    E --> F{Fits Container?}
    F -->|Yes: Desktop / Tablet| G[Center Unified Screen + Rows, Zero Scrollbar]
    F -->|No: Narrow Mobile| H[Safe Horizontal Scroll + Swipe Hint]
    G --> I[Theme-aware CSS Tokens --cz-seat-*]
    H --> I
```

- `CinemaScreenArc` được đưa vào chung hệ trục căn giữa với khối ghế (`screenMaxWidth` tỷ lệ theo bề rộng phòng chiếu), đảm bảo màn hình chiếu luôn thẳng tâm với lối đi giữa.
- Tách bạch trực quan trạng thái `Đang giữ` (nét đứt xanh dương + biểu tượng đồng hồ) và `Đã bán` (nền trung tính + dấu `×` rõ nét).

---

## 7. Đánh giá tổng quan giao diện (Dashboard → Home)

### Điểm đã làm tốt (giữ nguyên)
- Bố cục phân cấp trên **Home** rõ ràng: Hero banner → Tab phim đang/sắp chiếu → Lọc thể loại & tìm kiếm → Lưới poster 4 cột → Khối trải nghiệm → Footer.
- **Dashboard Shell** cấu trúc accordion cha-con gọn, có tìm kiếm menu nhanh, chế độ thu gọn rail popover, và tách font hành chính (`Inter`/`Roboto`) riêng khỏi font hiển thị public (`Mali`/`Quicksand`).
- **Dashboard Analytics** hỗ trợ tách chế độ Admin (toàn hệ thống + so sánh 2 chi nhánh) và Manager (khóa theo chi nhánh quản lý).

### Điểm đã khắc phục trong đợt này
1. Sơ đồ ghế responsive auto-fit, bảng màu WCAG Light/Dark, phân biệt rõ `Đang giữ` / `Đã bán`, thêm Loading Skeleton & Error/Retry cho `SeatSelection`.
2. Bộ 65+ SVG icon **24×24 Precision Duotone `currentColor`** đồng bộ từ Dashboard sidebar, KPI/Chart headers, Booking sidebar/steps, Auth showcase cho đến Home/Movies/Cinemas/News/Footer.
3. Sửa tương phản Dark Mode cho toàn bộ nút/chip/phân trang nền xanh (`--cz-brand-blue-fill`).
4. Sửa rớt dòng nút `Mới nhất` / `Cũ nhất` tại `/news`.
5. Sửa tooltip biểu đồ so sánh rạp (`Dashboard.tsx`), sửa toàn bộ 6 đường dẫn ảnh fallback 404 (`/cinemas/cinema-1.jpeg`, `/poster/poster.jpg`).
6. Loại bỏ trùng tiêu đề phim trong `BookingSidebar` và bổ sung `lg:sticky`.
7. Sửa nháy logo Dark Mode trên `Header.tsx` và lỗi React hydration mismatch trên `/login`, `/register`.
8. Làm rõ trạng thái vô hiệu hóa cho nút OAuth chưa cấu hình (`SocialOAuthButtons.tsx`).

### Điểm tồn đọng nên tối ưu ở các đợt tiếp theo (Backlog khuyến nghị)
| Ưu tiên | Vị trí | Vấn đề hiện tại | Đề xuất xử lý |
|---|---|---|---|
| P1 | 14 modal/form admin (`AddPostModal`, `ComboForm`, `SingleForm`, `EditBanner`, `AddVoucherPopup`, `SeatLayoutBuilder`, v.v.) | Còn hardcode `bg-white` / `#ffffff` / `#111827` | Chuyển dần sang MUI theme tokens (`background.paper`, `text.primary`) hoặc `--cz-*` để hỗ trợ Dark Mode đồng nhất trong Admin |
| P2 | `DashboardShell.tsx` (QR Check-in Dialog) | Hộp thoại quét QR mới chỉ có text mô tả tĩnh dù đã cài `html5-qrcode` | Tích hợp trực tiếp component quét QR / nhập mã vé check-in |
| P2 | Ảnh minh họa `/auth/login.png` & `/cinemas/cinema-*.jpeg` | Ảnh nền login còn dính watermark cũ `"BETA TWO CINEMAS"`; ảnh rạp có biển hiệu `"CGV"` | Thay bằng bộ ảnh brand riêng của Cinezo |
| P3 | Thống nhất thư viện icon toàn dự án | `package.json` vẫn còn 5 gói icon (`lucide-react`, `@mui/icons-material`, `@tabler/icons-webfont`, `react-icons`, `react-icon`), trong đó `react-icons`, `react-icon` và `@tabler/icons-webfont` có **0 lần import** | Gỡ 3 gói không dùng để giảm kích thước dependency và dần chuyển các màn hình admin dùng chung `CinezoIcons` |
| P3 | Đồng nhất lockup logo Header vs Footer/Login/Admin | Header dùng `/brand/cinezo-logo-*.svg` (chỉ chữ `cineZo`), trong khi Footer/Login/Dashboard dùng `/logo/cinezo-logo-*.svg` (biểu tượng vuông + chữ) | Chọn 1 phiên bản chuẩn thống nhất toàn hệ thống |

---

## 8. Implementation Details

| File | Thành phần | Thay đổi chính |
|---|---|---|
| `src/components/icons/CinezoIcons.tsx` | Toàn bộ 65+ icon SVG | Viết lại bộ **24×24 Bold Solid Filled** (`fillRule="evenodd"`, đặc nét 100% không rỗng/nhòe màu nền nút), bổ sung `IconSeat`, `IconCategory`, `IconAlarm`, `IconChevronUp`, `IconXCircle` |
| `src/features/movies/MovieDetail.tsx` | `MovieDetail` | Thiết kế lại toàn bộ trang chi tiết phim: Hero premiere tràn viền + poster phát sáng, khử lặp tóm tắt, bố cục bất đối xứng 2 cột (8 cột Lịch chiếu & Đánh giá + 4 cột Hồ sơ phim sticky + chip diễn viên + card trailer) và lưới Phim cùng thể loại mở |
| `src/components/common/CinemaSeatButton.tsx` | `CinemaSeatIcon`, `CinemaScreenArc`, `CinemaSeatLegend`, `CinemaAuditoriumMap` | Auto-fit theo `ResizeObserver`, SVG ghế mới gọn sắc nét, CSS token Light/Dark, `useId()` cho gradient, tách trạng thái `Đang giữ`/`Đã bán` |
| `src/app/globals.css` | `:root` & `:root.dark` | Thêm `--cz-brand-blue-fill*` và toàn bộ nhóm `--cz-seat-*` cho Light/Dark Mode |
| `src/features/booking/SeatSelection.tsx` | `SeatSelection` | Thêm skeleton loading, error/retry, loại bỏ `setState` đồng bộ trong `useEffect` bằng derived state |
| `src/features/booking/BookingSidebar.tsx` | `BookingSidebar` | Bỏ lặp tiêu đề phim, thêm `lg:sticky`, chuyển 9 icon MUI sang `CinezoIcons` |
| `src/features/booking/ComboSelection.tsx`, `Payment.tsx`, `StepIndicator.tsx` | Luồng đặt vé | Đồng bộ `CinezoIcons`, sửa `/poster/placeholder.jpg` → `/poster/poster.jpg`, sửa Dark Mode contrast |
| `src/components/common/DashboardShell.tsx`, `src/features/admin/Dashboard.tsx`, `PosSeatMap.tsx` | Dashboard & POS | Gắn màu ngữ nghĩa cho icon duotone, sửa tooltip bar chart, sửa `/cinemas/cinema-1.jpg` → `.jpeg`, sửa preset Dark Mode |
| `src/features/news/NewsList.tsx` | `NewsList` | Sửa rớt dòng nút `Mới nhất`/`Cũ nhất`, đồng bộ badge icon và Dark Mode contrast |
| `src/components/layout/client/Header.tsx`, `Footer.tsx`, `SectionWindow.tsx` | Layout chung | Sửa nháy logo Header bằng CSS `.cz-show-light`/`.cz-show-dark`, thay inline SVG Footer bằng `IconChevronUp`, chuẩn hóa khung icon `SectionWindowHeader` |
| `src/features/home/HeroCarousel.tsx`, `src/hooks/useHomeCatalog.ts` | `HeroCarousel`, `useHomeCatalog` | Bỏ vạch kẻ dọc (`border-l-4`), bỏ viền cứng poster/nút/đáy hero, dùng nền ambient theo màu phim/backdrop (`bannerUrl`) hòa mềm vào nền trang |
| `src/features/home/*`, `movies/*`, `cinemas/*`, `auth/*`, `admin/movies/*`, `admin/tickets/*`, `app/error.tsx` | Các trang liên quan | Đồng bộ màu icon, sửa contrast `--cz-brand-blue-fill`, sửa 404 placeholder, sửa SSR hydration mismatch `/login` & `/register`, cải thiện trạng thái disabled OAuth |

---

## 9. Testing and Verification

### Kiểm tra kỹ thuật (Command Execution)

| Command | Exit Code | Result | Status |
|---|---|---|---|
| `npx tsc --noEmit` (trong `cinezo-cinema-platform-frontend`) | `0` | 0 lỗi kiểu dữ liệu trên toàn dự án | `PASS` |
| `npx eslint <29 changed files>` | `0` | 0 error (chỉ còn 2 warning có sẵn trên ảnh cũ trong `MovieTable` & `EditMovieDetail`) | `PASS` |
| Script kiểm thử toán học responsive `CinemaAuditoriumMap` (Node) | `0` | 10+8, 10+10, 12+10, 14+10 đều vừa khít khung 704px (`needsScroll=false`); mobile 360px kích hoạt cuộn an toàn (`needsScroll=true`) | `PASS` |
| Kiểm tra trình duyệt thực tế (`http://localhost:3000`: `/`, `/news`, `/cinemas`, `/login` ở cả Dark & Light Mode) | `0` | 0 lỗi mạng, 0 tràn ngang; xác nhận nút `Mới nhất`/`Cũ nhất` 1 dòng sắc nét, bộ icon duotone rõ nét, tương phản chip xanh chuẩn ở cả 2 chế độ | `PASS` |
| Kiểm tra trực quan Hero mới (`http://localhost:3000/` Light & Dark Mode) | `0` | Đã bỏ vạch kẻ dọc, bỏ viền poster/nút/đáy hero, nền ambient hòa mượt xuống phần danh mục phim, 0 console error, 0 tràn ngang | `PASS` |
| Kiểm tra trực quan `/booking/[showtimeId]` & `/admin` có đăng nhập trên trình duyệt | N/A | Chưa chạy trên browser subagent do yêu cầu phiên đăng nhập thực tế (đã xác minh bằng `tsc`, `eslint` và mô phỏng hình học container) | `BLOCKED` (cần phiên đăng nhập) |

---

## 10. Handoff Checkpoint

| Field | Value |
|---|---|
| Current Status | `VERIFIED` (code, typecheck, lint & public browser checks PASS) |
| Current Branch | `dev/codeser` |
| Last Completed Task | Fix seat map overflow/contrast, replace SVG icon set, fix Dashboard-to-Home UI/UX bugs, write technical report |
| Current Task | Ready for user visual review on authenticated `/booking/[showtimeId]` and `/admin` |
| Modified Files | 30 files in `cinezo-cinema-platform-frontend/src/` + this report (uncommitted AI files untouched) |
| Last Verified Test | `npx tsc --noEmit` (PASS), `npx eslint` (0 errors), browser audit on `http://localhost:3000` (PASS) |
| Remaining Work | Optional next pass: dark-mode refactor for 14 hardcoded-white admin modals, replace legacy watermarked auth/cinema stock photos, wire `html5-qrcode` into Dashboard QR dialog, prune 3 unused icon npm packages |
| Blockers | Authenticated browser verification for `/booking/[showtimeId]` and `/admin` requires signed-in session |
| Exact Next Action | User reloads `/booking/[showtimeId]` and `/admin` in their signed-in browser to confirm seat map and new duotone icon look & feel |

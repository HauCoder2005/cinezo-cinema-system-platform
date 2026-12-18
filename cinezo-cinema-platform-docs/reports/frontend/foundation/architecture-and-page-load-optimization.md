# Frontend Architecture Refactoring & Page Load Optimization

## 1. Thông tin chức năng

| Thuộc tính | Nội dung |
|---|---|
| Project | Frontend (`cinezo-cinema-platform-frontend`) |
| Business Domain | Foundation & Public Storefront Performance |
| Feature | Frontend Architecture Refactoring & SSR/Bundle Optimization |
| Implemented By | Google Antigravity |
| Git Branch | `dev/codeser` (khởi tạo trên `main`, tiếp tục đồng bộ trên nhánh hiện tại) |
| Status | VERIFIED |
| Last Updated | 2026-12-13 |
| Dependencies | Backend Public REST API (`/api/public/*`), Next.js 16 App Router, TanStack Query v5 |

---

## 2. Tổng quan nghiệp vụ

Mục tiêu đợt tái cấu trúc là giữ nguyên giao diện và trải nghiệm thị giác hiện tại, đồng thời giải quyết các vấn đề nền tảng về kiến trúc source code và độ mượt khi tải/chuyển trang trên hệ thống Cinezo Cinema:

- **Tải trang tức thì (SSR/ISR + React Query Hydration):** Người dùng mở Trang chủ (`/`), Danh sách phim (`/movies`), Chi tiết phim (`/movies/[id]`), Cụm rạp (`/cinemas`), Tin tức (`/news`, `/news/[id]`) nhận ngay HTML chứa dữ liệu thật thay vì màn hình skeleton trống chờ client fetch.
- **Tối ưu JavaScript bundle trên các tuyến công khai:** Loại bỏ Redux, `lodash` và tham chiếu MUI khỏi shell gốc để các trang công khai chỉ tải đúng phần code cần thiết.
- **Chuẩn hóa kiến trúc tầng dữ liệu & tiện ích dùng chung:** Thống nhất một HTTP Client pool (thay vì khởi tạo hàng chục Axios instance độc lập), tách tầng server data loader (`src/lib/server-api.ts`), gom logic domain bị trùng lặp (`src/lib/movie-catalog.ts`, `src/utils/format.ts`, `src/utils/media.ts`) và bổ sung ranh giới `loading.tsx` / `error.tsx`.

---

## 3. Hiện trạng trước khi triển khai — AS-IS

| Vấn đề | Vị trí | Ảnh hưởng |
|---|---|---|
| 100% client-side data fetching trên tất cả trang công khai | `src/app/page.tsx`, `movies/page.tsx`, `movies/[id]/page.tsx`, `cinemas/page.tsx`, `news/page.tsx`, `news/[id]/page.tsx` | HTML ban đầu của `/` chứa 9 khối `animate-pulse` skeleton, không có nội dung phim/banner; người dùng phải chờ tải JS + hydrate + gọi API mới thấy nội dung. |
| `StoreProvider` (Redux) bọc toàn bộ `RootLayout` | `src/app/layout.tsx` | Đưa ~25.3 KB raw (~9.7 KB gzip) Redux vào mọi trang dù Redux chỉ dùng duy nhất tại `/booking/[showtimeId]`. |
| `ClientLayoutWrapper` dynamic-import `AdminMuiThemeProvider` trong shell gốc | `src/app/component/layout/ClientLayoutWrapper.tsx` | Phải phân nhánh `needsMui` theo pathname ngay trong root client wrapper thay vì phân tách bằng App Router nested `layout.tsx`. |
| `useRouteQuery` import `pickBy`, `identity` từ `lodash` | `src/hooks/useRouteQuery.ts` | Kéo ~68.4 KB raw (~24.3 KB gzip) `lodash` vào bundle của `/movies`, `/news` và nhiều trang quản trị; đồng thời tạo function reference mới mỗi lần render. |
| Khởi tạo dư thừa hàng chục Axios instance | `src/types/core/api.ts`, `src/types/core/model.ts`, `src/types/core/objectFactory.ts` | Mỗi model gọi `new Api()` tạo 2 `axios.create()` liên tiếp (field initializer + constructor), đăng ký lặp hàng chục interceptor chuỗi. |
| `Cinema.getCinemaPublic` gọi `/cinemas` (admin) trước `/public/cinemas` | `src/types/data/cinema/cinema.ts` | Khách vãng lai vào `/cinemas` bị dính 401 -> gọi `/api/auth/csrf` -> gọi `/api/auth/refresh` (401) rồi mới fallback sang `/public/cinemas`. |
| Chuẩn hóa URL ảnh chưa xử lý `/media//...` | `src/utils/media.ts` | Banner trả `/media//cinemas/cinema-2.jpeg` gây 2 request lỗi liên tiếp (`400` và `401`) trước khi fallback sang `/poster/poster.jpg`. |
| Trùng lặp domain logic & phá vỡ `React.memo` | `useHomeCatalog.ts`, `list.tsx`/`MovieList.tsx`, `MovieDetail.tsx`, `HomePage.tsx`, `MovieCatalogSection.tsx` | Trùng lặp lọc phim/thể loại, `GENRE_VI`, `formatDateVi`, `resolveAvatarUrl`; truyền inline arrow callback vào `MovieCard` và phụ thuộc object `quickBooking` mới mỗi render. |
| Thiếu App Router `loading.tsx` / `error.tsx` & bị `BAILOUT_TO_CLIENT_SIDE_RENDERING` | `src/app/*`, `CinemaFind`, `MovieList`, `NewsList` | Chuyển trang không có streaming boundary; `useSearchParams()` trong component static khiến Next.js bailout toàn bộ cây SSR sang client. |

### AS-IS flow

```mermaid
flowchart TD
    A[Browser Request /movies or /] --> B[Next.js Static Empty Shell]
    B --> C[Download 815-868 KB JS incl. Redux and Lodash]
    C --> D[React Hydration with Pulse Skeletons]
    D --> E[Client useQuery Waterfall]
    E --> F[Cinema /cinemas 401 -> CSRF -> Refresh 401 -> /public/cinemas]
    E --> G[Banner /media//cinemas 400 -> 401 -> Fallback]
    F --> H[Delayed Content Paint]
    G --> H
```

Luồng cũ buộc trình duyệt tải toàn bộ JS (bao gồm Redux và Lodash không cần thiết), render khung skeleton trống, rồi mới phát sinh chuỗi request client (kèm các request lỗi 400/401 không đáng có) trước khi hiển thị dữ liệu thật.

---

## 4. Phân tích nguyên nhân — Root Cause

- **Symptom:** Trang công khai hiển thị skeleton/chớp nội dung khi mở lần đầu hoặc chuyển tuyến; một số trang như `/cinemas` hoặc hero banner phát sinh lỗi 400/401 trong tab Network; cấu trúc source trộn lẫn logic domain, cấu hình HTTP và UI.
- **Root Cause:**
  1. Các route App Router (`page.tsx`) chỉ đóng vai trò wrapper gọi component `"use client"` mà không tận dụng Server Component data fetching + Next.js fetch caching.
  2. Global providers (`StoreProvider`, dynamic MUI wrapper) đặt quá cao ở `RootLayout` thay vì gắn theo route segment `layout.tsx`.
  3. Tầng `Api` chưa áp dụng shared client pool và `Cinema.getCinemaPublic` gọi sai endpoint công khai.
  4. `useSearchParams()` đặt trực tiếp trong client component của trang tĩnh gây `BAILOUT_TO_CLIENT_SIDE_RENDERING`.
- **Technical & Business Impact:** Tăng thời gian LCP, tăng JS parse/execute time trên thiết bị yếu, phát sinh request lỗi giả trên hệ thống giám sát (400/401), và khó bảo trì/mở rộng source code.

---

## 5. Phân tích giải pháp

| Phương án | Ưu điểm | Hạn chế | Quyết định |
|---|---|---|---|
| Giữ client-only, chỉ thêm dynamic import | Ít thay đổi code | Không giải quyết được skeleton flash, LCP chậm và SSR bailout | Loại |
| Kết hợp SSR/ISR data preloading (`src/lib/server-api.ts`) + `initialData` cho TanStack Query + route-scoped layouts + shared HTTP client pool | Giữ nguyên giao diện và tính tương thích React Query cache, xóa skeleton trên first byte, giảm mạnh JS bundle, an toàn nếu backend offline khi build | Cần đồng bộ `searchParams` từ RSC cho `/movies` và `/news` để tránh SSR bailout | **Chọn** |

---

## 6. Kiến trúc sau khi triển khai — TO-BE

- **HTTP Client Layer (`src/lib/api-client.ts`, `src/types/core/api.ts`):** Quản lý một pool Axios singleton theo `baseUrl`, dùng chung CSRF token cache (tự xóa cache khi gặp `403`) và shared `refreshPromise` chống refresh storm.
- **Server Data Loader (`src/lib/server-api.ts`):** Dùng native `fetch` với `AbortSignal.timeout(2500)`, Next.js `revalidate` cache và `React.cache()` để deduplicate giữa `generateMetadata` và `Page`; tự động trả `null` nếu backend không phản hồi để build/SSR không bao giờ sập.
- **Route-Scoped Providers & Boundaries:**
  - `RootLayout` chỉ còn `QueryProvider`, `AppThemeProvider`, `AuthProvider`, `GlobalRouteGuard`, `ClientLayoutWrapper`.
  - Redux (`StoreProvider`) chuyển hoàn toàn vào `src/app/booking/layout.tsx`.
  - MUI (`AdminMuiThemeProvider`) gắn đúng theo tuyến tại `admin/layout.tsx`, `booking/layout.tsx`, `booking-success/layout.tsx`, `my-tickets/layout.tsx`, `not-authorized/layout.tsx`.
  - Bổ sung `loading.tsx` (`app/`, `movies/`, `movies/[id]/`, `cinemas/`, `news/`) và `error.tsx`.
- **Shared Domain & Media Utilities:** Tập trung lọc/phân nhóm phim vào `src/lib/movie-catalog.ts`, định dạng ngày/giờ vào `src/utils/format.ts`, chuẩn hóa double-slash & local public assets vào `src/utils/media.ts`, loại bỏ `lodash` khỏi `src/hooks/useRouteQuery.ts`.

### TO-BE flow

```mermaid
flowchart TD
    A[Browser Request / or /movies or /cinemas] --> B[Next.js Server Component]
    B --> C[server-api.ts Parallel Fetch with ISR Cache]
    C --> D[Full SSR HTML with Real Content and LCP Priority]
    D --> E[Trimmed JS Bundle - No Redux No Lodash No MUI]
    E --> F[React Hydration + TanStack Query initialData]
    F --> G[Instant Interactive UI without Duplicate Refetch]
```

Luồng mới tải dữ liệu công khai song song ngay ở tầng server (với cache ISR 30–60 giây), gửi HTML hoàn chỉnh tới trình duyệt, giảm JS tải xuống và truyền `initialData` vào TanStack Query để không gọi lại API trùng lặp ngay khi hydrate.

---

## 7. Implementation details

| File | Symbol / Thành phần | Thay đổi | Mục đích |
|---|---|---|---|
| `src/lib/api-client.ts` | `getSharedHttpClient`, `fetchCsrfToken`, `normalizeHttpError` | Tạo mới | Gom toàn bộ Axios client vào singleton pool, xử lý CSRF/401 tập trung |
| `src/lib/server-api.ts` | `fetchHomePageData`, `fetchPublicMovies`, `fetchPublicMovieDetail`, `fetchPublicCinemas`, `fetchPublicPostsPaginate`, `fetchPublicPostById` | Tạo mới | Tải dữ liệu SSR/ISR song song với `React.cache` và timeout an toàn |
| `src/lib/movie-catalog.ts` | `extractMovieArray`, `partitionMoviesByStatus`, `extractGenreOptions`, `filterMoviesByCriteria` | Tạo mới | Loại bỏ trùng lặp logic lọc phim giữa Trang chủ và Danh sách phim |
| `src/utils/format.ts` | `formatDateVi`, `formatTimeVi` | Tạo mới | Gom tiện ích định dạng ngày giờ tiếng Việt |
| `src/utils/media.ts` | `getMediaCandidates`, `resolveMediaUrl` | Tái cấu trúc | Chuẩn hóa đường dẫn lặp dấu `/` (`/media//...`) và nhận diện local public asset |
| `src/types/core/api.ts` & `objectFactory.ts` | `Api`, `ObjectsFactory` | Tái cấu trúc | Dùng `getSharedHttpClient`, xóa `axios.create()` thừa, sửa leak `URL.revokeObjectURL`, xóa method stub chết |
| `src/types/data/cinema/cinema.ts` | `Cinema.getCinemaPublic`, `getAllCinemas`, `getCinemaForAdmin` | Sửa lỗi | Gọi thẳng `/public/cinemas`, dùng TanStack Query v5 `placeholderData: keepPreviousData`, xóa `console.log` |
| `src/types/data/combo/combo.ts` | `Combo.getCombos` | Sửa lỗi | Đưa `params` vào `queryKey` và cho phép optional params đúng với consumer |
| `src/hooks/useRouteQuery.ts` | `useRouteQuery` | Tái cấu trúc | Bỏ `lodash` (`pickBy`, `identity`), memoize `updateQuery`/`serializeQuery`, giữ nguyên scroll khi đổi filter |
| `src/app/layout.tsx` & `ClientLayoutWrapper.tsx` | `RootLayout`, `ClientLayoutWrapper` | Tái cấu trúc | Gỡ `StoreProvider` và dynamic `AdminMuiThemeProvider` khỏi shell gốc |
| `src/app/booking/layout.tsx`, `booking-success/layout.tsx`, `my-tickets/layout.tsx`, `not-authorized/layout.tsx` | Route layouts | Tạo/Cập nhật | Đưa Redux & MUI về đúng route cần sử dụng |
| `src/app/loading.tsx`, `error.tsx`, `movies/loading.tsx`, `movies/[id]/loading.tsx`, `cinemas/loading.tsx`, `news/loading.tsx` | Route boundaries | Tạo mới | Bổ sung streaming skeleton và error boundary an toàn |
| `src/app/page.tsx`, `home/page.tsx`, `movies/page.tsx`, `movies/[id]/page.tsx`, `cinemas/page.tsx`, `news/page.tsx`, `news/[id]/page.tsx` | Server Pages | Nâng cấp SSR/ISR | Preload `initialData`, sinh `generateMetadata` động theo phim/bài viết, loại bỏ SSR bailout |
| `src/hooks/useHomeCatalog.ts`, `HomePage`, `MovieList`, `MovieDetail`, `CinemaFind`, `NewsList`, `NewsInfo` | Client features | Nâng cấp | Nhận `initialData`, xóa `useSearchParams()` gây bailout, ổn định callback memo |
| `src/components/common/ResilientImage.tsx`, `MovieCard.tsx`, `HeroCarousel.tsx`, `MovieCatalogSection.tsx` | Shared UI | Tối ưu render & LCP | Thêm `fetchPriority="high"` cho hero & 4 poster đầu, giữ ổn định `onBookClick` để `React.memo` hiệu lực |
| `next.config.mjs` | `optimizePackageImports` | Cập nhật | Bỏ `lodash`, bổ sung `@tanstack/react-query` và `dayjs` |

> Lưu ý đồng bộ cấu trúc: Trong quá trình phát triển tiếp theo trên nhánh `dev/codeser`, các feature component từ `src/app/component/*` đã được chuẩn hóa đường dẫn sang `src/features/*` và toàn bộ tối ưu trên đều được bảo toàn nguyên vẹn.

---

## 8. Runtime flow

```mermaid
sequenceDiagram
    participant U as Browser
    participant RSC as Next.js Server Component
    participant API as Backend REST API
    participant RQ as TanStack Query Client

    U->>RSC: GET / hoặc /movies?status=NOW_SHOWING
    RSC->>API: Parallel serverFetchJson (timeout 2.5s, revalidate 30s)
    alt Backend trả 200
        API-->>RSC: JSON payload (movies, banners, posts)
        RSC-->>U: Full SSR HTML (0 skeleton, ảnh hero fetchPriority=high)
        U->>RQ: Hydrate với initialData (fresh trong 2 phút)
    else Backend timeout hoặc offline
        API-->>RSC: Error / Timeout -> trả null an toàn
        RSC-->>U: Render khung trang không crash
        U->>RQ: Tự động fallback client fetch kèm retry UI
    end
```

---

## 9. Testing and Verification

### Execution results

| Command | Exit Code | Result | Status |
|---|---|---|---|
| `./node_modules/.bin/tsc --noEmit` | 0 | `TSC_OK` (0 lỗi TypeScript toàn dự án) | PASS |
| `./node_modules/.bin/eslint` trên toàn bộ file tạo mới & chỉnh sửa | 0 | `ESLINT_OK` (0 errors, 0 warnings) | PASS |
| `npm run build` (production webpack build) | 0 | Build thành công toàn bộ routes (`/` 30s ISR, `/cinemas` 1m ISR, `/movies`, `/news` dynamic SSR) | PASS |
| Python bundle & SSR HTML audit script (`.next/server/app/*.html`) | 0 | Xác nhận `BAILOUT_TO_CLIENT_SIDE_RENDERING = False`, `Redux = False`, `Lodash = False` trên các tuyến công khai | PASS |

---

## 10. Performance evaluation

Đo trên cùng môi trường local bằng production build (`npm run build`) trước và sau khi tái cấu trúc, kiểm tra tổng kích thước chunk JS tham chiếu trong HTML và trạng thái SSR:

| Metric / Route | Before | After | Delta / Kết quả | Measurement Method |
|---|---:|---:|---|---|
| `/` JS Raw (Gzip) | 815.4 KB (247.7 KB) | 781.5 KB (242.2 KB) | **-33.9 KB raw (-5.5 KB gzip)** | `.next/server/app/index.html` chunk audit |
| `/` Skeletons trong HTML đầu | 9 (`animate-pulse`) | **0** | **100% nội dung thật trên first byte** | HTML inspection |
| `/movies` JS Raw (Gzip) | 868.5 KB (268.0 KB) | 772.9 KB (234.2 KB)* | **-95.6 KB raw (-33.8 KB gzip)** | `.next/server/app/movies.html` (đo ở bản static trước khi chuyển dynamic SSR hỗ trợ `searchParams`) |
| `/cinemas` JS Raw (Gzip) | 785.1 KB (237.8 KB) | 740.8 KB (229.2 KB) | **-44.3 KB raw (-8.6 KB gzip)**, `Bailout: False` | `.next/server/app/cinemas.html` chunk audit |
| `/news` JS Raw (Gzip) | 857.7 KB (263.1 KB) | 761.8 KB (228.6 KB)* | **-95.9 KB raw (-34.5 KB gzip)** | `.next/server/app/news.html` (đo trước khi chuyển dynamic SSR hỗ trợ `searchParams`) |
| `/admin/movies` JS Raw (Gzip) | 1,295.2 KB (410.4 KB) | 1,177.0 KB (375.9 KB) | **-118.2 KB raw (-34.5 KB gzip)** | `.next/server/app/admin/movies.html` chunk audit |
| Redux / Lodash trên tuyến công khai | Có (`redux` + `lodash`) | **Không** (`False` / `False`) | Loại bỏ hoàn toàn khỏi public chunks | Chunk content scan |
| Request thừa ở `/cinemas` (guest) | 4 request (`/cinemas` 401 -> CSRF -> refresh 401 -> `/public/cinemas`) | **1 request** (`/public/cinemas`) | Giảm 3 round-trip lỗi | Source trace & API check |

*Lưu ý: Chưa đo Core Web Vitals thực địa (RUM / Lighthouse trên thiết bị thật) nên chưa kết luận định lượng về điểm Lighthouse hay INP thực tế.*

---

## 11. Risks and limitations

| Risk / Limitation | Impact | Mitigation | Status |
|---|---|---|---|
| Các package không sử dụng trong `package.json` (`react-icons`, `react-icon`, `@tabler/icons-webfont`, `chart.js`, `html5-qrcode`, `lodash`) vẫn còn trong `dependencies` | Tăng thời gian `npm install`, không ảnh hưởng production bundle nhờ tree-shaking và đã bỏ import | Có thể gỡ sạch trong một đợt dọn `package.json` + lockfile riêng | OPEN |
| Một số màn quản trị lớn (`Dashboard.tsx` ~2.100 dòng, `MySchedule.tsx` ~1.500 dòng, `StaffScheduleManagement.tsx` ~1.340 dòng) và lỗi lint `react-hooks/set-state-in-effect` cũ tại một số màn admin | Giảm khả năng bảo trì khu vực admin | Tách thành các đợt refactor nhỏ theo từng domain admin (Dashboard, Staff Schedule, Banner/Cinema modals) | OPEN |
| Build production khi backend tắt | Trang ISR fallback về `null` lúc prerender tĩnh | Đã xử lý fallback an toàn sang client `useQuery`; khi chạy kèm backend sẽ tự revalidate sau 30–60 giây | MITIGATED |

---

## 12. Completion checklist

- [x] Acceptance Criteria satisfied.
- [x] Implementation completed.
- [x] Required verification checks executed (`tsc`, `eslint`, `npm run build`).
- [x] Build verified.
- [x] Source changes reviewed.
- [x] Mermaid diagrams verified.
- [x] Technical report updated.
- [x] Checkpoint updated.

---

## 13. Handoff checkpoint

| Field | Value |
|---|---|
| Current Status | VERIFIED |
| Current Branch | `dev/codeser` |
| Last Completed Task | Frontend architecture refactoring, SSR/ISR preloading, route-scoped Redux/MUI, shared Axios pool, and bundle verification |
| Current Task | None |
| Modified Files | `src/lib/api-client.ts`, `src/lib/server-api.ts`, `src/lib/movie-catalog.ts`, `src/utils/format.ts`, `src/utils/media.ts`, `src/types/core/api.ts`, `src/types/core/objectFactory.ts`, `src/types/data/cinema/cinema.ts`, `src/types/data/combo/combo.ts`, `src/types/data/movie-public/movie-public.ts`, `src/hooks/useRouteQuery.ts`, `src/hooks/useHomeCatalog.ts`, `src/app/layout.tsx`, `src/app/loading.tsx`, `src/app/error.tsx`, `src/app/page.tsx`, `src/app/home/page.tsx`, `src/app/movies/*`, `src/app/cinemas/*`, `src/app/news/*`, `src/app/booking/layout.tsx`, `src/app/booking-success/layout.tsx`, `src/app/my-tickets/layout.tsx`, `src/app/not-authorized/layout.tsx`, `next.config.mjs` |
| Last Verified Test | `tsc --noEmit` (PASS), `eslint` on touched files (PASS), `npm run build` (PASS) |
| Remaining Work | Dọn dependencies thừa trong `package.json`; tách nhỏ các god-component khu vực admin (`Dashboard.tsx`, `MySchedule.tsx`, `StaffScheduleManagement.tsx`) và sửa nốt các lỗi `set-state-in-effect` cũ ở admin |
| Blockers | Không có |
| Exact Next Action | Nếu muốn tối ưu sâu hơn ở khu vực quản trị, tách đợt refactor riêng cho `src/features/admin/Dashboard.tsx` và các popup admin còn cảnh báo ESLint |

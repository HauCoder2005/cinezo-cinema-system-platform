# Kiểm tra authentication và RBAC backend

| Thuộc tính | Giá trị |
|---|---|
| Agent | Codex |
| Branch / base commit | `main` / `cabce09` |
| Ngày | 2026-12-05 |
| Trạng thái | Đã sửa các lỗi xác nhận trong phạm vi; kiểm thử mục tiêu pass |

## Phạm vi và quy tắc

Rà soát đúng các đường đi của JWT cookie, login/refresh, user management, review, lịch chiếu, cinema, movie và alias ghi combo/product. Không quét lại toàn bộ backend. Dùng source và test hiện hành, đối chiếu [business-rule-catalogue](../business-audit/business-rule-catalogue.md) (BR-11: khóa account phải thu hồi quyền ngay) và kiến trúc trong `AGENTS.md` (RBAC và phạm vi rạp). Hệ thống đang dùng JWT stateless; session JDBC trong kiến trúc là mục tiêu, chưa được triển khai.

## Phát hiện và xử lý

| Mức | Bằng chứng source trước sửa | Hậu quả | Xử lý |
|---|---|---|---|
| P0, xác nhận | `AuthService.login/refresh` không kiểm tra `is_active`; `JwtAuthFilter` tạo authority và cinema từ JWT cũ | Account bị khóa hoặc đổi role vẫn dùng quyền cũ đến khi token hết hạn | Login/refresh từ chối account không active; filter tra user hiện hành và chỉ xác thực account active với role hợp lệ |
| P0, xác nhận | `SecurityConfig` cho toàn bộ `/api/public/**` qua; `ComboManageController` có POST/PUT/PATCH/DELETE ở prefix đó, thiếu `@PreAuthorize` trên alias | Request ẩn danh có thể đi tới thao tác thay đổi combo/product | Chỉ GET `/api/public/**` là public; các alias ghi yêu cầu ADMIN/MANAGER; JWT filter không bỏ qua prefix này |
| P0, xác nhận | `MovieReviewClientController` nhận `userId` từ query và `create-comment` được `permitAll` | Gửi review hoặc hỏi điều kiện review dưới ID người khác | Bắt đăng nhập; lấy user ID từ context; `userId` cũ nếu có phải khớp, không khớp trả 403 |
| P1, xác nhận | `/api/users/**` cho STAFF; generic `updateUser` cho MANAGER truyền `roleId/cinemaId`; lock/unlock không kiểm tra rạp; MANAGER chưa có rạp có thể list staff mọi rạp | Leo quyền, truy cập/chỉnh account ngoài rạp | STAFF chỉ dùng `/me` và `/position`; MANAGER chỉ quản lý STAFF cùng rạp, không đổi role/rạp; thiếu rạp thì từ chối |
| P1, xác nhận | `ShowtimeSchedulerAdminService` tin `cinemaId` từ request; cancel chỉ có showtime ID | MANAGER đọc/sửa/hủy suất chiếu rạp khác | Kiểm tra quyền rạp trước truy vấn/ghi; cancel xác nhận showtime thuộc rạp hiện hành |
| P1, xác nhận | `CinemaService` không kiểm tra scope; MANAGER có thể tạo/chỉnh/kích hoạt rạp khác | Thao tác chi nhánh vượt quyền | Tạo rạp chỉ ADMIN; các thao tác trên rạp kiểm tra scope; danh sách quản trị lọc rạp của MANAGER |
| P1, xác nhận | `MovieController` cho STAFF ghi/xóa phim qua `/api/movies/**` | STAFF có quyền thay đổi danh mục phim | Các phương thức ghi yêu cầu ADMIN/MANAGER |
| P0, xác nhận | JWT nằm trong cookie nhưng CSRF bị tắt; login/refresh còn trả access token trong JSON | Trình duyệt gửi cookie trong request ghi từ trang khác; JavaScript có thể đọc token trả về | Bật CSRF cho request ghi, cấp token tại `GET /api/auth/csrf`, frontend gắn header; bỏ access token khỏi JSON |

`UserService.getCustomers` hiện chỉ ADMIN được xem vì customer không gắn `cinema_id` để giới hạn danh sách theo rạp. Cần quy tắc nghiệp vụ và query liên kết booking nếu MANAGER cần chức năng này.

```mermaid
flowchart TD
    A[Request có JWT] --> B[Xác minh chữ ký và hạn token]
    B --> C[Đọc user hiện hành từ DB]
    C --> D{Account active và role hợp lệ?}
    D -->|Không| E[Không xác thực]
    D -->|Có| F[Tạo principal với role và cinema hiện hành]
    F --> G[Kiểm tra quyền route]
    G --> H[Kiểm tra chủ sở hữu hoặc phạm vi rạp tại service]
```

## Kiểm thử

Chạy `JAVA_HOME=/opt/intellij/jbr ./mvnw -q -Dtest=AuthRbacRegressionTest,RbacHttpIntegrationTest,MovieReviewClientControllerCharacterizationTest,MovieControllerCharacterizationTest,CinemaControllerCharacterizationTest,PaymentRouteFilterTest,Phase06CookieAuthIntegrationTest,GlobalExceptionHandlerTest test`: exit 0. Surefire báo **8 suite, 36 test, 0 failure, 0 error**. Sau khi đồng bộ cấu hình cookie CSRF và bỏ access token khỏi JSON, chạy lại `RbacHttpIntegrationTest,Phase06CookieAuthIntegrationTest`: exit 0. Có test filter JWT dùng user mới nhất; account khóa; MANAGER đổi role/rạp và sửa dữ liệu rạp khác; review mạo danh; HTTP 401/403 qua Spring Security filter chain; CSRF cookie và header đúng/sai/thiếu. Test HTTP dùng H2 riêng vì fixture H2 dùng chung của dự án có DDL `@PostConstruct` không chạy lại an toàn trong hai application context.

## Giới hạn và việc tiếp theo

- Mỗi request có JWT nay đọc user từ DB để khóa/đổi quyền có hiệu lực ngay; cần đo chi phí và cân nhắc cơ chế thu hồi/session khi chuyển kiến trúc. Chưa benchmark.
- CSRF dùng double-submit cookie và header. Chỉ hai webhook POST `/api/payment/ipn` và `/api/payment/momo/ipn` được miễn vì provider không có CSRF token; xác thực chữ ký provider vẫn thuộc luồng payment. Chưa chạy E2E trình duyệt với cấu hình domain/cookie production.
- Những module nghiệp vụ ngoài nhóm đã nêu chưa được kiểm tra toàn bộ quyền theo object/chi nhánh. Không xem kết quả này là chứng nhận RBAC toàn hệ thống.
- Chưa chạy E2E trên PostgreSQL hoặc trình duyệt cho thay đổi RBAC. Test repository PostgreSQL của phiên trước không kiểm chứng HTTP security chain.
- Workspace có rất nhiều file backend/docs untracked từ trước. Không commit để tránh gộp thay đổi của phiên khác; cần cô lập Git trước khi tích hợp.

## Cập nhật 2026-12-09: refresh token và lỗi admin tự bị đăng xuất

| Thuộc tính | Giá trị |
|---|---|
| Agent | Claude Code |
| Branch | `fix/backend/booking-principal-ownership` (chưa commit) |
| Trạng thái | IN_PROGRESS: đã sửa frontend, tsc/eslint pass; kiểm tra trình duyệt NOT RUN |
| Phạm vi ghi | Frontend `src/lib/api-client.ts`, `src/contexts/AuthContext.tsx`, được người dùng cho phép trong chat; backend không đổi |

### Hiện trạng backend (AS-IS, không lỗi)

- Refresh token là 32 byte ngẫu nhiên (`SecureRandom`), nằm trong cookie `HttpOnly`, `Path=/api/auth`, `SameSite=Lax`, hạn 7 ngày. Access token JWT nằm trong cookie, hạn 15 phút.
- DB chỉ lưu **hash SHA-256** (`refresh_tokens.token_hash`). Đây là băm chứ không phải mã hóa, và là cách đúng: lộ DB vẫn không dùng được token.
- `RefreshTokenService` xoay vòng token sau mỗi lần refresh (`replaced_by_token_hash`). Dùng lại một token đã bị thu hồi sẽ gọi `revokeAllForUser`.
- Bằng chứng runtime: chuỗi token 20 → 21 → 22 xoay vòng đúng; trong log container `cinezo-backend-1`, cơ chế phát hiện dùng lại token kích hoạt **0 lần**.

### Triệu chứng và nguyên nhân gốc

| Vấn đề | Bằng chứng | Vị trí | Ảnh hưởng |
|---|---|---|---|
| Refresh cũ thất bại làm hỏng phiên vừa đăng nhập | Lúc 03:21:49 UTC đăng nhập (token 18); 03:21:50 có một refresh **không cookie** trả 401; 03:21:54 phải đăng nhập lại (token 19). Trang `/login` lặp lại chuỗi `/users/me` 401 → `/auth/csrf` → `/auth/refresh` 401 khoảng 4 lần mỗi lần tải | `api-client.ts` phát `authRefreshFailed` không điều kiện; `AuthContext` khi nhận sự kiện thì `setUser(null)` | Vừa đăng nhập đã bị đá về `/login` |
| Phiên bị xóa khi `/users/me` lỗi không phải 401 | Lúc 04:41 phải đăng nhập lại dù token 22 còn hạn và chưa bị thu hồi; quanh thời điểm đó backend **không nhận refresh nào** (cả thành công lẫn thất bại), không restart, không lỗi | `verifySession` có `catch { setUser(null) }` cho mọi lỗi | Mạng chập chờn, timeout, 5xx hay dev server reload đều làm mất phiên. Đây là ứng viên số một cho lỗi này, chưa tái hiện trực tiếp |
| Đăng xuất khi refresh lỗi vì bất kỳ lý do gì | Phân tích source | Interceptor coi mọi lỗi (403 CSRF, mạng, 5xx) như refresh thất bại; request gốc khi retry mà lỗi cũng nằm trong khối `catch` này | Lỗi tạm thời cũng thành đăng xuất |
| Refresh không thử lại khi CSRF token cũ bị 403 | Phân tích source | Refresh dùng `axios.post` riêng, không đi qua nhánh retry CSRF | Token CSRF hết hạn trong bộ nhớ làm refresh thất bại |

### Giải pháp (TO-BE)

| Phương án | Ưu điểm | Hạn chế | Quyết định |
|---|---|---|---|
| Chỉ đăng xuất khi refresh trả 401, kèm bộ đếm "auth epoch" tăng sau mỗi lần login/logout để bỏ qua kết quả cũ | Sửa đúng cả hai race; thay đổi nhỏ, chỉ ở client | Cần nhớ bump epoch nếu sau này thêm luồng đăng nhập mới | Chọn |
| Hủy (`AbortController`) mọi request đang chạy khi đăng nhập | Triệt để | Đụng toàn bộ model/query; phức tạp | Không chọn |

Thay đổi cụ thể:

| File | Symbol | Thay đổi |
|---|---|---|
| `src/lib/api-client.ts` | `authEpoch`, `getAuthEpoch`, `bumpAuthEpoch` | Thêm bộ đếm phiên |
| `src/lib/api-client.ts` | `isSessionRejected` | Chỉ coi `status === 401` là phiên bị từ chối |
| `src/lib/api-client.ts` | `refreshSession` / `postRefresh` | Gặp 403 thì lấy CSRF token mới và thử lại refresh một lần |
| `src/lib/api-client.ts` | response interceptor | Chỉ phát `authRefreshFailed` khi refresh trả 401 **và** epoch không đổi từ lúc bắt đầu; request gốc khi retry được đưa ra khỏi `try/catch` của refresh |
| `src/contexts/AuthContext.tsx` | `verifySession` | Bỏ qua kết quả nếu epoch đã đổi; chỉ `setUser(null)` khi lỗi 401 |
| `src/contexts/AuthContext.tsx` | `login`, `logout` | Gọi `bumpAuthEpoch()` sau khi login thành công và khi logout |

```mermaid
sequenceDiagram
    participant UI as AuthContext
    participant AX as api-client interceptor
    participant BE as Backend /api/auth

    UI->>AX: GET /users/me (epoch = e)
    AX-->>AX: 401, start refresh (epochAtStart = e)
    UI->>BE: POST /auth/login
    BE-->>UI: Set-Cookie access + refresh
    UI->>UI: bumpAuthEpoch() -> e+1, setUser(admin)
    AX->>BE: POST /auth/refresh (CSRF; nếu 403 thì lấy token mới, thử lại 1 lần)
    alt Refresh 401 và epochAtStart == epoch hiện tại
        AX->>UI: authRefreshFailed -> setUser(null)
    else Refresh 401 nhưng epoch đã đổi (đã login lại)
        AX-->>AX: Bỏ qua, chỉ reject request cũ
    else Lỗi mạng / 5xx / timeout
        AX-->>UI: Reject lỗi, giữ nguyên user
    else Refresh 200
        BE-->>AX: Cookie mới (token xoay vòng)
        AX->>BE: Gửi lại request gốc
    end
```

Lỗi `authRefreshFailed` hay `/users/me` thuộc một phiên cũ không còn xóa được phiên mới. Chỉ backend trả 401, tức refresh token không còn, sai, đã thu hồi hoặc bị dùng lại, mới kết thúc phiên.

### Kiểm thử

| Test case | Kịch bản | Kỳ vọng | Thực tế | Trạng thái |
|---|---|---|---|---|
| Typecheck frontend | `node_modules/.bin/tsc --noEmit -p .` | Không lỗi | exit 0 | PASS |
| Lint file sửa | `node_modules/.bin/eslint src/lib/api-client.ts src/contexts/AuthContext.tsx` | Không lỗi | exit 0 | PASS |
| Không bị đá ra sau đăng nhập | Đăng nhập admin trong trình duyệt khi trang `/login` đang refresh ẩn danh | Ở lại `/admin` | Chưa chạy: cần người dùng tự đăng nhập | NOT RUN |
| Refresh sau 15 phút | Dùng admin quá hạn access token | Token xoay vòng trong `refresh_tokens`, không bị đăng xuất | Chưa chạy | NOT RUN |
| Backend tạm lỗi | `/users/me` lỗi mạng hoặc 5xx | Giữ phiên | Chưa chạy | NOT RUN |

Frontend chưa có framework unit test cho `api-client`/`AuthContext` nên không thêm test tự động. Không có thay đổi backend nên không chạy lại Maven.

### Rủi ro và việc còn mở

| Rủi ro | Ảnh hưởng | Hướng xử lý | Trạng thái |
|---|---|---|---|
| Nhiều tab refresh cùng lúc: tab chậm gửi token vừa bị xoay vòng, kích hoạt reuse detection và `revokeAllForUser` | Văng ra ở mọi tab | Backend: cho phép một "grace window" ngắn (vài giây) sau khi xoay vòng, trả lại token kế tiếp thay vì thu hồi toàn bộ; cần test đồng thời | Chưa làm; log hiện tại chưa ghi nhận lần nào |
| Lỗi lúc 04:41 chưa tái hiện trực tiếp | Kết luận là suy luận từ log và DB | Kiểm tra trong pane trình duyệt sau khi người dùng đăng nhập | NOT RUN |
| `/auth/refresh` ẩn danh lặp lại khi tải trang | Log WARN nhiễu, request thừa | Frontend có thể bỏ qua refresh khi chưa từng đăng nhập | Chưa làm |

### Handoff checkpoint

| Field | Value |
|---|---|
| Current Status | IN_PROGRESS (code xong, chờ kiểm tra trình duyệt) |
| Modified Files | `cinezo-cinema-platform-frontend/src/lib/api-client.ts`, `cinezo-cinema-platform-frontend/src/contexts/AuthContext.tsx` |
| Last Verified Test | tsc + eslint PASS |
| Blockers | Kiểm tra trình duyệt cần người dùng tự đăng nhập trong pane (`localhost:3000`) |
| Exact Next Action | Đăng nhập trong pane, theo dõi network qua mốc 15 phút, đối chiếu bảng `refresh_tokens` trong `cinezo-postgres-1` |

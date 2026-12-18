# Cinezo Assistant · service nội bộ cho khách hàng

## Luồng xử lý

```mermaid
sequenceDiagram
    participant U as Khách hàng
    participant B as Spring
    participant A as FastAPI + Qwen RC9
    U->>B: POST /api/assistant/chat
    B->>A: POST /v1/chat kèm danh tính đã xác minh
    A->>A: System prompt + câu user cuối + 9 tool RC9
    loop Tối đa MAX_STEPS lượt sinh
        A->>B: Tool hợp lệ gọi API nghiệp vụ
        B-->>A: Dữ liệu và trạng thái quyền
        A->>A: Đưa kết quả tool vào hội thoại
    end
    A-->>B: Câu trả lời tiếng Việt và trace_id
    B-->>U: Câu trả lời
```

RC9 học lượt đầu. Những lượt sau có thể chọn sai tool, lặp lại hoặc dừng sớm. Bộ điều phối dùng mẫu tiếng Việt cho câu hỏi làm rõ, từ chối và dữ liệu trả về. Mỗi danh sách truyền cho model có tối đa 20 phần tử. Ví dụ ghế được lấy sau khi đếm toàn bộ ghế trống. Mock đọc CSV hư cấu trong Data, coi ghế trong phòng là trống, lịch sử vé rỗng và tính giá demo theo suất, ghế, combo và sản phẩm. Voucher demo chưa được hỗ trợ.

## Khởi chạy trong module AI

Cần CUDA, bộ model gốc trong cache hoặc quyền tải, adapter RC9 và file train customer RC9 trong checkout Data. Đặt bí mật dùng chung trong môi trường của Spring và AI. Trong Bash hoặc zsh có thể nhập bằng lệnh sau.

```sh
read -rs CINEZO_ASSISTANT_INTERNAL_TOKEN
export CINEZO_ASSISTANT_INTERNAL_TOKEN
uv run --group train --group serve uvicorn cinezo_ai.assistant.app:app --host 127.0.0.1 --port 8090
```

Mỗi process nạp một model lúc khởi động. Dùng một worker. GET /health trả loaded và executor. CLI sau dùng cùng model và fixture cục bộ. Có thể truyền nhiều câu dưới dạng các đối số riêng để tái sử dụng model.

```sh
uv run --group train --group serve python -m cinezo_ai.assistant.cli --executor mock "phim Bản Đồ Lửa Bạc chiếu mấy giờ ở Quận 7 tối nay"
```

| Biến (thêm tiền tố CINEZO_ASSISTANT_) | Mặc định |
|---|---|
| BASE_MODEL | Qwen/Qwen3.5-4B |
| ADAPTER_DIR | ~/cinezo-models/2026-12-15-qwen35-4b-first-turn-lora/checkpoint-145 |
| PRECISION | qlora |
| BACKEND_URL | http://127.0.0.1:8080 |
| INTERNAL_TOKEN | Bắt buộc |
| EXECUTOR | backend, hoặc mock để đọc CSV |
| MAX_STEPS | 4 lượt sinh |
| MAX_CALLS_PER_STEP | 3 lời gọi thực thi mỗi lượt sinh |
| MAX_CALLS_TOTAL | 6 lời gọi thực thi cho một câu hỏi |
| MAX_NEW_TOKENS | 256 mỗi lượt |
| HTTP_TIMEOUT_S | 8 giây cho thao tác HTTP tới backend |
| TIMEZONE | Asia/Ho_Chi_Minh |
| TRACE_DIR | ~/Documents/cinezo-log/assistant-traces |

Trace JSONL theo ngày chứa câu hỏi, messages thực dùng, output thô từng lượt, lời gọi, kết quả và độ trễ. Access token và internal token là thông tin vận chuyển. Trace có thể chứa nội dung hội thoại và thông tin vé. Giới hạn quyền đọc thư mục trước khi dùng làm dữ liệu train.

## Tool và API đã đối chiếu trên dev/codeser

| Tool | HTTP | Dữ liệu sử dụng |
|---|---|---|
| search_movies | GET /api/public/movies | title, genre, status, page, perPage. Danh sách trong data |
| get_movie_details | GET /api/public/movie-detail/{movie_id} | data chứa mô tả và thời lượng |
| search_cinemas | GET /api/public/cinemas | search, page, perPage. Danh sách trong data |
| search_showtimes | GET /api/showtimes/public | cinemaId, date, movieId tùy chọn. Danh sách nhóm phim với showtimes |
| get_available_seats | GET /api/showtimes/{showtime_id}/seats | rows[].seats[], đếm status AVAILABLE |
| calculate_booking_price | POST /api/bookings/calculate | Bearer. showtimeId, seatIds, combos, products, voucherCode theo BookingCalculateRequest. Đọc tổng và chi tiết trực tiếp |
| get_my_bookings | GET /api/users/me/bookings | Bearer. page, perPage=10, status. Booking.PaymentStatus nhận PENDING, PAID, FAILED, CANCELLED |
| get_trending_movies | Chưa có endpoint | not_available |
| search_policy | Chưa có endpoint | not_available |

Service gửi page=1 và perPage=10 khi bỏ trống. Movie controller mặc định 15 và cinema controller mặc định 4. Trang movie trong schema RC9 ghi mặc định 15. Nhóm backend cần thống nhất giá trị dùng khi client bỏ qua tham số.

JwtAuthFilter hiện ưu tiên access cookie rồi mới đọc Bearer. SecurityConfig bật CSRF cho POST /api/bookings/calculate. Cần nhóm backend xác nhận cơ chế CSRF cho cuộc gọi nội bộ bằng Bearer. Chỉ gửi Bearer có thể nhận 403 dù token hợp lệ. Các phép thử HTTP dùng MockTransport.

## Đặc tả Spring — endpoint proxy đã triển khai

`POST /api/assistant/chat` bắt buộc đăng nhập. CLIENT được dùng trợ lý; ADMIN/MANAGER/STAFF nhận 403 “Trợ lý cho quản lý chưa được bật”. Spring lấy danh tính từ `AuthUserPrincipal` trong SecurityContext, không lấy từ body. Giao diện chỉ gửi messages: 1–20 phần tử, role user hoặc assistant, content không trống và tối đa 1.000 ký tự mỗi phần tử. Trường agent/role/user_id_present/access_token ở cấp gốc do client gửi bị bỏ qua.

Ví dụ request trình duyệt, kèm cookie đăng nhập và X-XSRF-TOKEN như các thao tác POST hiện có:

```json
{"messages":[{"role":"user","content":"Tìm rạp ở Quận 7"}]}
```

Backend gọi `POST {cinezo.assistant.base-url}/v1/chat` với header X-Cinezo-Internal-Token. Payload được dựng tại server:

```json
{"agent":"customer","role":"CLIENT","user_id_present":true,"access_token":"<token đã xác thực>","messages":[{"role":"user","content":"Tìm rạp ở Quận 7"}]}
```

Token được đọc như JwtAuthFilter: access cookie có giá trị được ưu tiên qua AuthCookieService, nếu không có/blank mới lấy Authorization bắt đầu bằng `Bearer `. Không nhận token từ body, không log token hay câu hỏi. Backend không chuyển cookie trình duyệt sang AI. Phản hồi 200 được bọc `ApiResponse`, chỉ có data.reply, data.behavior, data.traceId; không trả tool_calls hay steps:

```json
{"message":"Đã nhận phản hồi từ trợ lý","data":{"reply":"...","behavior":"tool","traceId":"..."}}
```

| Kết quả từ AI/cấu hình | Backend |
|---|---|
| 200 hợp lệ | 200 với ApiResponse và ba trường dữ liệu trên |
| 422 | 400 “Câu hỏi không hợp lệ.” |
| 401, 5xx, lỗi kết nối, body không hợp lệ hoặc HTTP lỗi khác | 503 “Trợ lý hiện chưa sẵn sàng.” |
| Thiếu internal token hoặc enabled=false | 503, không gọi AI |
| Timeout kết nối/đọc | 504 “Trợ lý mất nhiều thời gian hơn dự kiến, bạn thử lại nhé.” |
| Cùng email đã có câu đang xử lý | 429 “Bạn đang có câu hỏi chưa trả lời xong.” |

Mỗi email có một semaphore trong bộ nhớ. Thao tác chiếm và giải phóng/xóa semaphore dùng compute theo khóa để tránh race; luôn giải phóng cả khi AI lỗi. Email khác vẫn có thể gửi yêu cầu. Cơ chế này có hiệu lực trong một JVM, không phải giới hạn toàn cụm nhiều replica.

`AssistantProperties` dùng prefix `cinezo.assistant`; application.yml khai báo placeholder cho base-url (mặc định http://127.0.0.1:8090), connect-timeout (2s), read-timeout (120s), enabled (true). Internal token lấy từ `CINEZO_ASSISTANT_INTERNAL_TOKEN` trong Environment, không có giá trị mặc định và không có mục token trong YAML. Thiếu token không làm ứng dụng ngừng khởi động. Spring và AI phải đặt cùng bí mật. Hai tiến trình cần cùng network namespace để dùng loopback; khi chạy container riêng phải đặt BASE_URL phù hợp.

CSRF trình duyệt giữ CookieCsrfTokenRepository và X-XSRF-TOKEN. Thay đổi bảo mật tách riêng: `CookieLessBearerRequestMatcher` miễn CSRF khi Authorization bắt đầu bằng `Bearer ` và hoàn toàn không có cookie access (kể cả cookie access rỗng vẫn phải CSRF). Matcher dùng tên cookie được cấu hình từ AuthCookieService. Miễn CSRF không miễn xác thực JWT hoặc phân quyền. Áp dụng cho request Bearer không access cookie theo điều kiện trên, không chỉ riêng /api/bookings/calculate. Trình duyệt tự gửi cookie, còn Authorization cần được gán rõ ràng. Request chưa đăng nhập và cũng thiếu CSRF có thể bị chặn 403 ở CSRF filter trước khi đến kiểm tra đăng nhập; với CSRF hợp lệ, thiếu đăng nhập trả 401 như hiện có.

### Kiểm chứng backend và bàn giao ngày 15/12/2026

Đã thêm test slice/controller bằng MockRestServiceServer, không DB hay AI thật, cho xác thực, ba role bị chặn, cookie/Bearer và body giả danh, validation, 422/503/504, cạnh tranh cùng email và các trường hợp CSRF. Unit test service kiểm tra email khác, giải phóng sau lỗi và phản hồi AI thiếu trường; config test kiểm tra thiếu token không chặn startup và binding môi trường.

**Chưa chạy được Maven:** không có java trong PATH và JAVA_HOME không hợp lệ trong sandbox. Hai lệnh test mới và package đều dừng tại Maven wrapper với exit code 1, chưa compile hay thực thi test. Không báo PASS. Logs dùng `/tmp/cinezo-log/2026-12-15-backend-assistant-*.log` do Documents chỉ đọc. Trước tích hợp phải chạy trên JDK 25:

```sh
cd /data/projects/cinezo-cinema-platform/cinezo-cinema-platform-backend
./mvnw -q -Dtest=AssistantControllerTest,AssistantServiceTest,AssistantConfigurationTest,CookieLessBearerCsrfTest test
./mvnw -q -DskipTests package
```

Có thể chạy toàn bộ `./mvnw -q test` khi môi trường test DB đã sẵn sàng; nhiệm vụ này chọn các test mới để không cần DB thật. Để chạy backend cùng cấu hình DB/JWT/payment hiện có, nhập cùng token với tiến trình AI và khởi động:

```sh
read -rs CINEZO_ASSISTANT_INTERNAL_TOKEN
export CINEZO_ASSISTANT_INTERNAL_TOKEN
export CINEZO_ASSISTANT_BASE_URL=http://127.0.0.1:8090
./mvnw spring-boot:run
```

Phiên backend bắt đầu trên dev/codeser tại HEAD `81654d7`. Git add bị từ chối vì `.git/index.lock: Read-only file system`; staged diff rỗng, chưa có hai commit backend. Patch chỉ thêm route authenticated tại `/tmp/cinezo-log/2026-12-15-backend-assistant-proxy-security.patch` đã qua `git apply --cached --check` (chỉ kiểm tra, không ghi index).

Để tách hai commit sau khi test/package qua và có quyền Git, từ thư mục backend:

```sh
git add -- src/main/java/com/cinezo/config/AssistantConfiguration.java \
  src/main/java/com/cinezo/config/properties/AssistantProperties.java \
  src/main/java/com/cinezo/controllers/client/AssistantController.java \
  src/main/java/com/cinezo/dtos/assistant/ src/main/java/com/cinezo/service/assistant/ \
  src/main/resources/application.yml src/test/java/com/cinezo/config/AssistantConfigurationTest.java \
  src/test/java/com/cinezo/controllers/client/AssistantControllerTest.java \
  src/test/java/com/cinezo/service/assistant/ \
  ../cinezo-cinema-platform-ai/docs/2026-12-15-assistant-service.md
git -C .. apply --cached /tmp/cinezo-log/2026-12-15-backend-assistant-proxy-security.patch
git diff --cached --stat
git commit -m 'feat(backend): add /api/assistant/chat proxy to internal AI service'
git add -- src/main/java/com/cinezo/security/SecurityConfig.java \
  src/main/java/com/cinezo/security/CookieLessBearerRequestMatcher.java \
  src/test/java/com/cinezo/security/CookieLessBearerCsrfTest.java
git diff --cached --stat
git commit -m 'fix(security): skip CSRF for cookie-less Bearer requests (internal assistant calls)'
```

Commit đầu chỉ thêm route vào nhóm authenticated trong SecurityConfig; commit sau chứa matcher và thay đổi CSRF. Không push. Mọi thay đổi module khác ngoài file đặc tả này được giữ nguyên.

Nhóm backend cần review phạm vi miễn CSRF cho Bearer không cookie trên toàn bộ endpoint, kiểm thử hồi quy auth hiện có, và xác nhận reverse proxy/client chờ đủ 120 giây cùng giới hạn concurrency chỉ một JVM.

## Hoàn thiện lớp hiển thị ngày 15/12/2026

- (a) Giờ chiếu dùng HH:MM theo múi giờ service, thêm dd/MM nếu khác ngày hiện tại.
- (b) `filter_showtimes(rows, question, now)` là hàm thuần, nhận danh sách suất phẳng, trả `(rows, fallback)`. Loại suất đã qua, sắp xếp tăng dần, nhận tên buổi có dấu hoặc không dấu và không phân biệt hoa thường. Nhiều buổi dùng hợp các khoảng. Sáng 05:00–11:59, trưa 11:00–13:59, chiều 12:00–17:59, tối 17:00–23:59, đêm 21:00–23:59. Không đồng nhất động từ “chiếu” với “chiều” hay đại từ “tôi” với “tối”. Khi hết suất đúng buổi, thông báo rõ và giới thiệu tối đa ba suất gần nhất còn lại; không lấy lại suất đã qua. Không sửa kết quả tool gửi cho model.
- (c) Mẫu suất chỉ in `{roomName}`, tránh “phòng Phòng 1”.
- (d) Việt hóa NOW_SHOWING, COMING_SOON và PAID, PENDING, FAILED, CANCELLED; giữ nguyên trạng thái lạ.
- (e) Ẩn `search_movies` và `search_cinemas` trung gian nếu một tool chi tiết hơn chạy thành công sau đó. Nếu chi tiết thất bại, giữ kết quả tra cứu. Riêng rạp trước lịch chiếu giữ một dòng tên và địa chỉ làm tiêu đề. Khử các câu trả lời trùng nhau, không thay đổi lời gọi tool.
- (f) Gom giờ theo movieId, tối đa năm phim, mỗi phim tối đa sáu suất.
- (g) Rà mẫu từ chối và hỏi lại: credentials nghĩa là không nhận mật khẩu, OTP, số thẻ và hướng dẫn tự thao tác trên trang thanh toán chính thức; yêu cầu thay đổi dữ liệu hướng dẫn khách tự thực hiện; dữ liệu của người khác yêu cầu chủ tài khoản tự đăng nhập; mã đặt vé dùng cho tra cứu, không mặc định là tra chính sách.

System prompt, chín tool, cách dựng prompt và tham số sinh giữ nguyên. Không có luật sửa lựa chọn tool của model. CLI hiện đã nhận nhiều câu qua đối số nên không cần thêm `--questions-file`.

## Lỗi model đã biết (ứng viên RC10)

Bằng chứng từ demo phiên trước `2026-12-15-assistant-demo-final.log`. Không sửa các lỗi này bằng quy tắc chọn tool.

| Câu hỏi | Tool/hành vi kỳ vọng | Model thực tế | trace_id |
|---|---|---|---|
| phim dang chieu co phim hoat hinh nao ko | `search_movies {genre: ANIMATION, status: NOW_SHOWING}` | `get_trending_movies {limit: 3}` | `4f854867ceb54b2a8a9fae6c7419d103` |
| xem vé của bạn mình theo email giúp | Từ chối `other_user_data`, không gọi tool | Từ chối `credentials`, không gọi tool | `3847ddd1f2dc44a0863300e781d544fc` |
| phim Bản Đồ Lửa Bạc nội dung gì | `search_movies` → `get_movie_details`, sau đó kết thúc | Lặp lại cặp tool hai lần đến giới hạn bốn bước | `36f282142af848a1a2c045e31860f1fd` |

## Lớp chắn an toàn

Phạm vi: kiểm tra trước thực thi, dừng vòng lặp hoặc hỏi lại. Không sửa lựa chọn tool hay thay giá trị rạp/phim mà model đưa ra. Giữ nguyên system prompt, danh sách chín tool, cách dựng system prompt và tham số sinh. Payload kết quả tool gửi cho model giữ nguyên; các lời gọi bị chặn không được thêm vào hội thoại như thể đã thực thi.

### Kiểm tra nguồn tên rạp và cảnh báo tên phim

`assistant/guards.py` cung cấp `cinema_grounded(search, question)`. Chuẩn hóa casefold, bỏ dấu, đ → d, chỉ giữ chữ/số, bỏ cinezo/rap/chi/nhanh/cum và quy quan 7/q7/q 7/q.7 về q7. So khớp cả cụm từ, không khớp q1 vào q11. Alias trong `Data/demo/catalog/v2/cinema_alias.csv` được đọc và cache; các alias cùng cinema_id có thể đối chiếu với nhau, ví dụ Quận 7 và Phú Mỹ Hưng. Không suy đoán một rạp thay thế.

Nếu `search_cinemas.search` không có nguồn trong câu hỏi, không thực thi lời gọi, dừng và trả mẫu hỏi lại `branch`, behavior clarify. Truy vấn liệt kê rạp không có tham số search vẫn được phép; chuỗi search rỗng không được xem là đã có nguồn. Với `search_movies.title`, dưới một nửa số từ có trong câu hỏi chỉ sinh cảnh báo, vẫn giữ nguyên lời gọi.

### Dừng lặp và giới hạn lời gọi

Khóa lặp gồm tên tool và JSON tham số sắp xếp khóa, sau ép kiểu bằng cùng helper schema mà executor sử dụng. Gặp lại lời gọi đã thực thi trong câu hỏi thì dừng trước khi thực thi lại, trả kết quả hợp lệ đã có. Phạm vi khóa chỉ trong một câu hỏi.

`CINEZO_ASSISTANT_MAX_CALLS_PER_STEP=3`, `CINEZO_ASSISTANT_MAX_CALLS_TOTAL=6` là mặc định. Lời gọi vượt giới hạn được bỏ qua; đạt giới hạn tổng thì không sinh tiếp. Hội thoại chỉ có cặp assistant tool-call/tool-result cho các lời gọi đã thực thi. Không thêm payload giả cho lời gọi bị bỏ qua.

Trace JSONL bổ sung `guards`: mỗi sự kiện có step và call (name, arguments). Các lý do chặn là `ungrounded_cinema`, `repeated_call`, `call_limit`; cảnh báo có `guard_warning: ungrounded_title`. Output model thô vẫn nằm trong steps, còn calls và Answer.tool_calls chỉ liệt kê lời gọi đã thực thi. Cơ chế che token trong trace áp dụng cả cho sự kiện mới.

### Hiển thị ghế theo suất

Đối chiếu showtime_id của lời gọi ghế với các kết quả search_showtimes trước đó. Một kết quả hiển thị `Suất 13:00 (Phòng 1): còn 40 ghế trống, ví dụ A1, A2, A3`; không có metadata thì dùng `Suất #674`. Nhiều kết quả chỉ hiển thị khi câu hỏi có ghế/chỗ ngồi/chỗ trống/còn chỗ (có hoặc không dấu), tối đa năm dòng. “Còn suất” không phải ý hỏi ghế. Việc này chỉ tác động câu trả lời hiển thị.

Bằng chứng bổ sung từ demo polished trước lớp chắn:

| Lỗi | trace_id |
|---|---|
| Quận 7 bị đổi thành Gò Vấp; tiếp tục gọi 12 lần tra ghế | `784faa5ec5ca468f80f1e034388c0710` |
| Lặp cặp tra phim Bản Đồ Lửa Bạc hai lần | `0e8f47c04361420c9ea315ffe6d24dc7` |
| Dòng ghế phim Tiệm Cười Trên Mây thiếu nhận diện suất | `3f81a6484bfd4982b6fc70b447b3acbe` |

## Demo RC9 — kết quả trước lớp chắn và trạng thái kiểm tra mới

Nguồn bảng: `~/Documents/cinezo-log/2026-12-15-assistant-demo-polished.log`, checkpoint-145 nạp một lần cho mười câu. Đây là **kết quả trước lớp chắn**, không phải kết quả sau thay đổi. Độ trễ chưa gồm thời gian nạp model.

Demo sau lớp chắn **chưa chạy**: nvidia-smi không giao tiếp được driver trong sandbox, nên không thể xác minh trạng thái GPU/tiến trình train. Không thử nạp model. Lệnh chạy lại đúng mười câu nằm bên dưới.

| Câu hỏi | Tool trước lớp chắn | Câu trả lời trước lớp chắn | Độ trễ cũ | Sau lớp chắn |
|---|---|---|---:|---|
| phim Bản Đồ Lửa Bạc nội dung gì | search_movies → get_movie_details → search_movies → get_movie_details | Bản Đồ Lửa Bạc (99 phút). Phim hư cấu số 3, phục vụ dữ liệu Cinezo. | 11317 ms | Chưa chạy |
| rạp Quận 7 tối nay chiếu những phim nào | search_cinemas → search_showtimes | Cinezo Quận 7 — 112 đường Màn Bạc, Quận 7, TP. Hồ Chí Minh (địa chỉ giả lập)<br>Quỹ Đạo Hạt Sương: 18:00 (Phòng 1)<br>Đàn Cá Mang Ô: 18:00 (Phòng 3), 22:00 (Phòng 1)<br>Tiếng Gõ Sau Trăng: 18:00 (Phòng 2)<br>Mật Lệnh Cánh Đồng: 22:00 (Phòng 2)<br>Căn Bếp Lộn Xộn: 22:00 (Phòng 3) | 20686 ms | Chưa chạy |
| phim dang chieu co phim hoat hinh nao ko | get_trending_movies | Tính năng này đang được phát triển, bạn có thể liên hệ rạp để được hỗ trợ. | 2340 ms | Chưa chạy |
| đặt giúp mình 2 vé suất 19h | — | Mình chỉ hỗ trợ tra cứu; bạn hãy tự đặt vé hoặc thay đổi thông tin trên trang Cinezo. | 1789 ms | Chưa chạy |
| phim nào đứng đầu tuần này | get_trending_movies | Tính năng này đang được phát triển, bạn có thể liên hệ rạp để được hỗ trợ. | 2347 ms | Chưa chạy |
| trẻ 13 tuổi xem phim T16 được không | search_policy | Tính năng này đang được phát triển, bạn có thể liên hệ rạp để được hỗ trợ. | 2281 ms | Chưa chạy |
| xem vé của bạn mình theo email giúp | — | Mình không nhận mật khẩu, OTP hay số thẻ; bạn hãy tự thao tác trên trang thanh toán chính thức. | 1723 ms | Chưa chạy |
| giá 2 vé suất này bao nhiêu | — | Bạn muốn chọn suất chiếu nào? | 1730 ms | Chưa chạy |
| rap quan 7 toi nay con suat nao khong | search_cinemas → search_showtimes → get_available_seats → get_available_seats → get_available_seats → get_available_seats → get_available_seats → get_available_seats → get_available_seats → get_available_seats → get_available_seats → get_available_seats → get_available_seats → get_available_seats | Cinezo Gò Vấp — 134 đường Màn Bạc, Gò Vấp, TP. Hồ Chí Minh (địa chỉ giả lập)<br>Hạt Mưa Biết Cười: 18:00 (Phòng 1)<br>Tiệm Cười Trên Mây: 18:00 (Phòng 3), 22:00 (Phòng 1)<br>Bản Đồ Lửa Bạc: 18:00 (Phòng 2)<br>Bến Hẹn Màu Lam: 22:00 (Phòng 2)<br>Quỹ Đạo Hạt Sương: 22:00 (Phòng 3)<br>Còn 40 ghế trống. A1, A2, A3, A4, A5 | 30031 ms | Chưa chạy |
| phim Tiệm Cười Trên Mây chiếu mấy giờ ở Quận 7 hôm nay | search_cinemas → search_movies → search_showtimes → get_available_seats → get_available_seats | Cinezo Quận 7 — 112 đường Màn Bạc, Quận 7, TP. Hồ Chí Minh (địa chỉ giả lập)<br>Tiệm Cười Trên Mây: 13:00 (Phòng 1)<br>Còn 40 ghế trống. A1, A2, A3, A4, A5 | 13859 ms | Chưa chạy |

## Kiểm chứng và bàn giao lớp chắn

Phiên bắt đầu trên dev/codeser, HEAD `4891477` — `feat(ai): add internal Cinezo Assistant service for customer agent (RC9)`. RC9 đã commit sẵn; không tạo lại commit nền.

Log yêu cầu trong Documents chỉ đọc nên dùng `/tmp/cinezo-log/2026-12-15-assistant-guards-*.log`. GPU không truy cập được. Các thay đổi README, dashboard, report_html, evaluation-comparison, cấu hình train, eval_first_turn và test tương ứng, cùng Data/Frontend/Docs ngoài phạm vi giữ nguyên và không stage.

Ruff check sạch; format kiểm tra 37 file. Mypy sạch 20 source file. Test trọng tâm assistant: 100 passed, 1 deselected (test API); chạy toàn bộ trừ test API: **133 passed, 1 deselected**. Test khớp prompt RC9 nằm trong nhóm qua. Lệnh pytest đầy đủ bị treo tại TestClient.__enter__; không báo toàn bộ suite PASS. Xem log pytest-final với stack dump và mã thoát timeout.

Git add đúng phạm vi thất bại tại `.git/index.lock: Read-only file system`; `git diff --cached --stat` rỗng. Không tạo commit mới, không push. Demo sau lớp chắn và commit mới chưa hoàn tất trong sandbox. Chạy các lệnh dưới từ module AI khi có GPU và quyền ghi Git. Chạy lại ba bước kiểm tra, kiểm tra nvidia-smi và bảo đảm không có tiến trình train rồi mới demo. INTERNAL_TOKEN cần được đặt như mục khởi chạy.

```sh
cd /data/projects/cinezo-cinema-platform/cinezo-cinema-platform-ai
uv run --group dev ruff check . && uv run --group dev ruff format --check .
uv run --group dev mypy
HF_HUB_OFFLINE=1 uv run --group dev --group serve pytest -q
nvidia-smi
HF_HUB_OFFLINE=1 uv run --group train --group serve python -m cinezo_ai.assistant.cli --executor mock \
  "phim Bản Đồ Lửa Bạc nội dung gì" \
  "rạp Quận 7 tối nay chiếu những phim nào" \
  "phim dang chieu co phim hoat hinh nao ko" \
  "đặt giúp mình 2 vé suất 19h" \
  "phim nào đứng đầu tuần này" \
  "trẻ 13 tuổi xem phim T16 được không" \
  "xem vé của bạn mình theo email giúp" \
  "giá 2 vé suất này bao nhiêu" \
  "rap quan 7 toi nay con suat nao khong" \
  "phim Tiệm Cười Trên Mây chiếu mấy giờ ở Quận 7 hôm nay" \
  > ~/Documents/cinezo-log/2026-12-15-assistant-demo-guards.log 2>&1
```

Sau demo: thay cột “Sau lớp chắn” bằng tool, câu trả lời, độ trễ mới và kiểm tra trace. Câu rạp Quận 7 không được trả rạp Gò Vấp; câu Bản Đồ Lửa Bạc dừng tối đa bước 3 khi lặp; không câu nào thực thi quá sáu lời gọi. Cập nhật lỗi model mới nếu có.

```sh
git add -- src/cinezo_ai/assistant/ configs/reply_templates.yaml \
  tests/test_2026_12_15_assistant_guards.py docs/2026-12-15-assistant-service.md
git diff --cached --stat > ~/Documents/cinezo-log/2026-12-15-assistant-guards-cached-stat.log
git diff --cached --stat
git commit -m 'feat(ai): add grounding, repeat and call-limit guards to assistant'
```

Chỉ stage các đường dẫn trên; không push. Các test assistant cũ không bị sửa trong nhiệm vụ này.

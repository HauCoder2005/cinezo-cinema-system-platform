# Cinezo trên Oracle ARM64 qua Tailscale Funnel

Ngày 18/12/2026. Mục tiêu: Ubuntu 24.04 ARM64, 2 OCPU/12 GB, URL HTTPS duy nhất `{PUBLIC_BASE_URL}` dạng `https://cinezo.<tailnet>.ts.net`, không mua domain. Đây là cấu hình chuẩn bị trong repo; chưa tạo VM, tailnet/node hay triển khai Funnel. AI nằm trên Modal, không có container AI/GPU/Python inference trên Oracle. Phạm vi sử dụng: demo cá nhân, phi thương mại.

## 1. Cấu hình và dữ liệu thực tế

Máy Ubuntu tại nhà dùng [2026-12-20-home-deploy.md](2026-12-20-home-deploy.md) và bootstrap riêng; không chạy bootstrap Oracle trên máy đang phát triển. Web image hiện là index chung amd64/arm64, Compose tự chọn kiến trúc host; Oracle vẫn chọn arm64. Profile AI local mặc định tắt, Oracle tiếp tục dùng Modal.

| Thành phần | Cấu hình production |
|---|---|
| PostgreSQL | 16.16, volume `cinezo-prod_postgres_data`, RAM 1 GB, không publish cổng |
| Backend | GHCR linux/arm64, Java 25, RAM 1536 MB, heap 1 GB; API 8080, management 8081 chỉ trong Docker |
| Frontend | GHCR linux/arm64, Node 24, Next.js standalone, RAM 512 MB |
| Tailscale Funnel | tailscale/tailscale:v1.106.6, RAM 128 MB, auth key tagged không ephemeral, state volume riêng, không publish cổng |
| Upload | Volume `cinezo-prod_backend_uploads` tại `/application/uploads`, public prefix `/media` |
| Network | `database` và `application` internal; backend/tailscale có bridge egress cho Modal/OAuth/payment/Tailscale |
| AI | URL ASGI Modal từ `CINEZO_ASSISTANT_BASE_URL`, internal token khớp Secret Modal, read timeout 170s |
| Thanh toán demo | PAYMENT_ALLOW_LIVE=false; VNPay sandbox và MoMo test nếu cấu hình; prod từ chối endpoint ngoài allowlist |

Backend hiện dùng JDBC và Flyway PostgreSQL (`prod,postgres`); base profile tắt Flyway, postgres profile bật `classpath:db/migration/postgresql`. Không có Hibernate/JPA `ddl-auto`, không dùng Liquibase. V1 baseline, V2 seed admin, V3 OAuth identity. Không sửa migration đã áp dụng, không bật baseline-on-migrate để che schema cũ; nếu chuyển DB hiện hữu thì dùng backup đã có `flyway_schema_history` hoặc lập kế hoạch baseline riêng.

Cookie auth và CSRF đều Secure + SameSite=Lax. Auth token HttpOnly, CSRF cookie vẫn đọc được bằng JS theo cơ chế Double Submit hiện có. application-prod.yml đọc CORS_ALLOWED_ORIGINS từ env; Compose suy đúng một origin từ PUBLIC_BASE_URL, không wildcard. Không bỏ CSRF, không thay RBAC, không mở management port. API client trình duyệt dùng HTTPS `/api` và withCredentials/X-XSRF-TOKEN như hiện tại. SSR dùng `INTERNAL_API_BASE_URL=http://backend:8080/api`.

PUBLIC_BASE_URL là HTTPS origin **không có slash cuối, path, query hoặc thông tin đăng nhập**. Compose dùng biến này để suy CORS, OAUTH_BACKEND_BASE_URL, OAUTH_FRONTEND_BASE_URL, VNPAY_RETURN_URL, PAYMENT_RESULT_URL, MOMO_RETURN_URL và MOMO_IPN_URL. `.env.prod.example` cũng thể hiện các phép suy này; không đặt các URL callback độc lập sang host khác. Cùng giá trị phải được đặt trong repository variable PUBLIC_BASE_URL của GitHub.

`NEXT_PUBLIC_*` được đóng vào bundle lúc build: Dockerfile nhận build arg PUBLIC_BASE_URL, suy NEXT_PUBLIC_API_BASE_URL=`{PUBLIC_BASE_URL}/api` và NEXT_PUBLIC_IMAGE_URL=`{PUBLIC_BASE_URL}`. Sửa env VM sau đó không đổi bundle trình duyệt; cần build lại frontend khi đổi URL. Workflow build-images fail rõ ràng nếu repository variable thiếu hoặc không phải HTTPS origin hợp lệ. Không truyền secret vào build. Khi build, SSR dùng địa chỉ loopback đóng để không lấy dữ liệu production vào trang prerender; runtime lấy dữ liệu từ backend nội bộ. Backend Dockerfile giữ nguyên layered Java 25, non-root 10001.

## 2. Chuẩn bị Tailscale, GitHub và Modal

Tạo tài khoản Tailscale và chọn gói Personal cho demo phi thương mại. Trong admin console, DNS: đổi tên tailnet nếu muốn **trước** khi đăng ký callback; bật MagicDNS và HTTPS certificates. Đổi tailnet/node name sau này làm thay URL công khai và phải đồng bộ lại các chỗ bên dưới.

Trong Access controls, ghép phần sau vào policy hiện có (không thay thế/xóa ACL hoặc grants đang dùng):

```json
{
  "tagOwners": {"tag:cinezo": ["autogroup:admin"]},
  "nodeAttrs": [{"target": ["tag:cinezo"], "attr": ["funnel"]}]
}
```

Trong Settings / Keys, tạo auth key mang tag `tag:cinezo`, **Ephemeral tắt**; nên single-use cho một VM có state bền vững. Nếu bật device approval, dùng key pre-authorized hoặc duyệt node trước khi kiểm health. Đặt key vào TS_AUTHKEY tại `.env.prod` trên VM; không ghi vào GitHub, JSON Serve, source hay log. Đây là auth key, không phải OAuth client secret.

Node/container có hostname `cinezo`, TS_AUTH_ONCE=true, TS_STATE_DIR=/var/lib/tailscale và volume `cinezo-prod_tailscale_state`. Không xóa volume khi recreate, không dùng `down -v`: mất state có thể đăng ký node khác/đổi hostname thành cinezo-1. Userspace networking không cần NET_ADMIN, /dev/net/tun, host networking hoặc cài Tailscale trên host. `--accept-dns=false` giữ Docker DNS để phân giải backend/frontend.

Sau khi đăng ký node (bước 3), lấy DNSName thực dạng `cinezo.<tailnet>.ts.net`, bỏ dấu chấm cuối nếu có, rồi đặt `https://` phía trước. Đặt đúng URL đó vào PUBLIC_BASE_URL của VM và Settings → Secrets and variables → Actions → **Variables** → PUBLIC_BASE_URL của repo GitHub; không dùng Secrets cho URL công khai. Nếu node bị trùng tên, sửa/tái sử dụng node đúng hoặc dùng DNSName thực, không đoán URL.

Hoàn tất [2026-12-18-cicd.md](2026-12-18-cicd.md), build hai image SHA cùng commit, đổi visibility cả hai GHCR package thành **Public**. Repo public không tự chứng minh package đã public. Máy Oracle pull ẩn danh, không có PAT hoặc GitHub SSH key. Nếu đổi owner, hai biến repository trong env phải dùng tên GHCR viết thường tương ứng.

Deploy/kiểm tra Modal theo tài liệu module AI. Secret `cinezo-assistant` trên Modal cần backend URL `{PUBLIC_BASE_URL}`, internal token khớp backend và precision mặc định qlora (RC9 eval 4-bit). Không sao chép token người dùng hoặc weights lên Oracle. AI chỉ gọi API đọc bằng Bearer được backend chuyển tiếp.

TS_SERVE_CONFIG trỏ `/config/2026-12-18-tailscale-serve.json`; Compose mount cả thư mục deploy vào `/config` **read-only** để containerboot phát hiện thay đổi file. File JSON dùng `${TS_CERT_DOMAIN}` do containerboot thay bằng cert domain của node, không phải biến Compose. Không đặt TS_AUTHKEY trong thư mục mount này. TCP HTTPS 443 và AllowFunnel=true bật truy cập Internet công khai; người truy cập không cần tài khoản Tailscale. Đăng nhập/CSRF/RBAC/signature payment của Cinezo vẫn giữ nguyên, không tin header identity để thay auth.

| URL công khai | Handler | Upstream nhận được |
|---|---|---|
| `{PUBLIC_BASE_URL}/api/...` | `/api` và `/api/` | `http://backend:8080/api/...` |
| `{PUBLIC_BASE_URL}/media/...` | `/media` và `/media/` | `http://backend:8080/media/...` |
| `{PUBLIC_BASE_URL}/...` còn lại | `/` | `http://frontend:3000/...` |

Serve tự strip mount prefix trước reverse proxy. Vì vậy Proxy trong JSON là `http://backend:8080/api` và `http://backend:8080/media`, để ghép lại đúng prefix và giữ nguyên query; nếu chỉ ghi `http://backend:8080` thì OAuth/payment/API sẽ bị mất prefix. Hai biến thể mount có/không slash bao phủ cả URL gốc và subtree; `/apix` vẫn đi frontend. Không mở route tới 8081, Postgres hoặc Docker API. Không publish 443 ra host: cổng Funnel được phục vụ trong mạng Tailscale userspace.

Giới hạn Funnel: chỉ các cổng public **443/8443/10000**, HTTPS trong DNS domain của tailnet, băng thông bị giới hạn không tự cấu hình; DNS công khai có thể mất **tới 10 phút** để cập nhật. Cấu hình này chỉ bật 443. Health `tailscale status` kiểm node đăng nhập, không chứng minh DNS/HTTPS hoặc cả luồng payment đã hoạt động; cần kiểm từ một mạng ngoài tailnet. Gói Personal dành cho phi thương mại; đây là lựa chọn demo, không mặc định là nền tảng triển khai thanh toán kinh doanh.

| Callback | URL đăng ký ở provider và biến env |
|---|---|
| Google OAuth | `{PUBLIC_BASE_URL}/api/auth/oauth2/google/callback`, suy ra từ OAUTH_BACKEND_BASE_URL |
| Facebook OAuth | `{PUBLIC_BASE_URL}/api/auth/oauth2/facebook/callback`, nếu bật provider |
| VNPay return | `{PUBLIC_BASE_URL}/api/payment/vnpay/return`, VNPAY_RETURN_URL |
| VNPay IPN | `{PUBLIC_BASE_URL}/api/payment/ipn`, cấu hình portal provider; source không có biến VNPAY_IPN_URL |
| MoMo return | `{PUBLIC_BASE_URL}/api/payment/momo/return`, MOMO_RETURN_URL |
| MoMo IPN | `{PUBLIC_BASE_URL}/api/payment/momo/ipn`, MOMO_IPN_URL |
| Kết quả thanh toán FE | `{PUBLIC_BASE_URL}/payment-result`, PAYMENT_RESULT_URL, đi frontend |

Mọi callback backend đều nằm dưới `/api`, đã được handler API bao phủ. Sau khi chốt PUBLIC_BASE_URL, cập nhật Google/Facebook redirect URI, VNPay return/IPN, MoMo redirect/IPN theo bảng này tại portal từng provider; kiểm tra provider chấp nhận hostname ts.net cho môi trường sandbox/demo. Không đặt `/payment-result` tới backend. OAuth client secret, thông tin merchant và Resend chỉ nằm trên VM/Modal, không nằm trong build args hoặc GitHub secrets.

### Khóa thanh toán demo ở sandbox

Giữ PAYMENT_ALLOW_LIVE=false (mặc định). Khi profile prod hoạt động, backend kiểm URL lúc tạo bean: VNPAY_PAY_URL phải dùng HTTPS, host chính xác sandbox.vnpayment.vn; MOMO_ENDPOINT trống hoặc dùng HTTPS, host chính xác test-payment.momo.vn. Chỉ chấp nhận port mặc định/443; URL userinfo, fragment, sai định dạng hoặc tên miền nối đuôi giả bị từ chối. Lỗi khởi động chỉ nêu tên biến/host yêu cầu, không in URL gốc, hash secret hoặc khóa. Không thay code ký/xác thực, callback, số tiền hoặc chuyển trạng thái thanh toán.

.env.prod.example và Compose mặc định VNPAY_PAY_URL=`https://sandbox.vnpayment.vn/paymentv2/vpcpay.html`. Generator env giữ URL sandbox này và PAYMENT_ALLOW_LIVE=false; vẫn để trống TMN code/hash secret để bạn điền từ tài khoản sandbox.

1. Đăng ký merchant test tại [VNPAY sandbox registration](https://sandbox.vnpayment.vn/devreg); lấy TmnCode/HashSecret của đúng môi trường test. Xem [tài liệu kết nối VNPAY](https://sandbox.vnpayment.vn/apis/docs/thanh-toan-pay/pay.html).
2. Dùng thông tin trên [trang thẻ test chính thức](https://sandbox.vnpayment.vn/apis/vnpay-demo/) hoặc [mục thẻ test trong tài liệu](https://sandbox.vnpayment.vn/apis/docs/gioi-thieu/). Không dùng thẻ hoặc tài khoản ngân hàng thật và không sao chép số thẻ test thành dữ liệu tài khoản người dùng.
3. Đăng nhập [merchant portal sandbox](https://sandbox.vnpayment.vn/merchantv2/), chọn website/terminal ứng với TmnCode và đăng ký/cập nhật IPN URL=`{PUBLIC_BASE_URL}/api/payment/ipn`. Nếu tài khoản cần VNPAY hỗ trợ kích hoạt/cập nhật IPN, gửi đúng URL đó cho đầu mối tích hợp. URL này phải truy cập HTTPS từ Internet, không trỏ localhost, không đặt thành `/payment-result`. Return URL là `{PUBLIC_BASE_URL}/api/payment/vnpay/return` và được ứng dụng gửi trong yêu cầu thanh toán. Source hiện không có VNPAY_IPN_URL env nên chỉ thêm biến đó vào file không cấu hình được portal.
4. Kiểm thử IPN thành công/thất bại/lặp với chữ ký đúng/sai; dùng cùng bộ credentials sandbox, không đổi hash secret để thử bỏ xác thực. Với MoMo, lấy credentials test và endpoint theo [tài liệu môi trường MoMo](https://developers.momo.vn/v3/docs/payment/onboarding/integration-process/); không dùng host payment.momo.vn cho demo.

GET `{PUBLIC_BASE_URL}/api/public/app-info` là API chỉ đọc, không cần đăng nhập và trả Cache-Control: no-store:

```json
{"message":"Success","data":{"paymentMode":"sandbox"}}
```

PAYMENT_MODE được suy ra thành data.paymentMode (`sandbox` hoặc `live`), **không có biến env PAYMENT_MODE cho phép sửa chế độ trả về**. Chỉ khi tất cả cổng được cấu hình đều đúng sandbox/test thì trả sandbox; nếu có cổng ngoài sandbox thì trả live. PAYMENT_ALLOW_LIVE=true chỉ cho phép vượt guard prod, không ép nhãn live nếu URL vẫn là sandbox. Cờ cho phép live chỉ đọc từ môi trường máy chủ; request/query của trình duyệt không bật được nó.

Frontend đọc API này để hiện đúng dòng “Môi trường thử nghiệm — dùng thẻ test của VNPay, không dùng thẻ hoặc tài khoản ngân hàng thật.” tại bước chọn phương thức và trang kết quả/thanh toán lại khi mode=sandbox. Nếu chưa tải được app-info, không tự đoán mode; guard backend vẫn độc lập. Không dùng cờ/bảng thông báo frontend để thay kiểm tra URL backend.

Không bật PAYMENT_ALLOW_LIVE=true trong bản demo. Chỉ dùng ngoại lệ này khi chủ động chuyển sang vận hành live, đã có merchant live và quy trình duyệt tương ứng. Đổi env cần recreate backend (giữ image override đã duyệt); không chỉnh file .env.prod thật từ công cụ tự động của lần thay đổi này.

Phần thay đổi này nằm ở PaymentEnvironment, AppInfoController, component PaymentSandboxNotice và các chỗ gắn thông báo trong Payment.tsx/PaymentResult.tsx; cấu hình prod/example, generator env và tests đi kèm được cập nhật. PaymentService, PaymentController, database schema và logic chữ ký/settlement giữ nguyên. CI frontend thêm test banner.

Kiểm tra backend từ module Backend (Java agent là workaround self-attach trong sandbox, không thay pom):

```sh
export JAVA_HOME=$HOME/.jdks/sapmachine-25.0.5.1
./mvnw -q test -Dtest='Payment2026_12_18SandboxTest,AppInfo2026_12_18ControllerTest,PaymentCallbackSignatureTest,PaymentSettlementTest,PaymentRedirectConfigurationTest,PaymentRouteFilterTest' -DargLine="-javaagent:$HOME/.m2/repository/org/mockito/mockito-core/5.17.0/mockito-core-5.17.0.jar"
```

Kết quả 30 tests đạt, không gọi cổng thanh toán thật. Frontend kiểm bằng `node --test tests/2026-12-18-payment-sandbox.test.cjs`, `npm run lint`, `npx tsc --noEmit --incremental false` và `npm run build` với các URL public giả như mục kiểm tra trong tài liệu CI/CD: đạt, lint còn 52 warnings/0 errors. DevOps `python3 -m unittest discover -s tests -p 'test_2026_12_18_*.py' -v`: 26 tests đạt, OpenSSL/Modal giả. Chưa kiểm giao dịch sandbox end-to-end hoặc chạy image trên Oracle trong sandbox.

## 3. Bootstrap máy trống

Tại OCI tạo Ubuntu 24.04 ARM64 đúng tài nguyên, dùng SSH key. Security List/NSG chỉ cho SSH 22 từ IP quản trị; không cần inbound web/DB/Funnel. Cho outbound DNS/HTTPS tới control/DERP của Tailscale; nếu áp firewall egress chặt, tham khảo hướng dẫn Tailscale cho STUN/UDP (3478) và kết nối WireGuard. Không còn yêu cầu Cloudflare 7844. Giữ rule Ubuntu/OCI hiện có nếu chưa hiểu rõ, không flush iptables.

SSH bằng user ubuntu, giữ phiên này mở. Clone public repo và chạy script sau khi review:

```sh
git clone https://github.com/HauCoder2005/cinezo-cinema-system-platform.git ~/cinezo-source
cd ~/cinezo-source/cinezo-cinema-platform-devops
sudo bash deploy/2026-12-18-bootstrap-oracle.sh
```

Script chỉ chạy trên Ubuntu 24.04 arm64, cài Docker/Buildx/Compose từ repo Docker có signed key, Python/bcrypt, tạo user deploy và sao chép public authorized_keys của user sudo hiện tại. Cài file vào `/opt/cinezo`, timer 2 phút và logrotate. SSH password/keyboard-interactive/root login bị tắt; script kiểm sshd syntax trước reload. Thử phiên SSH mới `ssh deploy@VM_IP` trước khi đóng phiên ubuntu. deploy thuộc group docker nên có quyền tương đương root qua Docker; không chia sẻ tài khoản này.

Timer có ConditionPathExists cho `.env.prod` và `.ready-for-deploy`; chưa deploy khi chưa bootstrap xong. Bootstrap không cài Tailscale lên host, không tự ghi `.env.prod`, không tải/cài secret hay đăng ký tài khoản tailnet/Modal/provider.

### Sinh file trên máy cá nhân rồi chuyển lên VM

**Chạy các lệnh sau trên máy của bạn**, từ module DevOps trong repo local; không chạy generator trên VM hoặc CI. Cần Bash, Python 3.9+ và OpenSSL. File mặc định nằm ngoài repo tại `~/cinezo-secrets/.env.prod`:

```sh
bash deploy/2026-12-18-generate-env-prod.sh
editor ~/cinezo-secrets/.env.prod
```

Generator sao chép thứ tự/cấu trúc từ `.env.prod.example`, dùng umask 077 và quyền file 600, từ chối đường dẫn trong repo hoặc symlink. Nó sinh riêng POSTGRES_PASSWORD và CINEZO_ASSISTANT_INTERNAL_TOKEN bằng `openssl rand -hex 32`; JWT_SECRET bằng `openssl rand -hex 64` (128 ký tự ASCII, entropy 512 bit). Backend JwtService dùng `Keys.hmacShaKeyFor(secret.getBytes(UTF_8))` và `.signWith(key)`, không decode hex/Base64; độ dài này chọn khóa HmacSHA512/HS512 trong JJWT hiện tại. Không thay thuật toán hoặc code backend.

PUBLIC_BASE_URL được điền sẵn `https://cinezo.bluebuck-grouse.ts.net`; các origin/callback vẫn suy từ biến này như example. Phải đối chiếu với DNSName thực của node VM bên dưới; giá trị điền sẵn không đăng ký hay chuyển quyền sở hữu node. Generator chỉ in đường dẫn file và tên biến còn trống, không in giá trị. IMAGE_TAG, TS_AUTHKEY, URL Modal, TMN code/hash secret VNPay sandbox và OAuth/MoMo/Resend tùy chọn để trống, có comment chỉ nơi lấy; VNPAY_PAY_URL giữ default sandbox và PAYMENT_ALLOW_LIVE=false. Điền bằng editor, không cat/echo toàn bộ file vào terminal/log/chat và không dùng set -x.

IMAGE_TAG ban đầu nên là SHA 40 ký tự đã build cả hai image. Chọn VNPay sandbox cùng bộ merchant/test credentials; không dùng credential thật trong đơn demo. Các callback VNPay/MoMo đã suy từ PUBLIC_BASE_URL nên không để trống. Nếu không dùng OAuth/MoMo thì để trống credential tương ứng; FACEBOOK_GRAPH_VERSION trống dùng default Compose. Email OTP cần Resend nếu kiểm tra đăng ký/quên mật khẩu.

Có thể chỉ định đường dẫn khác **ngoài repo**, hoặc tạo lại có chủ đích:

```sh
bash deploy/2026-12-18-generate-env-prod.sh ~/cinezo-secrets/another.env.prod
bash deploy/2026-12-18-generate-env-prod.sh --force ~/cinezo-secrets/.env.prod
```

`--force` sao lưu file cũ thành `.env.prod.bak` quyền 600 trước khi thay; nếu đã có backup thì giữ nguyên bản đó và tạo thêm file tên riêng kết thúc `.bak`. Nó sinh lại cả ba secret. Không dùng file sinh lại để ghi đè cấu hình một VM đang vận hành mà chưa theo quy trình xoay secret mục 8: password DB trong volume không tự đổi theo env, JWT cũ sẽ mất hiệu lực và token Modal/backend phải khớp nhau. Bảo vệ cả file `.bak`; .gitignore chặn `.env.prod` ở mọi độ sâu nhưng không thay thế việc lưu ngoài repo.

Sau khi điền thông tin bên ngoài, đăng nhập Modal CLI trên máy bạn, rồi đồng bộ Secret từ chính file này (cần CLI hỗ trợ --from-json):

```sh
bash deploy/2026-12-18-modal-secret-from-env.sh ~/cinezo-secrets/.env.prod
```

Helper không source/eval `.env`, chỉ đọc PUBLIC_BASE_URL và CINEZO_ASSISTANT_INTERNAL_TOKEN; gửi chúng thành CINEZO_ASSISTANT_BACKEND_URL và CINEZO_ASSISTANT_INTERNAL_TOKEN qua JSON tạm quyền 600, thư mục tạm 700. Chạy `modal secret create cinezo-assistant --from-json <private-temp-file> --force` không đưa giá trị vào argv, chặn stdout/stderr CLI và xóa file tạm sau thành công/lỗi. Không gửi password DB/JWT/merchant credentials. --force thay nội dung Secret bằng đúng hai biến này; precision override khác nếu có cần cấu hình lại có chủ đích, mặc định image vẫn qlora. Helper không deploy app; cập nhật code/container Modal theo production approval như trước. `CINEZO_ASSISTANT_BASE_URL` trong file VM là URL của AI trên Modal, còn PUBLIC_BASE_URL là URL web/backend trên Funnel: hai hướng gọi khác nhau.

Khi user deploy và `/opt/cinezo` đã được bootstrap trên VM, chạy tiếp **trên máy bạn**:

```sh
scp ~/cinezo-secrets/.env.prod deploy@VM:/opt/cinezo/.env.prod
ssh deploy@VM 'chmod 600 /opt/cinezo/.env.prod'
```

Thay VM bằng IP/host SSH thật. Luồng trên dành cho VM mới; với VM đang chạy, pause timer và áp dụng quy trình xoay secret thay vì ghi đè tự động. Không đưa file vào Git hoặc gửi vào GitHub Secrets. Từ đây tiếp tục các lệnh Compose ở phiên deploy trên VM tại `/opt/cinezo`.

Đăng ký node mới trước khi build app: tạm đặt PUBLIC_BASE_URL theo tên dự kiến từ tailnet (để Compose resolve), điền TS_AUTHKEY và các biến bắt buộc; **chưa tạo .ready-for-deploy**. Chạy một container đăng ký dùng cùng state volume nhưng tắt TS_SERVE_CONFIG; không bật Funnel trước khi bảo vệ admin:

```sh
docker compose --env-file .env.prod -f compose.prod.yaml run -d --no-deps --name cinezo-tailnet-register -e TS_SERVE_CONFIG= tailscale
docker exec cinezo-tailnet-register tailscale status
docker exec cinezo-tailnet-register tailscale status --json | python3 -c 'import json,sys; print("https://"+json.load(sys.stdin)["Self"]["DNSName"].rstrip("."))'
docker stop cinezo-tailnet-register
docker rm cinezo-tailnet-register
```

Nếu status chưa Running, hoàn tất device approval/kiểm auth key, rồi thử lại; không tiếp tục khi node chưa đăng ký. Quy trình đăng ký này dành cho node mới chưa có Serve config. Sao chép đúng URL được in ra vào PUBLIC_BASE_URL trên VM **và GitHub repository variable**, rồi build image. Container thường sau đó dùng lại state, không cần dùng lại single-use key. Cập nhật Modal Secret CINEZO_ASSISTANT_BACKEND_URL=`{PUBLIC_BASE_URL}` rồi redeploy Modal theo approval; hoàn tất các callback ở mục 2. PUBLIC_BASE_URL không đổi URL của node Tailscale tự động, nên phải đối chiếu DNSName thực.

## 4. Deploy app đầu tiên, chưa bật Funnel

Không tạo `.ready-for-deploy` cho đến khi hoàn tất đổi admin. Lệnh config --quiet chỉ kiểm cấu trúc, tránh in env đã resolve vì có secret:

```sh
bash -euo pipefail <<'SH'
cd /opt/cinezo
docker compose --env-file .env.prod -f compose.prod.yaml config --quiet
docker compose --env-file .env.prod -f compose.prod.yaml up -d --wait --wait-timeout 180 postgres
bash deploy/backup_postgres.sh
docker compose --env-file .env.prod -f compose.prod.yaml pull backend frontend tailscale
docker compose --env-file .env.prod -f compose.prod.yaml up -d --wait --wait-timeout 180 backend frontend
bash deploy/2026-12-18-secure-initial-admin.sh
docker compose --env-file .env.prod -f compose.prod.yaml up -d --wait --wait-timeout 180 backend frontend
SH
```

Backup đầu tiên lưu DB trống trước khi V1/V2/V3 chạy. Không bật tunnel ở các lệnh trên. V2 tạo tài khoản seed `admin@gmail.com`; script secure-initial-admin dừng app/tunnel, hỏi email mới + mật khẩu 16–72 UTF-8 bytes ở TTY, tạo BCrypt và gửi SQL trực tiếp vào Postgres, không ghi mật khẩu/hash ra file. Đây là bước dành cho DB mới có seed; không chạy để sửa tùy tiện admin của DB đang dùng. Không sửa hash trong V2 hay chia sẻ mật khẩu mặc định. Nếu dùng backup DB thật, kiểm tra tài khoản quản trị hiện có qua quy trình quản trị thay cho script seed.

Trước mở Internet, kiểm health và migration tại máy chủ:

```sh
docker compose --env-file .env.prod -f compose.prod.yaml ps
docker compose --env-file .env.prod -f compose.prod.yaml exec -T postgres psql -U cinezo -d cinezo -c 'SELECT version, success FROM flyway_schema_history ORDER BY installed_rank;'
docker compose --env-file .env.prod -f compose.prod.yaml exec -T postgres psql -U cinezo -d cinezo -c 'SELECT COUNT(*) FROM "user" WHERE email = '\''admin@gmail.com'\'';'
touch .ready-for-deploy
deploy/pull-deploy.sh
deploy/pull-deploy.sh status
```

Kết quả count seed phải là 0; mọi migration success phải true. Lần pull đầu chưa có current.json sẽ luôn backup, pin digest, lưu state và bật tailscale dù cặp digest trùng với bản vừa chuẩn bị thủ công. Chờ node Running, kiểm Serve/Funnel và URL từ mạng ngoài tailnet:

```sh
docker compose --env-file .env.prod -f compose.prod.yaml exec -T tailscale tailscale status
docker compose --env-file .env.prod -f compose.prod.yaml exec -T tailscale tailscale funnel status
```

Trên trình duyệt ngoài tailnet, mở `{PUBLIC_BASE_URL}/login`, `{PUBLIC_BASE_URL}/api/public/cinemas` và một ảnh `{PUBLIC_BASE_URL}/media/...`; đợi DNS nếu cần. `.ready-for-deploy` là xác nhận vận hành đã bảo vệ admin và kiểm tra env/callback, không phải phê duyệt tự động cho credential thiếu. Nếu đang chuyển từ cấu hình Tunnel cũ, dừng timer/connector cũ và thu hồi token cũ trước khi cài cấu hình mới; xóa container orphan có kiểm soát, giữ nguyên các volume DB/upload và state image/backup, không dùng down -v.

## 5. Cập nhật, trạng thái và rollback

Timer gọi `deploy/pull-deploy.sh` mỗi 2 phút. Engine lấy digest main từ GHCR, kiểm annotation revision và linux/arm64; backend/frontend phải cùng SHA trước khi đụng hệ thống. Sau đó dừng connector/app để ngừng ghi DB → pg_dump compressed custom format → kiểm archive → pull hai image theo digest → up → chờ health tối đa 180s. Có downtime trong lúc nâng cấp trên một VM.

Backup lỗi thì không pull/chạy candidate; hệ thống khởi động lại digest trước. Health candidate lỗi thì phục hồi đúng cặp digest trước và kiểm health. Nếu rollback cũng lỗi, dừng connector/app, giữ Postgres để phục hồi thủ công. Lưu transaction trước thao tác, phục hồi transaction bị gián đoạn ở lần chạy kế tiếp rồi pause auto. Không retry tự động cùng cặp digest đã lỗi ở mỗi nhịp timer.

```sh
cd /opt/cinezo
deploy/pull-deploy.sh status
deploy/pull-deploy.sh deploy <40-character-commit-sha>
deploy/pull-deploy.sh rollback
journalctl -u cinezo-pull.service -n 100
tail -n 100 /var/log/cinezo-deploy.log
```

Lệnh deploy SHA/rollback tự tạo `state/auto.disabled` để timer không kéo main trở lại ngay. Muốn tiếp tục theo main sau khi xử lý xong:

```sh
rm state/auto.disabled
```

Khoá `state/deploy.lock` chặn chạy chồng; backup riêng có `state/backup.lock`. State hiện tại, trước đó, failed/transaction và Compose image override ở `/opt/cinezo/state`. Không xóa state/image cũ nếu còn cần rollback; không chạy prune images trong timer. Log ứng dụng dùng Docker json-file 10 MB × 3; log deploy xoay daily/maxsize 10 MB giữ 7 file bằng logrotate.

Rollback image **không hoàn tác schema hay dữ liệu DB**. Migration phải theo expand/contract và tương thích với bản trước. Không tự restore DB khi health fail vì sẽ mất giao dịch mới. Nếu migration không tương thích, dừng auto/tunnel/app và làm quy trình restore đã kiểm thử; downtime và dữ liệu sau backup cần đối soát riêng.

## 6. Backup và khôi phục

pg_dump -Fc -Z6 tạo file nén `.dump`, giữ 7 bản hoàn tất mới nhất; dump lỗi không giữ file dở/không xóa backup cũ. Backup cùng VM không chống mất VM/disk; định kỳ sao chép mã hóa sang nơi riêng theo chính sách của bạn. Upload volume cần backup riêng cùng thời điểm với DB nếu phải phục hồi ảnh.

Khôi phục có chủ đích sau khi xác định chấp nhận mất dữ liệu sau thời điểm backup. Dừng timer bằng user ubuntu có sudo (deploy không có sudo mặc định); giữ phiên quản trị đó:

```sh
sudo systemctl stop cinezo-pull.timer
```

Ở phiên deploy:

```sh
cd /opt/cinezo
touch state/auto.disabled
docker compose --env-file .env.prod -f compose.prod.yaml stop tailscale backend frontend
bash deploy/backup_postgres.sh
docker compose --env-file .env.prod -f compose.prod.yaml exec -T postgres pg_restore --list < backups/<chosen-backup>.dump
docker compose --env-file .env.prod -f compose.prod.yaml exec -T postgres pg_restore -U cinezo -d cinezo --clean --if-exists --no-owner --exit-on-error --single-transaction < backups/<chosen-backup>.dump
```

`--clean` là thao tác phá hủy có chủ đích: chỉ chạy cho DB cinezo đã ngừng nhận ghi, sau khi giữ backup hiện trạng ở nơi khác để retention 7 bản không xóa nhầm bản muốn phục hồi. Thử restore vào DB thử trước khi dùng production. Sau restore chọn SHA tương ứng bằng `deploy <sha>` (nó vẫn backup trước khi chạy), kiểm migration/health/nghiệp vụ rồi mới mở lại timer/auto. Không xóa flyway_schema_history hoặc chỉnh checksum để ép chạy.

## 7. Kiểm tra sau deploy

- DNS/HTTPS: truy cập `/`, `/login`; `/api/public/cinemas` trả JSON, `/media/<known-file>` trả ảnh; `/actuator/health` và 8081 không được route công khai tới backend. Host không có published port trong `docker compose ps`.
- Đăng nhập: kiểm access/refresh HttpOnly + Secure + Lax, XSRF-TOKEN Secure + Lax; request POST có X-XSRF-TOKEN hợp lệ thành công, thiếu/sai CSRF bị 403; logout và refresh vẫn hoạt động. Origin lạ không nhận CORS allow credentials; không nhập wildcard để sửa lỗi trình duyệt.
- Đặt vé sandbox: đăng nhập CLIENT, chọn suất/ghế, thanh toán sandbox, kiểm return đúng frontend, IPN xác thực chữ ký/cập nhật đúng một lần, không tăng vé khi callback lặp. Kiểm seat inventory và đơn phía STAFF/MANAGER theo rạp.
- Kiểm `/api/public/app-info` trả paymentMode=sandbox và có dòng thông báo thử nghiệm trước khi chọn phương thức/thanh toán lại; kiểm prod từ chối host live khi PAYMENT_ALLOW_LIVE=false. Không bật live chỉ để làm healthcheck xanh.
- Zobot: CLIENT hỏi phim/vé của tôi; STAFF hỏi suất rạp mình/tra mã đơn và bị từ chối báo cáo; MANAGER hỏi doanh thu/tỷ lệ lấp đầy rạp mình và không xem rạp khác; ADMIN hỏi toàn chuỗi/tra đơn mọi rạp. whoami đúng context, không lộ token/email. Thử cold start sau idle và kiểm trace metadata.
- OAuth: `/api/auth/oauth2/providers` đúng provider bật, state cookie/redirect callback đúng hostname, không redirect localhost. OTP/Resend hoạt động nếu bật đăng ký/quên mật khẩu.
- Phục hồi: test dump/restore vào DB thử và rollback SHA trước khi chốt vận hành. Ảnh từ DB cũ cần copy đúng upload volume; riêng code MarketingService còn có prefix `/uploads/posts`, trong khi static mapping hiện chỉ `/media/**`: ảnh bài viết legacy cần rà soát/chuyển URL có kiểm soát, không tự mở route upload ngoài yêu cầu trong bản deploy này.

Funnel không có nghĩa là tăng được ngân sách HTTP của Modal. Giữ read timeout backend 170s/frontend 180s và kiểm thử cold start thật; warmup Modal có internal token trước demo khi cần. Không đặt heartbeat thường xuyên giữ GPU tính phí chỉ để che cold start. Chưa xác minh thanh toán, OAuth, Zobot end-to-end, Funnel hay memory thực trên Oracle trong sandbox.

## 8. Xoay secret và cập nhật cấu hình

Tạm pause timer/auto, sửa `.env.prod` trực tiếp trên VM quyền 600; không in `docker compose config` đầy đủ vào ticket/log. Thay đổi env không tự được engine phát hiện vì engine chỉ theo image digest: recreate service tương ứng bằng file override `state/active-images.json` để giữ digest đã duyệt.

- Internal token: cập nhật Secret Modal và env backend theo một cửa sổ bảo trì, redeploy Modal qua production approval, recreate backend; kiểm 401 khi token sai và chat khi đúng.
- JWT secret: đổi sẽ vô hiệu JWT hiện tại, yêu cầu đăng nhập lại; giữ refresh/session policy hiện có và đối soát token lưu DB nếu cần đăng xuất toàn bộ.
- Postgres password: đổi giá trị env không đổi mật khẩu role trong volume đã tồn tại; dùng psql `\password cinezo` tương tác để đổi role rồi cập nhật env/recreate postgres/backend. Không xóa volume để đổi password.
- TS_AUTHKEY: revoke/đổi auth key trong Tailscale admin console, cập nhật env VM; auth key chỉ dùng đăng ký node. TS_AUTH_ONCE=true và volume state giữ node hiện có nên đổi key không tự re-auth node Running, và revoke auth key không tự thu hồi node đã đăng ký. Khi cần thu hồi node bị lộ state/key, xử lý node trong admin console và đăng ký lại có kiểm soát; kiểm tra lại DNSName/PUBLIC_BASE_URL. Không xóa state chỉ để xoay auth key.
- OAuth/merchant/Resend: cập nhật portal provider và env đồng bộ, giữ return/IPN đúng bảng mục 2; thử sandbox trước real payment. Không đưa secret VM vào GitHub.

## 9. Dùng domain riêng sau này

Khi có domain riêng, chuyển lớp public lại Cloudflare Tunnel với route `/api` và `/media` tới backend (giữ path), còn lại frontend. Tắt Funnel/connector Tailscale công khai trong cửa sổ bảo trì; thay service ingress và cấu hình token tương ứng, giữ DB/upload/backup/state app. Đổi PUBLIC_BASE_URL trên VM và repository variable, build lại frontend, cập nhật Modal backend URL và toàn bộ callback provider, rồi kiểm thử auth/payment/Zobot. Không thể chỉ đổi PUBLIC_BASE_URL sang domain riêng mà vẫn dùng nguyên Funnel: Funnel chỉ phục vụ DNS domain của tailnet.

Nguồn chính thức: [Tailscale Funnel và giới hạn](https://tailscale.com/docs/features/tailscale-funnel), [Tailscale Docker parameters](https://tailscale.com/docs/features/containers/docker/docker-params), [Docker Tailscale guide/TS_CERT_DOMAIN](https://tailscale.com/blog/docker-tailscale-guide), [Serve proxy prefix](https://github.com/tailscale/tailscale/issues/6571), [Personal plan](https://tailscale.com/pricing), [Docker Ubuntu ARM64](https://docs.docker.com/engine/install/ubuntu/), [Next standalone](https://nextjs.org/docs/app/api-reference/config/next-config-js/output).

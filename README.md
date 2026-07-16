<p align="center">
    <img src="./images/logo_cinema.png" alt="Cinema Booking Logo" width="250"/>
</p>

<h1 align="center">
🎬 Cinema Booking System
</h1>

<h3 align="center">
Modern Full-Stack Online Movie Ticket Booking Platform
</h3>

<p align="center">
Hệ thống đặt vé xem phim trực tuyến được phát triển bằng <strong>Spring Boot</strong>, <strong>Next.js</strong> và <strong>MySQL</strong>.
</p>

<p align="center">
Mục tiêu của dự án là xây dựng một nền tảng đặt vé hiện đại, giúp người dùng dễ dàng tìm kiếm phim, lựa chọn suất chiếu, đặt ghế và thanh toán trực tuyến với giao diện thân thiện cùng hệ thống quản trị đầy đủ chức năng.
</p>

<p align="center">
    <img src="https://img.shields.io/badge/Status-Development-2196F3?style=for-the-badge">
    <img src="https://img.shields.io/badge/Backend-Spring%20Boot-6DB33F?style=for-the-badge&logo=springboot&logoColor=white">
    <img src="https://img.shields.io/badge/Frontend-Next.js-000000?style=for-the-badge&logo=nextdotjs">
    <img src="https://img.shields.io/badge/Database-MySQL-4479A1?style=for-the-badge&logo=mysql&logoColor=white">
    <img src="https://img.shields.io/badge/Build-Maven-C71A36?style=for-the-badge&logo=apachemaven&logoColor=white">
    <img src="https://img.shields.io/badge/Java-21-orange?style=for-the-badge&logo=openjdk">
</p>

---

# <img src="https://api.iconify.design/fa6-solid:book.svg" width="24" valign="middle"> Giới thiệu dự án

**Cinema Booking System** là hệ thống đặt vé xem phim trực tuyến được xây dựng theo mô hình **Full-Stack Web Application**.

Dự án mô phỏng quy trình đặt vé thực tế tại các rạp chiếu phim, cho phép khách hàng dễ dàng tìm kiếm phim, lựa chọn suất chiếu, vị trí ghế, thực hiện đặt vé và thanh toán trực tuyến thông qua giao diện thân thiện và trực quan.

Ngoài ra, hệ thống còn cung cấp **Trang quản trị (Admin Dashboard)** với đầy đủ chức năng quản lý:

- 🎬 Quản lý phim
- 🏷️ Quản lý thể loại
- 🏢 Quản lý rạp chiếu
- 🎞️ Quản lý phòng chiếu
- 💺 Quản lý ghế
- 🕒 Quản lý suất chiếu
- 🎟️ Quản lý đặt vé
- 👥 Quản lý người dùng
- 📈 Quản lý doanh thu
- 👨‍💼 Quản lý ca làm của nhân viên
- 📅 Lập lịch làm việc theo từng chi nhánh

Dự án được phát triển nhằm mục đích học tập, nghiên cứu kiến trúc phần mềm và xây dựng một hệ thống quản lý rạp chiếu phim có quy mô gần với thực tế, đáp ứng các nghiệp vụ thường gặp trong doanh nghiệp.

---

# <img src="https://api.iconify.design/fa6-solid:bullseye.svg" width="24" valign="middle"> Mục tiêu dự án

- Xây dựng hệ thống đặt vé xem phim trực tuyến hoàn chỉnh.
- Áp dụng kiến trúc **Spring MVC** trong Backend.
- Thiết kế **RESTful API** theo chuẩn.
- Xây dựng giao diện hiện đại bằng **Next.js**.
- Quản lý dữ liệu bằng **MySQL**.
- Áp dụng xác thực và phân quyền người dùng.
- Tối ưu trải nghiệm người dùng trong quá trình đặt vé.
- Xây dựng hệ thống có khả năng mở rộng, dễ bảo trì và phát triển trong tương lai.

---

# <img src="https://api.iconify.design/fa6-solid:users.svg" width="24" valign="middle"> Thành viên & Phân công công việc

Dự án được thực hiện theo hình thức **đồ án nhóm** với **04 thành viên**. Mỗi thành viên đảm nhận một nhóm chức năng riêng nhằm hoàn thiện hệ thống theo đúng tiến độ và mục tiêu đề ra.

Trong quá trình phát triển, ngoài việc hoàn thành các chức năng được phân công, các thành viên còn phối hợp hỗ trợ lẫn nhau trong việc tích hợp hệ thống, kiểm thử và xử lý lỗi phát sinh.

Với vai trò của mình, tôi không chỉ hoàn thành các module được giao mà còn tham gia:

- Phát triển các chức năng thuộc phạm vi phụ trách.
- Hỗ trợ tích hợp giữa Backend và Frontend.
- Hỗ trợ xử lý lỗi (Bug Fixing) trong quá trình phát triển.
- Hỗ trợ các thành viên hoàn thiện chức năng khi gặp khó khăn.
- Kiểm tra và đồng bộ mã nguồn trước khi tích hợp lên repository chung.

---

## Danh sách thành viên

<!-- Thêm ảnh nhóm tại đây -->

<p align="center">
    <img src="./images/task_fe.png" width="900">
</p>

| Thành viên | Vai trò | Công việc |
|------------|----------|-----------|
| Duy Anh | Team Leader | Backend, Database |
| Huỳnh Hậu | Full Stack Developer | Backend, Frontend, Integration, Bug Fixing |
| Ngọc Lữ + Huỳnh Hậu | Frontend Developer | Giao diện người dùng |
| Minh Phat + Ngọc Lữ + Duy Anh + Huỳnh Hậu | Backend Developer | API & Business Logic |

---

# <img src="https://api.iconify.design/fa6-solid:gears.svg" width="24" valign="middle"> Công nghệ sử dụng

Dự án được xây dựng theo mô hình **Client - Server Architecture**, trong đó Backend và Frontend được phát triển độc lập và giao tiếp với nhau thông qua **RESTful API**.

## Backend

| Công nghệ | Vai trò |
|-----------|----------|
| <img src="https://api.iconify.design/logos:java.svg" width="20"> **Java 21** | Ngôn ngữ lập trình chính của hệ thống Backend. |
| <img src="https://api.iconify.design/logos:spring-icon.svg" width="20"> **Spring Boot** | Xây dựng RESTful API, xử lý Business Logic và quản lý Dependency Injection. |
| <img src="https://api.iconify.design/fa6-solid:database.svg" width="20"> **JDBC** | Kết nối và thao tác cơ sở dữ liệu bằng JDBC thuần, không sử dụng ORM. |
| <img src="https://api.iconify.design/fa6-solid:code.svg" width="20"> **SQL** | Toàn bộ truy vấn được xây dựng bằng SQL thuần nhằm tối ưu hiệu năng và kiểm soát câu lệnh. |
| <img src="https://api.iconify.design/logos:mysql.svg" width="20"> **MySQL** | Hệ quản trị cơ sở dữ liệu của hệ thống. |
| <img src="https://api.iconify.design/logos:apache-maven.svg" width="20"> **Maven** | Quản lý thư viện và Build Project. |
| <img src="https://api.iconify.design/logos:swagger.svg" width="20"> **Swagger (OpenAPI)** | Tài liệu hóa và kiểm thử RESTful API. |

---

## Frontend

| Công nghệ | Vai trò |
|-----------|----------|
| <img src="https://api.iconify.design/logos:nextjs-icon.svg" width="20"> **Next.js** | Xây dựng giao diện người dùng và quản lý Routing. |
| <img src="https://api.iconify.design/logos:react.svg" width="20"> **React** | Phát triển các UI Components. |
| <img src="https://api.iconify.design/logos:typescript-icon.svg" width="20"> **TypeScript** | Kiểm tra kiểu dữ liệu và tăng khả năng bảo trì mã nguồn. |
| <img src="https://api.iconify.design/logos:tailwindcss-icon.svg" width="20"> **Tailwind CSS** | Thiết kế giao diện hiện đại và Responsive. |
| <img src="https://api.iconify.design/simple-icons:tanstackquery.svg" width="20"> **TanStack Query** | Quản lý trạng thái dữ liệu từ Server, Cache và đồng bộ dữ liệu API. |
| <img src="https://api.iconify.design/logos:axios.svg" width="20"> **Axios** | Giao tiếp với Backend thông qua RESTful API. |

---

## Công cụ phát triển

| Công cụ | Vai trò |
|---------|----------|
| <img src="https://api.iconify.design/logos:spring-icon.svg" width="20"> **Spring Tool Suite (STS)** | Phát triển Backend Spring Boot. |
| <img src="https://api.iconify.design/logos:visual-studio-code.svg" width="20"> **Visual Studio Code** | Phát triển Frontend Next.js. |
| <img src="https://api.iconify.design/logos:git-icon.svg" width="20"> **Git** | Quản lý phiên bản mã nguồn. |
| <img src="https://api.iconify.design/logos:github-icon.svg" width="20"> **GitHub** | Quản lý và cộng tác phát triển dự án. |
| <img src="https://api.iconify.design/logos:postman-icon.svg" width="20"> **Postman** | Kiểm thử RESTful API. |
| <img src="https://api.iconify.design/logos:mysql.svg" width="20"> **DBeaver** | Quản lý và thao tác cơ sở dữ liệu MySQL. |

---


# <img src="https://api.iconify.design/fa6-solid:diagram-project.svg" width="24" valign="middle"> Luồng hoạt động của hệ thống

Hệ thống được xây dựng theo mô hình **Role-Based Access Control (RBAC)**. Sau khi người dùng đăng nhập thành công, hệ thống sẽ kiểm tra vai trò (Role) và điều hướng đến giao diện phù hợp.

```mermaid
flowchart TD

User["fa:fa-user Người dùng"]

User --> Login["fa:fa-right-to-bracket Đăng nhập"]

Login --> Auth{"fa:fa-lock Xác thực"}

Auth -->|Thành công| Role{"fa:fa-user-shield Phân quyền"}

Auth -->|Thất bại| Failed["fa:fa-circle-xmark Đăng nhập thất bại"]

Role -->|Customer| Customer["fa:fa-film Cinema Booking Website"]

Role -->|Administrator| Admin["fa:fa-user-gear Admin Dashboard"]

Role -->|Manager / Staff| Manager["fa:fa-briefcase Management Dashboard"]
```
---

### Mô tả luồng

- **Customer**
  - Truy cập giao diện đặt vé.
  - Xem phim đang chiếu.
  - Đặt vé và thanh toán.
  - Quản lý thông tin cá nhân.
  - Theo dõi lịch sử đặt vé.

- **Administrator**
  - Quản lý toàn bộ hệ thống.
  - Quản lý người dùng.
  - Quản lý phim.
  - Quản lý thể loại.
  - Quản lý rạp.
  - Quản lý phòng chiếu.
  - Quản lý ghế.
  - Quản lý doanh thu.
  - Quản lý phân quyền.

- **Manager / Staff**
  - Quản lý hoạt động của chi nhánh.
  - Quản lý suất chiếu.
  - Quản lý lịch làm việc.
  - Kiểm tra đặt vé.
  - Hỗ trợ khách hàng.
  - Theo dõi doanh thu của chi nhánh.

---

# <img src="https://api.iconify.design/fa6-solid:user.svg" width="24" valign="middle"> Chức năng khách hàng (Customer)

Khách hàng là đối tượng sử dụng chính của hệ thống. Sau khi hoàn tất quá trình xác thực, người dùng có thể truy cập toàn bộ các chức năng của hệ thống như tìm kiếm phim, theo dõi lịch chiếu, đặt vé trực tuyến, sử dụng mã giảm giá, xem lịch sử giao dịch và quản lý thông tin cá nhân.

Toàn bộ quy trình được thiết kế theo hướng trực quan, đơn giản và tối ưu trải nghiệm người dùng.

---

## <img src="https://api.iconify.design/fa6-solid:right-to-bracket.svg" width="22"> Luồng xác thực (Authentication Flow)

Người dùng có thể đăng nhập nếu đã có tài khoản hoặc đăng ký tài khoản mới. Trong quá trình đăng ký, hệ thống sẽ gửi mã OTP đến Email để xác thực trước khi kích hoạt tài khoản.

```mermaid
flowchart LR

A[Truy cập Website]
    --> B{"Đã có tài khoản?"}

B -->|Có| C[Đăng nhập]

B -->|Chưa có| D[Đăng ký]

D --> E[Nhập thông tin]

E --> F[Gửi OTP Email]

F --> G[Xác thực OTP]

G --> H[Tạo tài khoản]

H --> C

C --> I[Trang chủ]
```

---

## <img src="https://api.iconify.design/fa6-solid:ticket.svg" width="22"> Luồng đặt vé (Booking Flow)

Sau khi đăng nhập thành công, khách hàng có thể lựa chọn bộ phim yêu thích, chọn rạp chiếu, suất chiếu và vị trí ghế trước khi tiến hành thanh toán.

```mermaid
flowchart LR

A[Trang chủ]
    --> B[Xem danh sách phim]

B --> C[Chọn phim]

C --> D[Chọn rạp]

D --> E[Chọn suất chiếu]

E --> F[Chọn ghế]

F --> G{"Sử dụng Voucher?"}

G -->|Có| H[Áp dụng Voucher]

G -->|Không| I[Thanh toán]

H --> I

I --> J[Đặt vé thành công]

J --> K[Vé của tôi]
```

---

## <img src="https://api.iconify.design/fa6-solid:user-gear.svg" width="22"> Luồng quản lý tài khoản (Account Flow)

Sau khi đặt vé thành công, người dùng có thể quản lý tài khoản và theo dõi toàn bộ lịch sử giao dịch của mình.

```mermaid
flowchart TD

A[Quản lý tài khoản]

A --> B[Cập nhật thông tin]

A --> C[Đổi mật khẩu]

A --> D[Vé của tôi]

A --> E[Lịch sử đặt vé]

A --> F[Xem thông tin vé]
```

---

# <img src="https://api.iconify.design/fa6-solid:list-check.svg" width="24" valign="middle"> Chức năng chính

## <img src="https://api.iconify.design/fa6-solid:right-to-bracket.svg" width="18"> Đăng ký & Đăng nhập

- Đăng ký tài khoản mới.
- Xác thực Email bằng OTP.
- Đăng nhập hệ thống.
- Đăng xuất.
- Quên mật khẩu.
- Đổi mật khẩu.
- Cập nhật thông tin cá nhân.

---

## <img src="https://api.iconify.design/fa6-solid:film.svg" width="18"> Quản lý phim

- Xem danh sách phim.
- Xem phim đang chiếu.
- Xem phim sắp chiếu.
- Xem thông tin chi tiết phim.
- Xem trailer.
- Xem hình ảnh giới thiệu.
- Tìm kiếm phim.
- Lọc phim theo thể loại.

---

## <img src="https://api.iconify.design/fa6-solid:calendar-days.svg" width="18"> Lịch chiếu

- Theo dõi lịch chiếu.
- Xem suất chiếu theo từng ngày.
- Xem khung giờ chiếu.
- Kiểm tra ghế còn trống.
- Lựa chọn rạp chiếu phù hợp.

---

## <img src="https://api.iconify.design/fa6-solid:ticket.svg" width="18"> Đặt vé trực tuyến

- Chọn phim.
- Chọn rạp.
- Chọn suất chiếu.
- Chọn vị trí ghế.
- Thanh toán trực tuyến.
- Nhận vé điện tử.

---

## <img src="https://api.iconify.design/fa6-solid:tags.svg" width="18"> Voucher & Khuyến mãi

- Áp dụng mã giảm giá.
- Kiểm tra Voucher hợp lệ.
- Tự động tính lại tổng tiền.
- Hiển thị số tiền được giảm.

---

## <img src="https://api.iconify.design/fa6-solid:star.svg" width="18"> Đánh giá phim

- Xem điểm đánh giá.
- Xem bình luận từ cộng đồng.
- Theo dõi mức độ yêu thích của bộ phim.
- Tham khảo đánh giá tích cực và tiêu cực.

---

## <img src="https://api.iconify.design/fa6-solid:newspaper.svg" width="18"> Tin tức điện ảnh

- Cập nhật phim mới.
- Theo dõi tin tức điện ảnh.
- Xem các chương trình khuyến mãi.
- Theo dõi sự kiện của rạp.

---

## <img src="https://api.iconify.design/fa6-solid:receipt.svg" width="18"> Quản lý vé

- Xem danh sách vé đã đặt.
- Xem chi tiết vé.
- Theo dõi lịch sử đặt vé.
- Kiểm tra thông tin suất chiếu.
- Kiểm tra thông tin ghế ngồi.

---

# <img src="https://api.iconify.design/fa6-solid:user-shield.svg" width="24" valign="middle"> Chức năng quản trị viên (Administrator)

**Administrator** là vai trò có quyền cao nhất trong hệ thống, chịu trách nhiệm quản lý toàn bộ hoạt động của nền tảng Cinema Booking. Quản trị viên có quyền truy cập và thao tác trên tất cả các module, từ quản lý nội dung, vận hành hệ thống, nhân sự cho đến theo dõi doanh thu của từng chi nhánh.

Ngoài việc quản lý dữ liệu, Administrator còn chịu trách nhiệm cấu hình hệ thống, phân quyền người dùng và giám sát toàn bộ hoạt động của các rạp chiếu phim.

---

## <img src="https://api.iconify.design/fa6-solid:diagram-project.svg" width="22"> Luồng hoạt động của Administrator

```mermaid
flowchart TD

A[Đăng nhập Admin]

A --> B[Admin Dashboard]

B --> C[Quản lý phim]

B --> D[Quản lý rạp chiếu]

B --> E[Quản lý suất chiếu]

B --> F[Quản lý người dùng]

B --> G[Quản lý nhân sự]

B --> H[Quản lý đánh giá]

B --> I[Quản lý vé]

B --> J[Quản lý doanh thu]

B --> K[Quản lý Voucher]

B --> L[Quản lý Tin tức]

B --> M[Theo dõi báo cáo & thống kê]
```

---

# <img src="https://api.iconify.design/fa6-solid:list-check.svg" width="24" valign="middle"> Chức năng chính

## <img src="https://api.iconify.design/fa6-solid:film.svg" width="18"> Quản lý phim

Administrator có thể quản lý toàn bộ thông tin phim trong hệ thống.

Bao gồm:

- Thêm phim mới.
- Cập nhật thông tin phim.
- Xóa phim.
- Quản lý banner.
- Quản lý trailer.
- Quản lý thể loại.
- Quản lý thời lượng.
- Quản lý trạng thái phim (Đang chiếu / Sắp chiếu / Ngừng chiếu).
- Phân phối phim đến từng rạp chiếu.

---

## <img src="https://api.iconify.design/fa6-solid:building.svg" width="18"> Quản lý rạp chiếu

Quản lý toàn bộ hệ thống rạp.

Bao gồm:

- Thêm rạp mới.
- Chỉnh sửa thông tin rạp.
- Quản lý chi nhánh.
- Quản lý phòng chiếu.
- Quản lý sơ đồ ghế.
- Quản lý trạng thái hoạt động của rạp.

---

## <img src="https://api.iconify.design/fa6-solid:calendar-days.svg" width="18"> Quản lý suất chiếu

Administrator có thể tạo và quản lý lịch chiếu cho từng rạp.

Bao gồm:

- Tạo suất chiếu.
- Cập nhật suất chiếu.
- Xóa suất chiếu.
- Gán phim cho từng suất chiếu.
- Thiết lập thời gian chiếu.
- Kiểm tra trùng lịch chiếu.

---

## <img src="https://api.iconify.design/fa6-solid:users.svg" width="18"> Quản lý người dùng

- Xem danh sách người dùng.
- Cập nhật thông tin người dùng.
- Khóa / Mở khóa tài khoản.
- Quản lý phân quyền.
- Theo dõi hoạt động người dùng.

---

## <img src="https://api.iconify.design/fa6-solid:user-tie.svg" width="18"> Quản lý nhân sự

Administrator có quyền quản lý toàn bộ nhân sự của hệ thống.

Bao gồm:

- Quản lý Manager.
- Quản lý Staff.
- Phân công chi nhánh.
- Theo dõi lịch làm việc.
- Cập nhật thông tin nhân viên.

---

## <img src="https://api.iconify.design/fa6-solid:ticket.svg" width="18"> Quản lý vé

- Theo dõi tất cả vé đã đặt.
- Kiểm tra trạng thái thanh toán.
- Quản lý lịch sử đặt vé.
- Tra cứu thông tin vé.
- Hỗ trợ xử lý các giao dịch phát sinh.

---

## <img src="https://api.iconify.design/fa6-solid:star.svg" width="18"> Quản lý đánh giá

Administrator có thể kiểm duyệt toàn bộ đánh giá của người dùng.

Bao gồm:

- Xem danh sách đánh giá.
- Ẩn đánh giá không phù hợp.
- Xóa đánh giá vi phạm.
- Theo dõi mức độ hài lòng của khách hàng.

---

## <img src="https://api.iconify.design/fa6-solid:money-bill-trend-up.svg" width="18"> Quản lý doanh thu

Theo dõi doanh thu của toàn bộ hệ thống và từng chi nhánh.

Bao gồm:

- Doanh thu theo ngày.
- Doanh thu theo tháng.
- Doanh thu theo năm.
- Doanh thu theo chi nhánh.
- Thống kê phim bán chạy.
- Thống kê số lượng vé đã bán.

---

## <img src="https://api.iconify.design/fa6-solid:tags.svg" width="18"> Quản lý Voucher

- Tạo Voucher.
- Cập nhật Voucher.
- Thiết lập thời gian áp dụng.
- Thiết lập số lượng sử dụng.
- Theo dõi lịch sử sử dụng Voucher.

---

## <img src="https://api.iconify.design/fa6-solid:newspaper.svg" width="18"> Quản lý tin tức

- Đăng bài viết mới.
- Cập nhật bài viết.
- Xóa bài viết.
- Quản lý banner quảng bá.
- Quản lý chương trình khuyến mãi.

---

## <img src="https://api.iconify.design/fa6-solid:chart-line.svg" width="18"> Báo cáo & Thống kê

Administrator có thể theo dõi tình hình hoạt động của toàn bộ hệ thống thông qua Dashboard.

Bao gồm:

- Thống kê số lượng người dùng.
- Thống kê số lượng vé bán.
- Thống kê doanh thu.
- Thống kê phim được đặt nhiều nhất.
- Thống kê rạp hoạt động hiệu quả.
- Theo dõi các chỉ số vận hành của hệ thống.

---

# <img src="https://api.iconify.design/fa6-solid:user-tie.svg" width="24" valign="middle"> Chức năng quản lý chi nhánh (Manager)

**Manager** là người chịu trách nhiệm quản lý và vận hành **một chi nhánh rạp chiếu phim**. Khác với Administrator, Manager chỉ có quyền truy cập và thao tác trên dữ liệu thuộc chi nhánh mà mình được phân công quản lý.

Manager chịu trách nhiệm điều phối hoạt động hàng ngày của chi nhánh, quản lý nhân sự, theo dõi doanh thu, hỗ trợ khách hàng tại quầy và đảm bảo hoạt động của rạp diễn ra ổn định.

---

## <img src="https://api.iconify.design/fa6-solid:diagram-project.svg" width="22"> Luồng hoạt động của Manager

```mermaid
flowchart TD

A[Đăng nhập Manager]

A --> B[Manager Dashboard]

B --> C[Quản lý nhân viên]

B --> D[Quản lý lịch làm việc]

B --> E[Theo dõi doanh thu chi nhánh]

B --> F[Thanh toán tại quầy]

B --> G[Quản lý bài viết]

B --> H[Theo dõi báo cáo chi nhánh]
```

---

# <img src="https://api.iconify.design/fa6-solid:list-check.svg" width="24" valign="middle"> Chức năng chính

## <img src="https://api.iconify.design/fa6-solid:users.svg" width="18"> Quản lý nhân viên

Manager chỉ được phép quản lý nhân viên thuộc **chi nhánh mình phụ trách**.

Bao gồm:

- Tạo tài khoản cho nhân viên.
- Cập nhật thông tin nhân viên.
- Khóa / Mở khóa tài khoản nhân viên.
- Theo dõi danh sách nhân viên.
- Phân công nhân viên theo từng bộ phận.

---

## <img src="https://api.iconify.design/fa6-solid:calendar-days.svg" width="18"> Quản lý lịch làm việc

Manager có thể phân công và sắp xếp lịch làm việc cho nhân viên tại chi nhánh.

Bao gồm:

- Tạo ca làm việc.
- Phân công nhân viên theo ca.
- Cập nhật lịch làm việc.
- Theo dõi lịch làm việc trong ngày.
- Điều chỉnh ca làm khi cần thiết.

---

## <img src="https://api.iconify.design/fa6-solid:money-bill-trend-up.svg" width="18"> Theo dõi doanh thu chi nhánh

Manager chỉ được xem dữ liệu doanh thu của **chi nhánh đang quản lý**.

Bao gồm:

- Doanh thu theo ngày.
- Doanh thu theo tháng.
- Doanh thu theo năm.
- Thống kê số lượng vé đã bán.
- Theo dõi hiệu suất hoạt động của chi nhánh.

---

## <img src="https://api.iconify.design/fa6-solid:qrcode.svg" width="18"> Thanh toán tại quầy

Manager có thể hỗ trợ khách hàng thanh toán trực tiếp tại quầy.

Bao gồm:

- Tạo đơn đặt vé tại quầy.
- Quét mã QR để thanh toán.
- Xác nhận thanh toán thành công.
- In hoặc gửi vé điện tử cho khách hàng.
- Kiểm tra trạng thái giao dịch.

---

## <img src="https://api.iconify.design/fa6-solid:newspaper.svg" width="18"> Quản lý bài viết

Manager có thể đăng tải nội dung dành riêng cho chi nhánh.

Bao gồm:

- Đăng bài viết mới.
- Chỉnh sửa bài viết.
- Xóa bài viết.
- Đăng thông báo.
- Đăng chương trình khuyến mãi của chi nhánh.
- Quản lý nội dung hiển thị trên trang chi nhánh.

---

## <img src="https://api.iconify.design/fa6-solid:chart-column.svg" width="18"> Báo cáo chi nhánh

Manager có thể theo dõi các chỉ số hoạt động của chi nhánh thông qua Dashboard.

Bao gồm:

- Thống kê lượng khách hàng.
- Thống kê số lượng vé bán.
- Doanh thu theo từng khoảng thời gian.
- Phim được đặt nhiều nhất tại chi nhánh.
- Theo dõi hiệu quả hoạt động của nhân viên.

---

## <img src="https://api.iconify.design/fa6-solid:shield-halved.svg" width="18"> Giới hạn quyền hạn

Manager **không có quyền**:

- Quản lý dữ liệu của các chi nhánh khác.
- Quản lý Administrator.
- Xem doanh thu toàn hệ thống.
- Phân quyền Administrator.
- Thay đổi cấu hình hệ thống.
- Truy cập dữ liệu ngoài phạm vi chi nhánh được phân công.

---

# <img src="https://api.iconify.design/fa6-solid:user-group.svg" width="24" valign="middle"> Chức năng nhân viên (Staff)

**Staff** là nhóm nhân viên làm việc tại từng chi nhánh của rạp chiếu phim. Mỗi nhân viên được phân công một hoặc nhiều **Position (Chức vụ)** khác nhau, từ đó hệ thống sẽ tự động cấp quyền truy cập tương ứng.

Khác với **Administrator** và **Manager**, nhân viên chỉ được phép thao tác trên các chức năng phục vụ công việc hằng ngày và chỉ trong phạm vi chi nhánh được phân công.

---

## <img src="https://api.iconify.design/fa6-solid:diagram-project.svg" width="22"> Luồng hoạt động của Staff

```mermaid
flowchart TD

A[Đăng nhập]

A --> B[Staff Dashboard]

B --> C[Xem lịch làm việc]

B --> D[Đăng ký ca cuối tuần]

B --> E[Xin đổi ca]

B --> F[Xin đi làm muộn]

B --> G[Xin nghỉ khẩn cấp]

B --> H{Position}

H -->|Ticket Staff| I[Thanh toán tại quầy]

I --> J[Quét QR thanh toán]

J --> K[In / Gửi vé]

H -->|Khác| L[Không có quyền truy cập]
```

---

# <img src="https://api.iconify.design/fa6-solid:list-check.svg" width="24" valign="middle"> Chức năng chính

## <img src="https://api.iconify.design/fa6-solid:id-badge.svg" width="18"> Quản lý Position

Hệ thống hỗ trợ nhiều vị trí công việc khác nhau trong một chi nhánh.

Ví dụ:

- Ticket Staff (Nhân viên bán vé)
- Customer Service (Chăm sóc khách hàng)
- Cinema Staff (Nhân viên vận hành)
- Cleaning Staff (Nhân viên vệ sinh)
- Security (Bảo vệ)

Mỗi Position sẽ được cấp quyền truy cập khác nhau theo đúng nghiệp vụ.

---

## <img src="https://api.iconify.design/fa6-solid:calendar-days.svg" width="18"> Lịch làm việc

Nhân viên có thể theo dõi lịch làm việc được Manager phân công.

Bao gồm:

- Xem lịch làm việc cá nhân.
- Theo dõi ca làm trong tuần.
- Kiểm tra trạng thái ca làm.
- Nhận thông báo khi lịch làm việc được cập nhật.

---

## <img src="https://api.iconify.design/fa6-solid:calendar-plus.svg" width="18"> Đăng ký ca cuối tuần

Nhân viên được phép đăng ký làm thêm **vào Thứ Bảy và Chủ Nhật** nếu có nhu cầu.

Bao gồm:

- Đăng ký ca làm cuối tuần.
- Hủy đăng ký trước thời hạn.
- Theo dõi trạng thái phê duyệt từ Manager.

---

## <img src="https://api.iconify.design/fa6-solid:people-arrows.svg" width="18"> Xin đổi ca làm

Nhân viên có thể gửi yêu cầu đổi ca với nhân viên khác.

Bao gồm:

- Chọn ca cần đổi.
- Chọn người thay ca.
- Gửi yêu cầu đổi ca.
- Theo dõi trạng thái phê duyệt.

---

## <img src="https://api.iconify.design/fa6-solid:clock.svg" width="18"> Xin đi làm muộn

Trong trường hợp phát sinh, nhân viên có thể gửi yêu cầu đi làm muộn.

Bao gồm:

- Chọn ca làm.
- Nhập thời gian dự kiến đến.
- Gửi lý do.
- Chờ Manager phê duyệt.

---

## <img src="https://api.iconify.design/fa6-solid:triangle-exclamation.svg" width="18"> Xin nghỉ khẩn cấp

Khi có sự cố đột xuất, nhân viên có thể gửi yêu cầu nghỉ khẩn.

Bao gồm:

- Gửi yêu cầu nghỉ.
- Đính kèm lý do (nếu cần).
- Theo dõi trạng thái xét duyệt.
- Nhận thông báo từ Manager.

---

## <img src="https://api.iconify.design/fa6-solid:cash-register.svg" width="18"> Thanh toán tại quầy (Theo Position)

Chức năng này **chỉ hiển thị đối với nhân viên có Position là Ticket Staff**.

Bao gồm:

- Tạo đơn bán vé tại quầy.
- Chọn suất chiếu.
- Chọn ghế ngồi.
- Quét mã QR để thanh toán.
- Xác nhận giao dịch.
- In hoặc gửi vé điện tử cho khách hàng.

> **Lưu ý:** Các Position khác sẽ không nhìn thấy chức năng này trên Dashboard.

---

## <img src="https://api.iconify.design/fa6-solid:shield-halved.svg" width="18"> Giới hạn quyền hạn

Nhân viên **không có quyền**:

- Quản lý người dùng.
- Quản lý phim.
- Quản lý suất chiếu.
- Quản lý doanh thu.
- Quản lý nhân sự.
- Truy cập dữ liệu của các chi nhánh khác.
- Thay đổi cấu hình hệ thống.

---
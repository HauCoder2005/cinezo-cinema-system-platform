# Chuyển Java 25 và Spring Boot 3.5 cho Backend

**Agent:** Codex · **Role:** Senior Backend Engineer · **Branch:** `main` (Git không cho ghi refs) · **Status:** `IN_PROGRESS` · **Ngày:** 2026-12-04

## AS-IS và nguyên nhân

Shell không có `java`, `javac`, `mvn` trên PATH và `JAVA_HOME` rỗng; `./mvnw` dừng trước khi chạy Maven. JDK thực tế nằm trong IntelliJ JBR: `/opt/intellij/jbr`, bản `25.0.4.1`; Maven Wrapper `3.9.11`, Maven đi kèm IntelliJ `3.9.16`. `pom.xml` cũ dùng Spring Boot 4.0.0, `<java.version>21</java.version>`, `spring-boot-starter-webmvc`, Connector/J `mysql:mysql-connector-java:8.0.33`, springdoc 2.3.0 và servlet API 5.0.0 khai báo riêng. Không có cấu hình Maven Compiler `source/target/release` xung đột.

Nguyên nhân lệnh Maven trước đây thất bại là `JAVA_HOME`/PATH, không phải JDK 25 không biên dịch được Java 21. Với JBR 25 và POM cũ, `./mvnw -o -Dmaven.repo.local=/tmp/cinezo-m2 clean compile -q` **PASS**. Maven cache ở `/home/codeser_dev/.m2/repository` là read-only trong sandbox; bản sao tạm ở `/tmp/cinezo-m2` cho phép Maven ghi metadata và tải dependency. Lần đầu `dependency:tree` thất bại do cache mặc định read-only; chạy lại qua repo tạm **PASS**.

## Quyết định tương thích và thay đổi

Nguồn đối chiếu: [Spring Boot 3.5.16 system requirements](https://docs.spring.io/spring-boot/3.5/system-requirements.html) xác nhận hỗ trợ Java 25 và Maven ≥3.6.3; [springdoc compatibility matrix](https://springdoc.org/v2/faq.html) đặt Boot 3.5 với springdoc 2.8–2.10; [Spring Boot managed coordinates](https://docs.spring.io/spring-boot/3.5/appendix/dependency-versions/coordinates.html) quản lý Connector/J 9.7.0; [MySQL Connector/J 9.7 release note](https://dev.mysql.com/doc/relnotes/connector-j/en/news-9-7-0.html) nêu hỗ trợ MySQL Server 8.0 trở lên. Đây là tương thích được tài liệu công bố, chưa thay thế kiểm thử với MySQL 8.4 của Cinezo.

| Thành phần | Trước | Sau | Lý do |
|---|---|---|---|
| Spring Boot parent | 4.0.0 | 3.5.16 | Target 3.5.x đã duyệt, hỗ trợ JDK 25 |
| Java release | 21 | 25 | Target đã duyệt; chỉ dùng `java.version` của parent |
| Web starter | `spring-boot-starter-webmvc` | `spring-boot-starter-web` | Starter tương ứng của Boot 3.5 |
| Tomcat | dependency `provided` riêng | qua web starter | Executable jar dùng embedded server theo BOM |
| Servlet API | 5.0.0 pin riêng | qua web starter | Tránh xung đột với Boot 3.5/Tomcat 10.1 |
| MySQL JDBC | tọa độ cũ + version pin | `com.mysql:mysql-connector-j`, runtime, BOM 9.7.0 | Dependency do Boot quản lý |
| springdoc | 2.3.0 | 2.10.1 | Bản tương thích Boot 3.5 theo matrix |
| JUnit/Mockito/Lombok | BOM cũ | BOM Boot 3.5 | Dependency tree: JUnit 5.12.2, Mockito 5.17.0, Lombok 1.18.46 |

Các dependency JJWT, Cloudinary, Resend, ZXing và ArchUnit giữ nguyên vì chưa có bằng chứng cần đổi trong task này. Chưa thêm JPA, Flyway, Spring Session JDBC hay Testcontainers: migration/schema và authentication migration phải xử lý độc lập; thêm dependency chưa dùng sẽ không tạo runtime foundation giả.

## Luồng kiểm chứng

```mermaid
flowchart LR
    A[JBR 25] --> B[Maven Wrapper 3.9.11]
    B --> C[Spring Boot 3.5.16 BOM]
    C --> D[Compile Java release 25]
    D --> E[Unit và H2 context tests]
    E --> F[MySQL + Flyway gate còn chặn]
```

`JAVA_HOME=/opt/intellij/jbr` và PATH JBR được truyền trực tiếp cho lệnh Maven; không thay đổi cấu hình máy của người dùng. `maven.compiler.release` effective là **25**; class `CinemaBookingBeApplication` có major version **69**. Build compile và test-compile đều **PASS** sau migration. Dependency tree sau migration xác nhận Spring Security 6.5.11, Connector/J 9.7.0, springdoc 2.10.1, ArchUnit 1.4.2.

## Test và giới hạn

| Gate | Kết quả thực tế |
|---|---|
| JDK/Maven diagnostic | PASS qua đường dẫn JBR; shell mặc định chưa được cấu hình |
| `clean compile` trên POM cũ với JDK 25 | PASS |
| `clean compile`, `clean test-compile` trên Boot 3.5/Java 25 | PASS |
| `package -DskipTests` | PASS; executable jar manifest có `Start-Class: com.cinezo.CinemaBookingBeApplication`, `Spring-Boot-Version: 3.5.16`. Đây là packaging gate, không phải test hoặc startup gate. |
| Unit chọn lọc `RefreshTokenServiceTest`, `AuthCookieServiceTest`, `GlobalExceptionHandlerTest` | PASS, 19/19 |
| Full `clean test` sau YAML và test cấu hình | FAIL, 95 test: 92 PASS, 3 FAIL, 0 ERROR |
| 3 failures | ArchUnit: chưa có `com.cinezo.modules`, cycle rule chưa có class để kiểm, `PaymentController` phụ thuộc `BookingRepository` trực tiếp |
| Spring context test với H2 profile `test` | PASS, 1/1; không chứng minh MySQL runtime |
| MySQL 8.4 + Flyway migration, prod startup, Testcontainers | BLOCKED/NOT RUN; migration files và schema compatibility chưa sẵn sàng |

Không làm yếu architecture test để đạt PASS. Không đổi JWT sang session JDBC trong compatibility task này. Thay đổi source duy nhất ngoài POM thuộc cấu hình được mô tả tại [YAML và secrets](yaml-configuration.md). API route, DB query và business logic không đổi do framework migration.

**Exact next action:** xác minh migration files từ Database Redesign, thêm Flyway theo schema được duyệt, sửa JDBC mapping từng feature rồi kiểm thử MySQL 8.4/Testcontainers. Khi chuẩn hóa package by feature, giải quyết 3 architecture failures và chạy lại full suite. Trước đó có thể tiếp tục unit test độc lập, không tuyên bố application startup production đã PASS.

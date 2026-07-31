# Phase 02A — Test Environment and Spring Context Stabilization Report

## 1. Phase Objective

The objective of Phase 02A is to establish an isolated, test-safe environment allowing the Spring Boot application context to load cleanly without requiring external network connectivity, live MySQL databases, or production credentials.

---

## 2. Documents Reviewed

- `docs/backend-audit-report.md`
- `docs/backend-refactoring-plan.md`
- `docs/phase-01-build-code-hygiene-report.md`

---

## 3. Original Test Failure

- **Command:** `./mvnw clean test`
- **Error Message:** `org.springframework.util.PlaceholderResolutionException: Could not resolve placeholder 'cloudinary.cloud-name' in value "${cloudinary.cloud-name}"`
- **Root Cause:** Missing `src/main/resources/application.properties` in the repository and unconfigured environment variables during Spring context bootstrap.

---

## 4. Configuration Property Inventory

| Property Name | Referencing Class | Required at Startup | Sensitive | External Integration | Test Strategy |
| :--- | :--- | :---: | :---: | :---: | :--- |
| `cloudinary.cloud-name` | `CloudinaryConfig.java` | Yes | No | Cloudinary | Dummy value in `application-test.properties` |
| `cloudinary.api-key` | `CloudinaryConfig.java` | Yes | Yes | Cloudinary | Dummy value in `application-test.properties` |
| `cloudinary.api-secret` | `CloudinaryConfig.java` | Yes | Yes | Cloudinary | Dummy value in `application-test.properties` |
| `vnpay.tmnCode` | `PaymentService.java` | Yes | Yes | VNPay | Dummy value in `application-test.properties` |
| `vnpay.hashSecret` | `PaymentService.java` | Yes | Yes | VNPay | Dummy value in `application-test.properties` |
| `vnpay.payUrl` | `PaymentService.java` | Yes | No | VNPay | Sandbox URL in `application-test.properties` |
| `vnpay.returnUrl` | `PaymentService.java` | Yes | No | VNPay | Localhost URL in `application-test.properties` |
| `momo.partner-code` | `PaymentService.java` | Yes | Yes | MoMo | Dummy value in `application-test.properties` |
| `momo.access-key` | `PaymentService.java` | Yes | Yes | MoMo | Dummy value in `application-test.properties` |
| `momo.secret-key` | `PaymentService.java` | Yes | Yes | MoMo | Dummy value in `application-test.properties` |
| `momo.endpoint` | `PaymentService.java` | Yes | No | MoMo | Sandbox URL in `application-test.properties` |
| `momo.return-url` | `PaymentService.java` | Yes | No | MoMo | Localhost URL in `application-test.properties` |
| `momo.ipn-url` | `PaymentService.java` | Yes | No | MoMo | Localhost URL in `application-test.properties` |
| `jwt.secret` | `JwtService.java` | Yes | Yes | Spring Security | 256-bit test secret in `application-test.properties` |
| `jwt.access.expiration` | `JwtService.java` | Yes | No | Spring Security | `86400000` ms in `application-test.properties` |
| `jwt.refresh.expiration` | `JwtService.java` | Yes | No | Spring Security | `604800000` ms in `application-test.properties` |
| `app.upload.dir` | `StaticResourceConfig`, `MovieService`, etc. | Yes | No | File Storage | `target/test-uploads` in `application-test.properties` |
| `app.upload.public-prefix` | `StaticResourceConfig`, `MovieService`, etc. | Yes | No | File Storage | `/media` in `application-test.properties` |
| `resend.api.key` | `ResendClient.java` | Yes | Yes | Resend | Dummy key placeholder in `application-test.properties` |
| `resend.email.from` | `ResendClient.java` | Yes | No | Resend | `test@cinema.com` in `application-test.properties` |
| `spring.mail.host` | `EmailService.java` | Yes | No | SMTP Mail | `localhost` in `application-test.properties` |
| `spring.mail.port` | `EmailService.java` | Yes | No | SMTP Mail | `1025` in `application-test.properties` |

---

## 5. Startup Side-Effect Inventory

| Component / Runner | Method / Trigger | Startup Action | Test Profile Guard Strategy |
| :--- | :--- | :--- | :--- |
| `DatabaseSeeder` | `CommandLineRunner` | Seeds admin account into DB | Annotated `@Profile("!test")` to disable DB seed in tests |
| `ScheduleRepository` | `@PostConstruct` | `ALTER TABLE staff_schedule` | Pre-created `staff_schedule` table in `schema-test.sql` |
| `UserNotificationRepository` | `@PostConstruct` | `CREATE TABLE user_notification` | Pre-created `user_notification` table in `schema-test.sql` |
| `StaffScheduleSwapRequestRepository` | `@PostConstruct` | `CREATE TABLE staff_schedule_swap_request` | Pre-created swap table in `schema-test.sql` |
| `StaffScheduleUrgentRequestRepository` | `@PostConstruct` | `CREATE TABLE staff_schedule_urgent_request` | Pre-created urgent table in `schema-test.sql` |
| `BookingScheduler` | `@Scheduled` | Auto-cancels expired bookings | `spring.scheduling.enabled=false` in test profile |
| `SeatScheduledTasks` | `@Scheduled` | Auto-releases expired held seats | `spring.scheduling.enabled=false` in test profile |

---

## 6. Test Profile Design

- Created `src/test/resources/application-test.properties` containing all required placeholder properties.
- Activated profile via `@ActiveProfiles("test")` on `CinemaBookingBeApplicationTests.java`.

---

## 7. Database Test Strategy

- Integrated an isolated in-memory **H2 Database** (`jdbc:h2:mem:cinema_test;MODE=MySQL;NON_KEYWORDS=USER;DB_CLOSE_DELAY=-1`).
- Included `src/test/resources/schema-test.sql` to initialize required schema tables cleanly during context startup.
- Zero network connections or live MySQL database instances required during tests.

---

## 8. External Integration Isolation

- **Cloudinary:** Provided non-production dummy credentials; no Cloudinary API calls initiated.
- **VNPay / MoMo:** Provided test placeholder keys; zero gateway network requests executed.
- **Resend / Spring Mail:** Provided dummy keys and localhost SMTP settings; zero emails delivered.

---

## 9. Scheduled Task Isolation

- Added `spring.scheduling.enabled=false` in `application-test.properties` to ensure zero background execution during context bootstrap.

---

## 10. Files Created

1. `src/test/resources/application-test.properties`
2. `src/test/resources/schema-test.sql`
3. `docs/phase-02a-test-environment-stabilization-report.md`

---

## 11. Files Modified

1. `src/test/java/CinemaBooking/Group2/CinemaBookingBeApplicationTests.java` (Added `@ActiveProfiles("test")`)
2. `pom.xml` (Added test-scoped H2 dependency `<scope>test</scope>`)

---

## 12. Production Files Modified

1. `src/main/java/CinemaBooking/Group2/config/DatabaseSeeder.java`
   - **Change:** Added `@Profile("!test")` annotation to prevent seeder execution during tests against empty H2 test database. Production behavior remains identical.

---

## 13. Test Dependencies Added

```xml
<dependency>
    <groupId>com.h2database</groupId>
    <artifactId>h2</artifactId>
    <scope>test</scope>
</dependency>
```

---

## 14. Dummy Test Properties Added

- `cloudinary.cloud-name`
- `cloudinary.api-key`
- `cloudinary.api-secret`
- `vnpay.tmnCode`
- `vnpay.hashSecret`
- `momo.partner-code`
- `momo.access-key`
- `momo.secret-key`
- `jwt.secret`
- `resend.api.key`

---

## 15. Security and Secret Verification

- Verified no production credentials or real secrets were added or committed.
- Production configuration requirements remain strictly enforced when running outside the `test` profile.

---

## 16. Final Maven Test Result

- **Command:** `./mvnw clean test`
- **Result:** **BUILD SUCCESS**
- **Tests Discovered:** 1
- **Tests Passed:** 1
- **Tests Failed:** 0
- **Tests Skipped:** 0
- **Duration:** ~9.8s (Context load in 2.4s)

---

## 17. Surefire Report Verification

- File: `target/surefire-reports/CinemaBooking.Group2.CinemaBookingBeApplicationTests.txt`
- Result: `Tests run: 1, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 3.250 s`

---

## 18. Git Diff Summary

- `pom.xml`: Added test-scoped H2 dependency.
- `DatabaseSeeder.java`: Added `@Profile("!test")`.
- `CinemaBookingBeApplicationTests.java`: Added `@ActiveProfiles("test")`.
- `src/test/resources/application-test.properties`: Created test configuration.
- `src/test/resources/schema-test.sql`: Created test schema DDL.
- `docs/phase-02a-test-environment-stabilization-report.md`: Phase documentation.

---

## 19. Deferred Issues

- None.

---

## 20. Rollback Instructions

```bash
git checkout HEAD -- pom.xml src/main/java/CinemaBooking/Group2/config/DatabaseSeeder.java src/test/java/CinemaBooking/Group2/CinemaBookingBeApplicationTests.java
rm -f src/test/resources/application-test.properties src/test/resources/schema-test.sql docs/phase-02a-test-environment-stabilization-report.md
```

---

## 21. Final Phase Status

**Final Phase Status:** **PASSED**

---

## 22. Recommended Next Phase

**Phase 02B — Global Exception & ApiResponse Standardization**

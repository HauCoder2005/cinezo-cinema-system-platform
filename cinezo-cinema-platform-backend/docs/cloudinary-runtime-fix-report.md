# Cloudinary Runtime Configuration Fix Report

## 1. Executive Summary

This report documents the resolution of the Spring Boot application startup failure caused by unresolvable Cloudinary property placeholders (`${cloudinary.cloud-name}`).

---

## 2. Root Cause Analysis

- **Class Inspected:** `src/main/java/CinemaBooking/Group2/config/CloudinaryConfig.java`
- **Referenced Property Placeholders:**
  - `@Value("${cloudinary.cloud-name}")`
  - `@Value("${cloudinary.api-key}")`
  - `@Value("${cloudinary.api-secret}")`
- **Root Cause:** The default runtime properties file `src/main/resources/application.properties` did not declare default key definitions or environment variable bindings for `cloudinary.cloud-name`, `cloudinary.api-key`, and `cloudinary.api-secret`. Consequently, running `spring-boot:run` under the default profile threw a `BeanCreationException` due to unresolvable property placeholders.

---

## 3. Active Profile & Property Files Inspected

- **Active Profile:** `default` (No active profile specified at runtime, falling back to default profile).
- **Test Profile:** `test` (Used in `src/test/resources/application-test.properties` for test scope).
- **Property Files Inspected:**
  1. `src/main/resources/application.properties` (Main runtime configuration file).
  2. `src/test/resources/application-test.properties` (Test configuration file - already contains test dummy values for `cloudinary`).

---

## 4. Required Environment Variables

The following environment variables must be provided by the execution environment (e.g., IDE Run Configuration, Shell export, Docker/container environment):

```env
CLOUDINARY_CLOUD_NAME=replace-me
CLOUDINARY_API_KEY=replace-me
CLOUDINARY_API_SECRET=replace-me
```

An environment template file has been created at `.env.example`.

---

## 5. Files Modified & Created

| File Path | Action | Description / Change |
| :--- | :---: | :--- |
| `src/main/resources/application.properties` | **MODIFIED** | Added `cloudinary.cloud-name=${CLOUDINARY_CLOUD_NAME}`, `cloudinary.api-key=${CLOUDINARY_API_KEY}`, and `cloudinary.api-secret=${CLOUDINARY_API_SECRET}` |
| `.env.example` | **CREATED** | Environment variable template containing `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` placeholders |
| `.gitignore` | **MODIFIED** | Ensured `.env.local` is ignored under `.env` |
| `docs/cloudinary-runtime-fix-report.md` | **CREATED** | Documentation report for Cloudinary property resolution fix |

---

## 6. Secret-Leak Verification

- Confirmed zero hardcoded real API keys or secrets in `src/main/resources/application.properties`.
- Confirmed no `CLOUDINARY_API_SECRET` or sensitive credential values appeared in application console or log outputs during startup.

---

## 7. Verification Results

### Maven Test Suite Execution:
- **Command:** `./mvnw clean test`
- **Result:** **BUILD SUCCESS** (66 tests executed, 66 passed, 0 failures, 0 skipped).

### Application Startup Verification:
- **Command:** `CLOUDINARY_CLOUD_NAME=test_cloud CLOUDINARY_API_KEY=test_key CLOUDINARY_API_SECRET=test_secret ./mvnw spring-boot:run`
- **Output:**
  ```text
  INFO ... o.s.boot.tomcat.TomcatWebServer : Tomcat started on port 8080 (http) with context path '/'
  INFO ... C.Group2.CinemaBookingBeApplication : Started CinemaBookingBeApplication in 3.304 seconds
  ```
- **Placeholder Error Status:** **RESOLVED** (`CloudinaryConfig` bean instantiated cleanly without errors).
- **Next Unresolved Startup Error:** **None** (Application initialized and started Tomcat cleanly on port 8080).

---

## 8. Final Status

**Final Status:** **PASSED**

# Phase 02B-1 — Exception Contract Inventory and Global Exception Foundation Report

## 1. Phase Objective

The objective of Phase 02B-1 is to establish a centralized, test-covered global exception-handling foundation without breaking existing frontend contracts, changing successful API responses, altering payment webhooks, or modifying high-risk business logic.

---

## 2. Documents Reviewed

- `docs/backend-audit-report.md`
- `docs/backend-refactoring-plan.md`
- `docs/phase-01-build-code-hygiene-report.md`
- `docs/phase-02a-test-environment-stabilization-report.md`

---

## 3. Baseline Maven Result

- **Command:** `./mvnw clean test`
- **Baseline Result:** **BUILD SUCCESS** (1 test executed and passing, context loads cleanly).

---

## 4. Test Environment Verification

- Isolated in-memory H2 Database used for tests (`jdbc:h2:mem:cinema_test`).
- Zero connections attempted to live MySQL database.
- Zero network requests to Cloudinary, VNPay, MoMo, or Resend APIs.

---

## 5. Scheduled Task Isolation Verification

- `spring.scheduling.enabled=false` configured in `application-test.properties`.
- Confirmed zero background scheduled job execution during test execution.

---

## 6. Existing Exception Infrastructure

- `CinemaBooking.Group2.ultis.GlobalExceptionHandler` was previously present but only handled `AuthException`, `ResponseStatusException`, `IllegalArgumentException`, and catch-all `Exception` (printing `ex.printStackTrace()` directly to stdout).
- `CinemaBooking.Group2.dtos.ErrorResponse` was present with fields `message`, `code`, `statusCode`, `error`.

---

## 7. Existing Response DTO Inventory

- `ErrorResponse`: Shared error payload (`message`, `code`, `statusCode`, `error`, and optional `validationErrors`).
- `ApiResponse<T>`: Shared wrapper for successful JSON responses (`message`, `data`, optional `meta`).
- `PageResponse<T>`: Custom pagination DTO.

---

## 8. Error Contract Inventory

| Source | Endpoint / Method | Exception Source | Current Status | Current Body Shape | Frontend Risk | Action |
| :--- | :--- | :--- | :---: | :--- | :---: | :--- |
| `AuthController` | `/api/auth/login` | Bad Credentials | 401 | `ErrorResponse` (`message`, `code`, `statusCode`, `error`) | High | Preserved |
| `RoomController` | `/api/admin/rooms/*` | Invalid ID | 400 | `ApiResponse` (`message`, `data: null`) | Medium | Deferred |
| `MovieReviewAdminController` | `/api/admin/reviews/*` | Review Ops | 200/400 | `ApiResponse` (`message`, `data`) | Medium | Deferred |
| Provider Webhooks | `/vnpay/ipn`, `/momo/ipn` | Gateway Errors | 200 | Plain JSON / String (`RspCode`, `resultCode`) | Critical | Protected |

---

## 9. Protected Payment Contracts

- **VNPay Return & IPN:** Must return `{ "RspCode": "00", "Message": "Confirm Success" }` or provider-specific JSON.
- **MoMo Return & IPN:** Must return `{ "resultCode": 0, "message": "Success" }`.
- **Protection Mechanism:** Centralized `@RestControllerAdvice` does not intercept successful return handler strings or provider-specific response DTOs.

---

## 10. Protected Security Contracts

- Spring Security filter chain authentication entry-point failures (401) and access-denied handlers (403) remain handled directly by `SecurityConfig` and `JwtAuthFilter`.

---

## 11. Controller Try-Catch Inventory

- Identified 45 inline `try-catch` blocks across controllers.
- All controller `try-catch` blocks are preserved in this phase to ensure zero contract regression.

---

## 12. Selected Canonical Error Structure

Reused and enhanced `CinemaBooking.Group2.dtos.ErrorResponse`:

```json
{
  "message": "Dữ liệu đầu vào không hợp lệ",
  "code": "BAD_REQUEST",
  "statusCode": 400,
  "error": true,
  "validationErrors": {
    "fieldName": "Constraint validation message"
  }
}
```

- `@JsonInclude(JsonInclude.Include.NON_NULL)` ensures `validationErrors` appears only when validation errors exist, maintaining 100% backward compatibility for existing error responses.

---

## 13. Global Handler Design

- Enhanced `CinemaBooking.Group2.ultis.GlobalExceptionHandler` annotated with `@RestControllerAdvice`.
- Structured using SLF4J `Logger` for structured logging.
- Client validation errors log at `WARN` level.
- Internal server errors log at `ERROR` level with stack trace, while returning generic, masked messages (`"Lỗi hệ thống"`, `"Lỗi thao tác cơ sở dữ liệu"`) to the client without exposing SQL or stack traces.

---

## 14. Exception Mapping Table

| Exception Type | HTTP Status | Client Message Strategy | Logged Level | Sensitive Data Risk | Status |
| :--- | :---: | :--- | :---: | :---: | :---: |
| `AuthException` | 401 | `ex.getMessage()` | WARN | None | Implemented |
| `MethodArgumentNotValidException` | 400 | `"Dữ liệu đầu vào không hợp lệ"` + `validationErrors` map | WARN | High (Masked) | Implemented |
| `HttpMessageNotReadableException` | 400 | `"Định dạng dữ liệu JSON không hợp lệ"` | WARN | None | Implemented |
| `MissingServletRequestParameterException` | 400 | `"Thiếu tham số yêu cầu: " + param` | WARN | None | Implemented |
| `MethodArgumentTypeMismatchException` | 400 | `"Tham số không đúng định dạng: " + param` | WARN | None | Implemented |
| `HttpRequestMethodNotSupportedException` | 405 | `"Phương thức HTTP không được hỗ trợ: " + method` | WARN | None | Implemented |
| `HttpMediaTypeNotSupportedException` | 415 | `"Định dạng media không được hỗ trợ"` | WARN | None | Implemented |
| `ResponseStatusException` | Status | `ex.getReason()` | WARN | None | Implemented |
| `IllegalArgumentException` | 400 | `ex.getMessage()` | WARN | None | Implemented |
| `DataAccessException` | 500 | `"Lỗi thao tác cơ sở dữ liệu"` (Masked) | ERROR | SQL/DB Schema | Implemented |
| `Exception` (Catch-all) | 500 | `"Lỗi hệ thống"` (Masked) | ERROR | Stack Trace | Implemented |

---

## 15. Logging and Sensitive Data Policy

- All `ex.printStackTrace()` and `System.out.println()` calls removed from global exception infrastructure.
- Replaced with SLF4J logger.
- Passwords, OTP tokens, JWT secrets, and payment hash keys are excluded from log outputs.

---

## 16. Production Files Created

- None (0 production files created).

---

## 17. Production Files Modified

1. `src/main/java/CinemaBooking/Group2/dtos/ErrorResponse.java` (Added optional `validationErrors` field with `@JsonInclude(JsonInclude.Include.NON_NULL)`)
2. `src/main/java/CinemaBooking/Group2/ultis/GlobalExceptionHandler.java` (Enhanced global REST exception handler)

---

## 18. Test Files Created

1. `src/test/java/CinemaBooking/Group2/controller/ExceptionTestProbeController.java`
2. `src/test/java/CinemaBooking/Group2/controller/GlobalExceptionHandlerTest.java`
3. `src/test/java/CinemaBooking/Group2/controller/HomeControllerCharacterizationTest.java`

---

## 19. Characterization Tests Added

- `HomeControllerCharacterizationTest`: Verified `GET /api/public/banner` (200 OK) and `GET /api/public/banner/0` (204 NO_CONTENT) preserve exact `ApiResponse` structure.

---

## 20. Exception Handler Tests Added

- `GlobalExceptionHandlerTest`: 10 focused tests covering 200 OK, 401 Unauthorized, 400 Validation, 400 Malformed JSON, 400 Missing Param, 400 Type Mismatch, 405 Method Not Allowed, 415 Media Type Not Supported, 500 DB Exception Masking, and 500 Unhandled Exception Masking.

---

## 21. Successful Contract Verification

- Confirmed zero changes to successful API response shapes. No `ApiResponse` wrapping was applied to raw DTO responses.

---

## 22. Error Contract Verification

- All standard Spring MVC error responses now return standardized `ErrorResponse` JSON with appropriate HTTP status codes.

---

## 23. Maven Test Results

- **Command:** `./mvnw clean test`
- **Build Status:** **BUILD SUCCESS**
- **Total Tests Run:** 13
- **Passed:** 13
- **Failed:** 0
- **Skipped:** 0

---

## 24. Git Diff Summary

- Production Java files modified: 2 (`ErrorResponse.java`, `GlobalExceptionHandler.java`).
- Production Java files created: 0.
- Test files created: 3 (`ExceptionTestProbeController.java`, `GlobalExceptionHandlerTest.java`, `HomeControllerCharacterizationTest.java`).

---

## 25. Deferred Controller Migrations

- Removal of controller-level `try-catch` blocks and migration of domain exception handling deferred to module-by-module refactoring phases.

---

## 26. Risks and Open Questions

- None.

---

## 27. Rollback Instructions

```bash
git checkout HEAD -- src/main/java/CinemaBooking/Group2/dtos/ErrorResponse.java src/main/java/CinemaBooking/Group2/ultis/GlobalExceptionHandler.java
rm -rf src/test/java/CinemaBooking/Group2/controller docs/phase-02b1-exception-foundation-report.md
```

---

## 28. Final Phase Status

**Final Phase Status:** **PASSED**

---

## 29. Recommended Next Phase

**Phase 03 — Constructor Dependency Injection Migration**

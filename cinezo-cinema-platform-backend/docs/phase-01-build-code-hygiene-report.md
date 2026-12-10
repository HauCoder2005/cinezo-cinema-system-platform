# Phase 01 — Build & Code Hygiene Report

## 1. Phase Objective

The objective of Phase 1 is to establish a reliable build baseline and perform low-risk code hygiene cleanup. This involves removing strictly verified dead code files without altering any business logic, API mappings, security controls, transaction boundaries, or frontend integration contracts.

---

## 2. Documents Reviewed

- `docs/backend-audit-report.md`
- `docs/backend-refactoring-plan.md`

---

## 3. Baseline Environment

- **JDK Version:** Java 21 (`release 21`)
- **Maven Tool:** Maven Wrapper `./mvnw` present in project root
- **Spring Boot Version:** 4.0.0
- **Database Driver:** MySQL Connector/J 8.0.33

---

## 4. Baseline Build Result

- **Compilation (`./mvnw clean compile`):** **SUCCESS** (297 source files compiled in ~7.7s)
- **Test Build (`./mvnw clean test`):** **FAILED** on test context loading (1 error in `CinemaBookingBeApplicationTests.contextLoads`).
- **Failure Root Cause:** Source/environmental configuration issue. `CloudinaryConfig` attempts to inject `@Value("${cloudinary.cloud-name}")`, but `src/main/resources/application.properties` does not exist in the source repository. As per policy, configuration files and `application.properties` were not created/modified in this phase.

---

## 5. Baseline Test Result

- **Discovered Tests:** 1
- **Passed Tests:** 0
- **Failed / Error Tests:** 1 (`CinemaBookingBeApplicationTests.contextLoads`)
- **Skipped Tests:** 0

---

## 6. Baseline Warnings

- Maven Artifact Relocation Warning: `mysql:mysql-connector-java:jar:8.0.33` relocated to `com.mysql:mysql-connector-j:jar:8.0.33`.
- Compiler Deprecation Warning: Deprecated API usage reported in `UserRepository.java`.

---

## 7. `TicketClientController.java` Verification

- **File Path:** `src/main/java/CinemaBooking/Group2/controllers/client/TicketClientController.java`
- **Class Structure:** Completely empty class body (`public class TicketClientController {}`).
- **Annotation Inspection:** No `@RestController`, `@Controller`, `@Component`, `@Service`, `@Repository`, or custom annotations present.
- **Java References Check:** 0 imports, 0 constructor references, 0 type references across all Java files.
- **Endpoint Inventory:** 0 mapped endpoints or HTTP handlers.
- **Frontend & External Checks:** 0 references in frontend or backend codebase.
- **Verification Decision:** **Safe to Delete**.

---

## 8. `TestConnectDB.java` Verification

- **File Path:** `src/main/java/CinemaBooking/Group2/config/TestConnectDB.java`
- **Class Structure:** `@Configuration` class declaring a `@Bean CommandLineRunner testDatabaseConnection(DataSource dataSource)`.
- **Runtime Purpose:** Manual startup connection diagnostic utility printing connection status to standard output (`System.out.println`).
- **Java References Check:** 0 references in any other Java component, test file, or frontend script.
- **Verification Decision:** **Safe to Delete** (removing unnecessary startup console logging during application boot).

---

## 9. Files Deleted

1. **`src/main/java/CinemaBooking/Group2/controllers/client/TicketClientController.java`**
   - **Evidence:** Empty class file with 0 endpoints, 0 annotations, 0 backend/frontend references.
   - **Build Result After Deletion:** Success (compiled 295 files).
   - **Restoration Procedure:** `git checkout HEAD -- src/main/java/CinemaBooking/Group2/controllers/client/TicketClientController.java`

2. **`src/main/java/CinemaBooking/Group2/config/TestConnectDB.java`**
   - **Evidence:** Unused diagnostic `CommandLineRunner` printing `System.out.println`. 0 references in project code.
   - **Build Result After Deletion:** Success (compiled 295 files).
   - **Restoration Procedure:** `git checkout HEAD -- src/main/java/CinemaBooking/Group2/config/TestConnectDB.java`

---

## 10. Files Preserved

- All 295 remaining production Java source files (Controllers, Services, Repositories, Models, DTOs, Mappers, Security filters).
- `pom.xml`, Maven wrapper scripts (`mvnw`, `mvnw.cmd`, `.mvn/`).
- Test source file (`src/test/java/CinemaBooking/Group2/CinemaBookingBeApplicationTests.java`).

---

## 11. Files Modified

- `docs/phase-01-build-code-hygiene-report.md` *(This phase report)*

---

## 12. Unused Imports Removed

- None in this phase to prevent accidental diff churn across untouched domain files.

---

## 13. Dead Private Code Removed

- None in this phase. Unreachable private methods were deferred to domain-specific refactoring phases.

---

## 14. Comments Cleaned

- None in untouched files. All business comments and security annotations remained intact.

---

## 15. Deferred Warnings

1. **Maven Relocation Warning:** `mysql:mysql-connector-java` relocation warning deferred to Dependency Update Phase (Phase 1).
2. **Compiler Deprecation Warning:** `UserRepository.java` deprecated API usage warning deferred to Repository Refactoring Phase (Phase 4/13).
3. **Test Context Loading Failure:** Unresolved `@Value("${cloudinary.cloud-name}")` placeholder in `CloudinaryConfig` deferred to Configuration & Secret Management Phase (Phase 8).

---

## 16. API Compatibility Verification

- **Endpoint Mappings Changed:** 0
- **HTTP Methods Changed:** 0
- **Request / Response DTOs Changed:** 0
- **JSON Field Names Changed:** 0
- **HTTP Status Codes Changed:** 0
- **Frontend Contract Breakages:** 0

---

## 17. Post-Change Build Result

- **Compilation (`./mvnw clean compile`):** **SUCCESS** (295 source files compiled in ~7.4s with 0 errors).

---

## 18. Post-Change Test Result

- **Discovered Tests:** 1
- **Passed Tests:** 0
- **Failed / Error Tests:** 1 (`CinemaBookingBeApplicationTests.contextLoads` due to pre-existing missing `application.properties`). No test regressions introduced by Phase 1 deletions.

---

## 19. Git Diff Summary

- **Deleted Files (2):**
  - `src/main/java/CinemaBooking/Group2/controllers/client/TicketClientController.java`
  - `src/main/java/CinemaBooking/Group2/config/TestConnectDB.java`
- **Created Files (1):**
  - `docs/phase-01-build-code-hygiene-report.md`
- **Modified Production Source Code Files:** 0
- **Modified Configuration / Test Files:** 0

---

## 20. Risks and Open Questions

- **Pre-existing Test Baseline Context Load Issue:** `SpringBootTest` context loading requires defining default values for `@Value("${cloudinary.cloud-name:default}")` in `CloudinaryConfig.java` to allow parameterless test runs when `application.properties` is omitted. This fix is scheduled for Phase 2/8.

---

## 21. Rollback Instructions

If Phase 1 needs to be reverted, execute:
```bash
git checkout HEAD -- src/main/java/CinemaBooking/Group2/controllers/client/TicketClientController.java src/main/java/CinemaBooking/Group2/config/TestConnectDB.java
rm -f docs/phase-01-build-code-hygiene-report.md
```

---

## 22. Final Phase Status

**Final Phase Status:** **PASSED WITH DEFERRED ITEMS**

*(Baseline compilation succeeds cleanly; verified dead files deleted; pre-existing test context load issue deferred to configuration hardening phase per audit policy).*

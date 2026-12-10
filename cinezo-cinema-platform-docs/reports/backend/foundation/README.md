# Backend runtime foundation

| Báo cáo | Nội dung | Trạng thái |
|---|---|---|
| [Java và Spring Boot migration](java-runtime-migration.md) | JDK/Maven baseline, POM, dependency, compiler, test | Compile PASS; full test còn 3 architecture failures |
| [YAML, môi trường và secrets](yaml-configuration.md) | Runtime/test YAML, biến môi trường, CORS, dev admin seed | Test cấu hình PASS; MySQL runtime chưa xác minh |

Chưa đánh dấu foundation `VERIFIED`: schema Flyway chưa có trong workspace, MySQL integration chưa chạy, architecture test còn phát hiện source legacy.

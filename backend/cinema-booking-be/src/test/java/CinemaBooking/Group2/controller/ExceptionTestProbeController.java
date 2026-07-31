package CinemaBooking.Group2.controller;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import CinemaBooking.Group2.ultis.AuthException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;

@RestController
@RequestMapping("/__test/exceptions")
public class ExceptionTestProbeController {

    public static class SampleTestDto {
        @NotBlank(message = "Tên không được để trống")
        private String name;

        @Min(value = 18, message = "Tuổi phải từ 18 trở lên")
        private int age;

        public String getName() { return name; }
        public void setName(String name) { this.name = name; }
        public int getAge() { return age; }
        public void setAge(int age) { this.age = age; }
    }

    @GetMapping("/success")
    public ResponseEntity<String> success() {
        return ResponseEntity.ok("OK");
    }

    @GetMapping("/auth-error")
    public ResponseEntity<Void> authError() {
        throw new AuthException("Token đã hết hạn hoặc không hợp lệ");
    }

    @PostMapping("/validation")
    public ResponseEntity<String> validation(@Valid @RequestBody SampleTestDto dto) {
        return ResponseEntity.ok("VALID");
    }

    @GetMapping("/type-mismatch")
    public ResponseEntity<String> typeMismatch(@RequestParam("id") int id) {
        return ResponseEntity.ok("ID: " + id);
    }

    @PostMapping("/json")
    public ResponseEntity<String> json(@RequestBody SampleTestDto dto) {
        return ResponseEntity.ok("JSON OK");
    }

    @GetMapping("/missing-param")
    public ResponseEntity<String> missingParam(@RequestParam("requiredParam") String param) {
        return ResponseEntity.ok("PARAM: " + param);
    }

    @GetMapping("/db-error")
    public ResponseEntity<Void> dbError() {
        throw new DataIntegrityViolationException("Database constraint error: duplicate key in secret_table_users");
    }

    @GetMapping("/unexpected")
    public ResponseEntity<Void> unexpected() {
        throw new RuntimeException("Internal sensitive stack trace secret message");
    }
}

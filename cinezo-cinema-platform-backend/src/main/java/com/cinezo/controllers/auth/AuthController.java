package com.cinezo.controllers.auth;

import java.util.HashMap;
import java.util.Map;

import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.cinezo.common.dtos.ApiResponse;
import com.cinezo.common.dtos.PageResponse;
import com.cinezo.dtos.auth.AuthRequestDTO;
import com.cinezo.dtos.auth.RegisterRequestDTO;
import com.cinezo.dtos.auth.SendOtpRequestDTO;
import com.cinezo.security.AuthCookieService;
import com.cinezo.service.auth.AuthService;
import com.cinezo.service.auth.ChangePasswordService;
import com.cinezo.service.auth.ForgotPasswordService;
import com.cinezo.service.auth.RegisterService;
import com.cinezo.service.auth.exceptions.AuthException;
import org.springframework.security.web.csrf.CsrfToken;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.GetMapping;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final RegisterService registerService;
    private final AuthService authService;
    private final ForgotPasswordService forgotService;
    private final ChangePasswordService changeService;
    private final AuthCookieService authCookieService;

    public AuthController(
            RegisterService registerService,
            AuthService authService,
            ForgotPasswordService forgotService,
            ChangePasswordService changeService,
            AuthCookieService authCookieService) {
        this.registerService = registerService;
        this.authService = authService;
        this.forgotService = forgotService;
        this.changeService = changeService;
        this.authCookieService = authCookieService;
    }

    @GetMapping("/csrf")
    public ResponseEntity<ApiResponse<Map<String, String>>> csrf(HttpServletRequest request) {
        CsrfToken token = (CsrfToken) request.getAttribute(CsrfToken.class.getName());
        if (token == null) {
            throw new IllegalStateException("CSRF token không khả dụng");
        }
        return ResponseEntity.ok(new ApiResponse<>("Success", Map.of("token", token.getToken())));
    }

    @PostMapping("/register/send-otp")
    public ResponseEntity<PageResponse<Void>> sendRegisterOtp(
            @RequestBody SendOtpRequestDTO req) {

        registerService.sendOtp(req.getEmail());

        PageResponse<Void> res = new PageResponse<>();
        res.setMessage("Đã gửi OTP đăng ký");
        res.setData(null);

        return ResponseEntity.ok(res);
    }

    @PostMapping("/register/verify")
    public ResponseEntity<PageResponse<Void>> verifyRegister(
            @RequestBody Map<String, String> body) {

        RegisterRequestDTO req = new RegisterRequestDTO();
        req.setEmail(body.get("email"));
        req.setFullName(body.get("fullName"));
        req.setPassword(body.get("password"));
        req.setPhone(body.get("phone"));

        registerService.verify(req, body.get("otp"));

        PageResponse<Void> res = new PageResponse<>();
        res.setMessage("Đăng ký thành công");
        res.setData(null);

        return ResponseEntity.ok(res);
    }

    @PostMapping("/login")
    public ResponseEntity<ApiResponse<Map<String, Object>>> login(
            @RequestBody AuthRequestDTO req,
            HttpServletRequest httpRequest) {

        String userAgent = httpRequest.getHeader(HttpHeaders.USER_AGENT);
        String ipAddress = httpRequest.getRemoteAddr();

        AuthService.LoginResult result = authService.login(req.getEmail(), req.getPassword(), userAgent, ipAddress);

        var accessCookie = authCookieService.createAccessTokenCookie(result.accessToken());
        var refreshCookie = authCookieService.createRefreshTokenCookie(result.refreshToken());

        Map<String, Object> responseData = new HashMap<>();
        responseData.put("role", result.user().getRoleName());
        responseData.put("email", result.user().getEmail());
        responseData.put("fullName", result.user().getFullName());

        ApiResponse<Map<String, Object>> res = new ApiResponse<>("Đăng nhập thành công", responseData);
        res.setMessage("Đăng nhập thành công");
        res.setData(responseData);

        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, accessCookie.toString())
                .header(HttpHeaders.SET_COOKIE, refreshCookie.toString())
                .body(res);
    }

    @PostMapping("/refresh")
    public ResponseEntity<ApiResponse<Map<String, String>>> refresh(
            HttpServletRequest request) {

        String rawRefreshToken = authCookieService.extractCookieValue(request, authCookieService.getRefreshCookieName());
        if (rawRefreshToken == null || rawRefreshToken.isBlank()) {
            throw new AuthException("Refresh token không tồn tại trong cookie");
        }

        String userAgent = request.getHeader(HttpHeaders.USER_AGENT);
        String ipAddress = request.getRemoteAddr();

        AuthService.RefreshResult result = authService.refresh(rawRefreshToken, userAgent, ipAddress);

        var accessCookie = authCookieService.createAccessTokenCookie(result.accessToken());
        var refreshCookie = authCookieService.createRefreshTokenCookie(result.refreshToken());

        Map<String, String> responseData = new HashMap<>();

        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, accessCookie.toString())
                .header(HttpHeaders.SET_COOKIE, refreshCookie.toString())
                .body(new ApiResponse<>("Refresh token thành công", responseData));
    }

    @PostMapping("/logout")
    public ResponseEntity<PageResponse<Void>> logout(
            HttpServletRequest request) {

        String rawRefreshToken = authCookieService.extractCookieValue(request, authCookieService.getRefreshCookieName());
        authService.logout(rawRefreshToken);

        var clearAccess = authCookieService.clearAccessTokenCookie();
        var clearRefresh = authCookieService.clearRefreshTokenCookie();

        PageResponse<Void> res = new PageResponse<>();
        res.setMessage("Đăng xuất thành công");
        res.setData(null);

        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, clearAccess.toString())
                .header(HttpHeaders.SET_COOKIE, clearRefresh.toString())
                .body(res);
    }

    @PostMapping("/forgot/send-otp")
    public ResponseEntity<PageResponse<Void>> sendForgotOtp(
            @RequestBody Map<String, String> body) {

        forgotService.sendOtp(body.get("email"));

        PageResponse<Void> res = new PageResponse<>();
        res.setMessage("OTP đã được gửi tới email");
        res.setData(null);

        return ResponseEntity.ok(res);
    }

    @PostMapping("/forgot/verify")
    public ResponseEntity<PageResponse<Void>> resetPassword(
            @RequestBody Map<String, String> body) {

        forgotService.verifyAndChangePassword(
                body.get("email"),
                body.get("otp"),
                body.get("newPassword")
        );

        PageResponse<Void> res = new PageResponse<>();
        res.setMessage("Đổi mật khẩu thành công");
        res.setData(null);

        return ResponseEntity.ok(res);
    }

    @PostMapping("/password/send-otp")
    public ResponseEntity<PageResponse<Void>> sendChangePasswordOtp() {

        changeService.sendOtp();

        PageResponse<Void> res = new PageResponse<>();
        res.setMessage("OTP đổi mật khẩu đã được gửi");
        res.setData(null);

        return ResponseEntity.ok(res);
    }

    @PostMapping("/password/verify")
    public ResponseEntity<PageResponse<Void>> changePassword(
            @RequestBody Map<String, String> body) {

        changeService.changePassword(
                body.get("otp"),
                body.get("newPassword")
        );

        PageResponse<Void> res = new PageResponse<>();
        res.setMessage("Đổi mật khẩu thành công");
        res.setData(null);

        return ResponseEntity.ok(res);
    }
}

package com.cinezo.service.auth;

import java.util.Map;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import com.cinezo.models.User;
import com.cinezo.repositories.users.UserRepository;
import com.cinezo.security.AuthUserPrincipal;
import com.cinezo.security.JwtService;
import com.cinezo.service.auth.exceptions.AuthException;

@Service
public class AuthService {

    private final UserRepository userRepo;
    private final JwtService jwtService;
    private final RefreshTokenService refreshTokenService;
    private final PasswordEncoder encoder;

    public AuthService(
            UserRepository userRepo,
            JwtService jwtService,
            RefreshTokenService refreshTokenService,
            PasswordEncoder encoder) {
        this.userRepo = userRepo;
        this.jwtService = jwtService;
        this.refreshTokenService = refreshTokenService;
        this.encoder = encoder;
    }

    public record LoginResult(String accessToken, String refreshToken, User user) {}
    public record RefreshResult(String accessToken, String refreshToken) {}

    public LoginResult login(String email, String password, String userAgent, String ipAddress) {
        User user = userRepo.findByEmail(email);

        if (user == null) {
            throw new AuthException("Email không tồn tại");
        }

        if (!encoder.matches(password, user.getPassword())) {
            throw new AuthException("Mật khẩu không đúng");
        }
        if (user.getIsActive() != 1) {
            throw new AuthException("Tài khoản đã bị khóa");
        }

        return issueTokens(user, userAgent, ipAddress);
    }

    public LoginResult issueTokens(User user, String userAgent, String ipAddress) {
        if (user == null || user.getIsActive() != 1) {
            throw new AuthException("Tài khoản không khả dụng");
        }
        String accessToken = jwtService.generateAccessToken(user);
        String refreshToken = refreshTokenService.createRefreshToken(user.getId(), userAgent, ipAddress);
        return new LoginResult(accessToken, refreshToken, user);
    }

    public LoginResult login(String email, String password) {
        return login(email, password, null, null);
    }

    public RefreshResult refresh(String rawRefreshToken, String userAgent, String ipAddress) {
        if (rawRefreshToken == null || rawRefreshToken.isBlank()) {
            throw new AuthException("Refresh token không hợp lệ");
        }

        RefreshTokenService.RotationResult rotation = refreshTokenService.rotateRefreshToken(rawRefreshToken, userAgent, ipAddress);
        User user = userRepo.findById(rotation.userId());

        if (user == null || user.getIsActive() != 1) {
            refreshTokenService.revokeToken(rotation.newRawToken());
            throw new AuthException("Tài khoản không khả dụng");
        }

        String newAccessToken = jwtService.generateAccessToken(user);
        return new RefreshResult(newAccessToken, rotation.newRawToken());
    }

    public Map<String, String> refresh(String rawRefreshToken) {
        RefreshResult result = refresh(rawRefreshToken, null, null);
        return Map.of("accessToken", result.accessToken(), "refreshToken", result.refreshToken());
    }

    public void logout(String rawRefreshToken) {
        if (rawRefreshToken != null && !rawRefreshToken.isBlank()) {
            refreshTokenService.revokeToken(rawRefreshToken);
        }
        SecurityContextHolder.clearContext();
    }

    public AuthUserPrincipal getPrincipal() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();

        if (auth == null || !auth.isAuthenticated()) {
            throw new AuthException("Chưa đăng nhập");
        }

        Object principal = auth.getPrincipal();

        if (principal instanceof AuthUserPrincipal p) {
            return p;
        }

        throw new AuthException("Token không hợp lệ");
    }
}

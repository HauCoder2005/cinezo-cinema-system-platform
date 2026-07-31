package CinemaBooking.Group2.service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.Optional;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import CinemaBooking.Group2.models.RefreshToken;
import CinemaBooking.Group2.repositories.RefreshTokenRepository;
import CinemaBooking.Group2.ultis.AuthException;

@Service
public class RefreshTokenService {

    private static final Logger log = LoggerFactory.getLogger(RefreshTokenService.class);
    private static final SecureRandom secureRandom = new SecureRandom();

    @Value("${jwt.refresh.expiration:604800000}")
    private long refreshExpirationMs;

    private final RefreshTokenRepository refreshRepo;

    public RefreshTokenService(RefreshTokenRepository refreshRepo) {
        this.refreshRepo = refreshRepo;
    }

    public String generateToken() {
        byte[] randomBytes = new byte[32];
        secureRandom.nextBytes(randomBytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(randomBytes);
    }

    public String hashToken(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) {
            throw new AuthException("Refresh token không được để trống");
        }
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(rawToken.getBytes(StandardCharsets.UTF_8));
            StringBuilder hexString = new StringBuilder();
            for (byte b : hash) {
                String hex = Integer.toHexString(0xff & b);
                if (hex.length() == 1) hexString.append('0');
                hexString.append(hex);
            }
            return hexString.toString();
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 algorithm not available", e);
        }
    }

    public String createRefreshToken(int userId, String userAgent, String ipAddress) {
        String rawToken = generateToken();
        String hash = hashToken(rawToken);
        LocalDateTime expiresAt = LocalDateTime.now().plus(Duration.ofMillis(refreshExpirationMs));

        int result = refreshRepo.saveTokenHash(userId, hash, expiresAt, userAgent, ipAddress);
        if (result <= 0) {
            throw new AuthException("Không thể tạo refresh token");
        }

        return rawToken;
    }

    public record RotationResult(String newRawToken, int userId) {}

    @Transactional
    public RotationResult rotateRefreshToken(String rawToken, String userAgent, String ipAddress) {
        String oldHash = hashToken(rawToken);
        Optional<RefreshToken> existingOpt = refreshRepo.findByTokenHash(oldHash);

        if (existingOpt.isEmpty()) {
            throw new AuthException("Refresh token không hợp lệ");
        }

        RefreshToken tokenRecord = existingOpt.get();

        if (tokenRecord.isRevoked()) {
            log.warn("Cảnh báo an ninh: Phát hiện nỗ lực tái sử dụng refresh token đã thu hồi đối với user_id={}", tokenRecord.getUserId());
            refreshRepo.revokeAllForUser(tokenRecord.getUserId());
            throw new AuthException("Refresh token đã bị thu hồi do cảnh báo an ninh");
        }

        if (tokenRecord.isExpired()) {
            refreshRepo.revokeByHash(oldHash);
            throw new AuthException("Refresh token đã hết hạn");
        }

        String newRawToken = generateToken();
        String newHash = hashToken(newRawToken);
        LocalDateTime expiresAt = LocalDateTime.now().plus(Duration.ofMillis(refreshExpirationMs));

        int saved = refreshRepo.saveTokenHash(tokenRecord.getUserId(), newHash, expiresAt, userAgent, ipAddress);
        if (saved <= 0) {
            throw new AuthException("Không thể xoay refresh token");
        }

        refreshRepo.revokeByHashAndSetReplacedBy(oldHash, newHash);

        return new RotationResult(newRawToken, tokenRecord.getUserId());
    }

    public void revokeToken(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) {
            return;
        }
        try {
            String hash = hashToken(rawToken);
            refreshRepo.revokeByHash(hash);
        } catch (Exception ex) {
            // Idempotent revoke failure handling
        }
    }
}

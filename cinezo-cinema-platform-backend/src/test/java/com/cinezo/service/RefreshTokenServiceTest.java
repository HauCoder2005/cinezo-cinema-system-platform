package com.cinezo.service;

import com.cinezo.service.auth.RefreshTokenService;


import java.time.LocalDateTime;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import com.cinezo.models.RefreshToken;
import com.cinezo.repositories.auth.RefreshTokenRepository;
import com.cinezo.service.auth.exceptions.AuthException;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@DisplayName("Phase 06 RefreshTokenService Unit Tests")
class RefreshTokenServiceTest {

    private RefreshTokenRepository refreshRepo;
    private RefreshTokenService tokenService;

    @BeforeEach
    void setUp() {
        refreshRepo = mock(RefreshTokenRepository.class);
        tokenService = new RefreshTokenService(refreshRepo);
    }

    @Test
    @DisplayName("Should generate non-null Base64 URL-safe opaque token")
    void testGenerateToken() {
        String token = tokenService.generateToken();
        assertNotNull(token);
        assertFalse(token.isBlank());
        assertFalse(token.contains("="));
    }

    @Test
    @DisplayName("Should produce consistent SHA-256 hex string hash")
    void testHashToken() {
        String rawToken = "test-opaque-token-1234567890";
        String hash1 = tokenService.hashToken(rawToken);
        String hash2 = tokenService.hashToken(rawToken);

        assertNotNull(hash1);
        assertEquals(64, hash1.length());
        assertEquals(hash1, hash2);
    }

    @Test
    @DisplayName("Should create refresh token and store SHA-256 hash in database")
    void testCreateRefreshToken() {
        when(refreshRepo.saveTokenHash(anyInt(), anyString(), any(), any(), any())).thenReturn(1);

        String rawToken = tokenService.createRefreshToken(10, "Mozilla/5.0", "127.0.0.1");

        assertNotNull(rawToken);
        ArgumentCaptor<String> hashCaptor = ArgumentCaptor.forClass(String.class);
        verify(refreshRepo).saveTokenHash(eq(10), hashCaptor.capture(), any(), eq("Mozilla/5.0"), eq("127.0.0.1"));

        assertEquals(tokenService.hashToken(rawToken), hashCaptor.getValue());
    }

    @Test
    @DisplayName("Should rotate refresh token when valid")
    void testRotateRefreshTokenSuccess() {
        String oldRawToken = tokenService.generateToken();
        String oldHash = tokenService.hashToken(oldRawToken);

        RefreshToken record = new RefreshToken(1, 10, oldHash, LocalDateTime.now().plusDays(7), LocalDateTime.now(), null, null, "UA", "IP");

        when(refreshRepo.findByTokenHash(oldHash)).thenReturn(Optional.of(record));
        when(refreshRepo.saveTokenHash(anyInt(), anyString(), any(), any(), any())).thenReturn(2);

        RefreshTokenService.RotationResult result = tokenService.rotateRefreshToken(oldRawToken, "UA2", "IP2");

        assertNotNull(result);
        assertEquals(10, result.userId());
        assertNotNull(result.newRawToken());
        assertNotEquals(oldRawToken, result.newRawToken());

        verify(refreshRepo).revokeByHashAndSetReplacedBy(eq(oldHash), anyString());
    }

    @Test
    @DisplayName("Should detect reuse of revoked token and revoke all user tokens")
    void testReuseDetection() {
        String revokedRawToken = tokenService.generateToken();
        String hash = tokenService.hashToken(revokedRawToken);

        RefreshToken record = new RefreshToken(1, 10, hash, LocalDateTime.now().plusDays(7), LocalDateTime.now(), LocalDateTime.now().minusHours(1), "some-replaced-hash", "UA", "IP");

        when(refreshRepo.findByTokenHash(hash)).thenReturn(Optional.of(record));

        AuthException exception = assertThrows(AuthException.class, () ->
                tokenService.rotateRefreshToken(revokedRawToken, "UA", "IP")
        );

        assertTrue(exception.getMessage().contains("thu hồi"));
        verify(refreshRepo).revokeAllForUser(10);
    }
}

package com.cinezo.service.auth;

import java.util.Locale;
import java.util.UUID;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.EmptyResultDataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.cinezo.models.User;
import com.cinezo.repositories.users.UserRepository;
import com.cinezo.service.auth.exceptions.AuthException;

@Service
public class OAuthIdentityService {
    private final JdbcTemplate jdbc;
    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;

    public OAuthIdentityService(JdbcTemplate jdbc, UserRepository users, PasswordEncoder passwordEncoder) {
        this.jdbc = jdbc;
        this.users = users;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional
    public User resolveOrCreate(String provider, OAuthProviderClient.Profile profile) {
        Integer linkedUserId;
        try {
            linkedUserId = jdbc.queryForObject(
                    "SELECT user_id FROM oauth_identity WHERE provider = ? AND provider_subject = ?",
                    Integer.class, provider, profile.subject());
        } catch (EmptyResultDataAccessException ignored) {
            linkedUserId = null;
        }

        if (linkedUserId != null) return activeUser(linkedUserId);

        String email = profile.email().trim().toLowerCase(Locale.ROOT);
        if (email.isBlank() || email.length() > 150) {
            throw new AuthException("Email nhà cung cấp không hợp lệ");
        }
        // Never auto-link an existing local or staff account by email alone.
        Integer matchingEmails = jdbc.queryForObject(
                "SELECT COUNT(*) FROM \"user\" WHERE LOWER(email) = ?", Integer.class, email);
        if (matchingEmails != null && matchingEmails > 0) {
            throw new AuthException("Email đã có tài khoản; hãy đăng nhập bằng phương thức hiện tại");
        }

        String name = profile.name() == null || profile.name().isBlank() ? email : profile.name().trim();
        if (name.length() > 150) name = name.substring(0, 150);
        try {
            Integer userId = jdbc.queryForObject("""
                    INSERT INTO "user" (role_id, full_name, email, password, is_active)
                    SELECT id, ?, ?, ?, 1 FROM role WHERE name = 'CLIENT'
                    RETURNING id
                    """, Integer.class, name, email, passwordEncoder.encode(UUID.randomUUID().toString()));
            if (userId == null) throw new AuthException("Không thể tạo tài khoản khách hàng");
            jdbc.update("INSERT INTO oauth_identity (user_id, provider, provider_subject) VALUES (?, ?, ?)",
                    userId, provider, profile.subject());
            return activeUser(userId);
        } catch (DataIntegrityViolationException ex) {
            throw new AuthException("Tài khoản đã tồn tại; vui lòng đăng nhập lại");
        }
    }

    private User activeUser(int id) {
        User user = users.findById(id);
        if (user == null || user.getIsActive() != 1) {
            throw new AuthException("Tài khoản không khả dụng");
        }
        return user;
    }
}

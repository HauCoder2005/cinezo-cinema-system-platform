package com.cinezo.service.auth;

import java.util.List;

import org.springframework.http.ResponseCookie;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.cinezo.models.User;
import com.cinezo.repositories.users.UserRepository;
import com.cinezo.security.AccountRoles;
import com.cinezo.security.AuthCookieService;
import com.cinezo.security.AuthUserPrincipal;
import com.cinezo.security.JwtService;
import com.cinezo.security.JwtService.TokenType;
import com.cinezo.service.auth.exceptions.AuthException;
import io.jsonwebtoken.JwtException;

@Service
public class AuthService {
    private final UserRepository users;
    private final JwtService jwt;
    private final EmployeeSessionService sessions;
    private final AuthCookieService cookies;
    private final PasswordEncoder encoder;

    public AuthService(UserRepository users, JwtService jwt, EmployeeSessionService sessions,
            AuthCookieService cookies, PasswordEncoder encoder) {
        this.users = users;
        this.jwt = jwt;
        this.sessions = sessions;
        this.cookies = cookies;
        this.encoder = encoder;
    }

    public record LoginResult(User user, List<ResponseCookie> cookies) {}

    @Transactional
    public LoginResult login(String email, String password, String oldSession, String userAgent, String ip) {
        User user = users.findByEmail(email);
        if (user == null) throw new AuthException("Email không tồn tại");
        if (!encoder.matches(password, user.getPassword())) throw new AuthException("Mật khẩu không đúng");
        return signIn(user, oldSession, userAgent, ip);
    }

    /** Both password and linked OAuth sign-in use this single credential selection policy. */
    @Transactional
    public LoginResult signIn(User user, String oldSession, String userAgent, String ip) {
        if (user != null && user.getIsActive() != 1) throw new AuthException("Tài khoản đã bị khóa");
        if (user == null
                || (!AccountRoles.isEmployee(user.getRoleName()) && !AccountRoles.isCustomer(user.getRoleName()))) {
            throw new AuthException("Tài khoản không khả dụng");
        }
        sessions.revoke(oldSession);
        List<ResponseCookie> issued;
        if (AccountRoles.isEmployee(user.getRoleName())) {
            issued = List.of(cookies.createEmployeeSessionCookie(sessions.create(user, userAgent, ip)),
                    cookies.clearAccessTokenCookie(), cookies.clearRefreshTokenCookie());
        } else {
            issued = List.of(cookies.createAccessTokenCookie(jwt.generateAccessToken(user)),
                    cookies.createRefreshTokenCookie(jwt.generateRefreshToken(user)),
                    cookies.clearEmployeeSessionCookie());
        }
        return new LoginResult(user, issued);
    }

    public String refresh(String token) {
        try {
            var claims = jwt.parseClaims(token, TokenType.REFRESH);
            User user = users.findByEmail(claims.getSubject());
            if (user == null || user.getIsActive() != 1 || !AccountRoles.isCustomer(user.getRoleName())
                    || !Integer.valueOf(user.getAuthVersion()).equals(claims.get("ver", Integer.class))) {
                throw new AuthException("Refresh token không hợp lệ");
            }
            return jwt.generateAccessToken(user);
        } catch (JwtException | IllegalArgumentException ex) {
            throw new AuthException("Refresh token không hợp lệ");
        }
    }

    public List<ResponseCookie> logout(String session) {
        sessions.revoke(session);
        SecurityContextHolder.clearContext();
        return List.of(cookies.clearAccessTokenCookie(), cookies.clearRefreshTokenCookie(),
                cookies.clearEmployeeSessionCookie());
    }

    public String assistantToken(AuthUserPrincipal principal) {
        User user = users.findByEmail(principal.email());
        if (user == null || user.getIsActive() != 1) throw new AuthException("Tài khoản không khả dụng");
        return jwt.generateAssistantToken(user);
    }

    public AuthUserPrincipal getPrincipal() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated()) throw new AuthException("Chưa đăng nhập");
        if (auth.getPrincipal() instanceof AuthUserPrincipal principal) return principal;
        throw new AuthException("Token không hợp lệ");
    }
}

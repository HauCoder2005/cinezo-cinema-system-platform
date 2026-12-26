package com.cinezo.controllers.auth;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.Map;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.cinezo.models.User;
import com.cinezo.security.AuthCookieService;
import com.cinezo.service.auth.AuthService;
import com.cinezo.service.auth.OAuthIdentityService;
import com.cinezo.service.auth.OAuthProviderClient;
import com.cinezo.service.auth.exceptions.AuthException;

import jakarta.servlet.http.HttpServletRequest;

@RestController
@RequestMapping("/api/auth/oauth2")
public class OAuthController {
    private static final SecureRandom RANDOM = new SecureRandom();

    private final OAuthProviderClient providers;
    private final OAuthIdentityService identities;
    private final AuthService auth;
    private final AuthCookieService cookies;

    @Value("${OAUTH_FRONTEND_BASE_URL:http://localhost:3000}")
    private String frontendBaseUrl;

    public OAuthController(OAuthProviderClient providers, OAuthIdentityService identities,
                           AuthService auth, AuthCookieService cookies) {
        this.providers = providers;
        this.identities = identities;
        this.auth = auth;
        this.cookies = cookies;
    }

    @GetMapping("/providers")
    public Map<String, Boolean> availableProviders() {
        return Map.of("google", providers.isConfigured("google"),
                      "facebook", providers.isConfigured("facebook"));
    }

    @GetMapping("/{provider}/start")
    public ResponseEntity<Void> start(@PathVariable String provider) {
        String name = checkedProvider(provider);
        if (!providers.isConfigured(name)) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "OAuth chưa được cấu hình");
        }
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        String state = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        URI destination = providers.authorizationUrl(name, state);
        return ResponseEntity.status(HttpStatus.FOUND)
                .location(destination)
                .header(HttpHeaders.SET_COOKIE, cookies.createOAuthStateCookie(name, state).toString())
                .build();
    }

    @GetMapping("/{provider}/callback")
    public ResponseEntity<Void> callback(@PathVariable String provider,
                                         @RequestParam(required = false) String code,
                                         @RequestParam(required = false) String state,
                                         @RequestParam(required = false) String error,
                                         HttpServletRequest request) {
        String name = checkedProvider(provider);
        String expectedState = cookies.extractOAuthState(request, name);
        if (expectedState == null || state == null ||
                !MessageDigest.isEqual(expectedState.getBytes(StandardCharsets.UTF_8),
                        state.getBytes(StandardCharsets.UTF_8))) {
            return ResponseEntity.badRequest()
                    .header(HttpHeaders.SET_COOKIE, cookies.clearOAuthStateCookie(name).toString())
                    .build();
        }

        String clearState = cookies.clearOAuthStateCookie(name).toString();
        if (error != null || code == null || code.isBlank()) {
            return failure(clearState, "access_denied");
        }
        try {
            OAuthProviderClient.Profile profile = providers.exchangeCode(name, code);
            User user = identities.resolveOrCreate(name, profile);
            AuthService.LoginResult result = auth.signIn(user,
                    cookies.extractCookieValue(request, AuthCookieService.EMPLOYEE_SESSION_COOKIE),
                    request.getHeader(HttpHeaders.USER_AGENT), request.getRemoteAddr());
            return ResponseEntity.status(HttpStatus.FOUND)
                    .location(frontend("/home"))
                    .header(HttpHeaders.SET_COOKIE, clearState)
                    .header(HttpHeaders.SET_COOKIE,
                            result.cookies().stream().map(Object::toString).toArray(String[]::new))
                    .build();
        } catch (AuthException ex) {
            String reason = ex.getMessage().startsWith("Email đã có tài khoản")
                    ? "account_exists" : "invalid_account";
            return failure(clearState, reason);
        } catch (Exception ex) {
            return failure(clearState, "provider_error");
        }
    }

    private ResponseEntity<Void> failure(String clearState, String reason) {
        return ResponseEntity.status(HttpStatus.FOUND)
                .location(frontend("/login?oauth_error=" + reason))
                .header(HttpHeaders.SET_COOKIE, clearState)
                .build();
    }

    private URI frontend(String path) {
        return URI.create(frontendBaseUrl.replaceAll("/+$", "") + path);
    }

    private String checkedProvider(String provider) {
        try {
            return providers.validateProvider(provider);
        } catch (AuthException ex) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Nhà cung cấp không được hỗ trợ");
        }
    }
}

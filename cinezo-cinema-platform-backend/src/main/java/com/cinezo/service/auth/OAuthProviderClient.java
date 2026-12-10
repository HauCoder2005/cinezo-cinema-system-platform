package com.cinezo.service.auth;

import java.net.URI;
import java.time.Duration;
import java.util.Locale;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.util.UriComponentsBuilder;

import com.cinezo.service.auth.exceptions.AuthException;
import com.fasterxml.jackson.databind.JsonNode;

@Component
public class OAuthProviderClient {
    private final RestClient http;

    @Value("${GOOGLE_CLIENT_ID:}") private String googleClientId;
    @Value("${GOOGLE_CLIENT_SECRET:}") private String googleClientSecret;
    @Value("${FACEBOOK_CLIENT_ID:}") private String facebookClientId;
    @Value("${FACEBOOK_CLIENT_SECRET:}") private String facebookClientSecret;
    @Value("${FACEBOOK_GRAPH_VERSION:v27.0}") private String facebookGraphVersion;
    @Value("${OAUTH_BACKEND_BASE_URL:http://localhost:8080}") private String backendBaseUrl;

    public record Profile(String subject, String email, String name) {}

    public OAuthProviderClient() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(5));
        factory.setReadTimeout(Duration.ofSeconds(8));
        this.http = RestClient.builder().requestFactory(factory).build();
    }

    public String validateProvider(String raw) {
        String provider = raw == null ? "" : raw.toLowerCase(Locale.ROOT);
        if (!provider.equals("google") && !provider.equals("facebook")) {
            throw new AuthException("Nhà cung cấp OAuth không được hỗ trợ");
        }
        return provider;
    }

    public boolean isConfigured(String provider) {
        return switch (validateProvider(provider)) {
            case "google" -> !googleClientId.isBlank() && !googleClientSecret.isBlank();
            case "facebook" -> !facebookClientId.isBlank() && !facebookClientSecret.isBlank();
            default -> false;
        };
    }

    public URI authorizationUrl(String provider, String state) {
        requireConfigured(provider);
        String base = provider.equals("google")
                ? "https://accounts.google.com/o/oauth2/v2/auth"
                : "https://www.facebook.com/" + facebookGraphVersion + "/dialog/oauth";
        String scope = provider.equals("google") ? "openid email profile" : "email,public_profile";
        return UriComponentsBuilder.fromUriString(base)
                .queryParam("client_id", clientId(provider))
                .queryParam("redirect_uri", callbackUrl(provider))
                .queryParam("response_type", "code")
                .queryParam("scope", scope)
                .queryParam("state", state)
                .build().encode().toUri();
    }

    public Profile exchangeCode(String provider, String code) {
        requireConfigured(provider);
        if (code == null || code.isBlank()) throw new AuthException("Thiếu authorization code");
        String tokenUrl = provider.equals("google")
                ? "https://oauth2.googleapis.com/token"
                : "https://graph.facebook.com/" + facebookGraphVersion + "/oauth/access_token";
        LinkedMultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("client_id", clientId(provider));
        form.add("client_secret", clientSecret(provider));
        form.add("redirect_uri", callbackUrl(provider));
        form.add("code", code);
        if (provider.equals("google")) form.add("grant_type", "authorization_code");
        JsonNode tokens = http.post().uri(tokenUrl)
                .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                .body(form).retrieve().body(JsonNode.class);
        String accessToken = text(tokens, "access_token");
        if (accessToken == null) throw new AuthException("Nhà cung cấp không trả access token");

        String userInfoUrl = provider.equals("google")
                ? "https://openidconnect.googleapis.com/v1/userinfo"
                : "https://graph.facebook.com/" + facebookGraphVersion + "/me?fields=id,name,email";
        JsonNode info = http.get().uri(userInfoUrl)
                .headers(headers -> headers.setBearerAuth(accessToken))
                .retrieve().body(JsonNode.class);
        String subject = text(info, provider.equals("google") ? "sub" : "id");
        String email = text(info, "email");
        String name = text(info, "name");
        if (subject == null || email == null) {
            throw new AuthException("Tài khoản nhà cung cấp cần chia sẻ email");
        }
        if (provider.equals("google") && (info == null || !info.path("email_verified").asBoolean(false))) {
            throw new AuthException("Email Google chưa được xác minh");
        }
        return new Profile(subject, email, name == null ? email : name);
    }

    private String callbackUrl(String provider) {
        return backendBaseUrl.replaceAll("/+$", "") + "/api/auth/oauth2/" + provider + "/callback";
    }

    private void requireConfigured(String provider) {
        validateProvider(provider);
        if (!isConfigured(provider)) throw new AuthException("OAuth chưa được cấu hình");
    }

    private String clientId(String provider) {
        return provider.equals("google") ? googleClientId : facebookClientId;
    }

    private String clientSecret(String provider) {
        return provider.equals("google") ? googleClientSecret : facebookClientSecret;
    }

    private static String text(JsonNode node, String key) {
        if (node == null || !node.hasNonNull(key)) return null;
        String value = node.path(key).asText().trim();
        return value.isEmpty() ? null : value;
    }
}

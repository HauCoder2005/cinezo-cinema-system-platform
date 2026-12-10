package com.cinezo.controllers.auth;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.net.URI;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.test.util.ReflectionTestUtils;

import com.cinezo.models.User;
import com.cinezo.security.AuthCookieService;
import com.cinezo.service.auth.AuthService;
import com.cinezo.service.auth.OAuthIdentityService;
import com.cinezo.service.auth.OAuthProviderClient;

class OAuthControllerTest {
    private final OAuthProviderClient providers = mock(OAuthProviderClient.class);
    private final OAuthIdentityService identities = mock(OAuthIdentityService.class);
    private final AuthService auth = mock(AuthService.class);
    private final AuthCookieService cookies = mock(AuthCookieService.class);
    private final OAuthController controller = new OAuthController(providers, identities, auth, cookies);

    @BeforeEach
    void setUp() {
        ReflectionTestUtils.setField(controller, "frontendBaseUrl", "http://localhost:3000");
        when(providers.validateProvider("google")).thenReturn("google");
        when(cookies.clearOAuthStateCookie("google"))
                .thenReturn(ResponseCookie.from("oauth_state_google", "").build());
    }

    @Test
    void startSetsStateCookieAndRedirectsToProvider() {
        when(providers.isConfigured("google")).thenReturn(true);
        when(providers.authorizationUrl(eq("google"), any()))
                .thenReturn(URI.create("https://accounts.google.com/o/oauth2/v2/auth"));
        when(cookies.createOAuthStateCookie(eq("google"), any()))
                .thenAnswer(invocation -> ResponseCookie.from("oauth_state_google",
                        invocation.getArgument(1, String.class)).httpOnly(true).build());

        var response = controller.start("google");

        assertEquals(HttpStatus.FOUND, response.getStatusCode());
        assertEquals(URI.create("https://accounts.google.com/o/oauth2/v2/auth"), response.getHeaders().getLocation());
        ArgumentCaptor<String> state = ArgumentCaptor.forClass(String.class);
        verify(providers).authorizationUrl(eq("google"), state.capture());
        assertEquals(43, state.getValue().length());
        assertTrue(response.getHeaders().getFirst("Set-Cookie").contains(state.getValue()));
    }

    @Test
    void callbackRejectsMismatchedStateBeforeExchangingCode() {
        when(cookies.extractOAuthState(any(), eq("google"))).thenReturn("expected");

        var response = controller.callback("google", "code", "attacker", null, new MockHttpServletRequest());

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        verify(providers, never()).exchangeCode(any(), any());
    }

    @Test
    void callbackIssuesExistingAuthCookiesAfterVerifiedIdentity() {
        when(cookies.extractOAuthState(any(), eq("google"))).thenReturn("valid-state");
        when(providers.exchangeCode("google", "code"))
                .thenReturn(new OAuthProviderClient.Profile("subject", "user@example.com", "User"));
        User user = new User();
        user.setId(7);
        user.setIsActive(1);
        when(identities.resolveOrCreate(eq("google"), any())).thenReturn(user);
        when(auth.issueTokens(eq(user), any(), any()))
                .thenReturn(new AuthService.LoginResult("access", "refresh", user));
        when(cookies.createAccessTokenCookie("access"))
                .thenReturn(ResponseCookie.from("access_token", "access").build());
        when(cookies.createRefreshTokenCookie("refresh"))
                .thenReturn(ResponseCookie.from("refresh_token", "refresh").build());

        var response = controller.callback("google", "code", "valid-state", null,
                new MockHttpServletRequest());

        assertEquals(HttpStatus.FOUND, response.getStatusCode());
        assertEquals(URI.create("http://localhost:3000/home"), response.getHeaders().getLocation());
        assertEquals(3, response.getHeaders().get("Set-Cookie").size());
    }
}

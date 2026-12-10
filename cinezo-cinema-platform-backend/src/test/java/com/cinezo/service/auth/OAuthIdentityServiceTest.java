package com.cinezo.service.auth;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import org.junit.jupiter.api.Test;
import org.springframework.dao.EmptyResultDataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;

import com.cinezo.models.User;
import com.cinezo.repositories.users.UserRepository;
import com.cinezo.service.auth.exceptions.AuthException;

class OAuthIdentityServiceTest {
    private final JdbcTemplate jdbc = mock(JdbcTemplate.class);
    private final UserRepository users = mock(UserRepository.class);
    private final PasswordEncoder passwords = mock(PasswordEncoder.class);
    private final OAuthIdentityService service = new OAuthIdentityService(jdbc, users, passwords);

    @Test
    void linkedSubjectSignsIntoItsOwnActiveUser() {
        User user = new User();
        user.setId(12);
        user.setIsActive(1);
        when(jdbc.queryForObject(anyString(), eq(Integer.class), eq("google"), eq("sub-12")))
                .thenReturn(12);
        when(users.findById(12)).thenReturn(user);

        assertEquals(user, service.resolveOrCreate("google",
                new OAuthProviderClient.Profile("sub-12", "changed@example.com", "Changed")));
        verify(passwords, never()).encode(anyString());
    }

    @Test
    void newSubjectCannotTakeOverExistingEmail() {
        when(jdbc.queryForObject(anyString(), eq(Integer.class), eq("facebook"), eq("fb-1")))
                .thenThrow(new EmptyResultDataAccessException(1));
        when(jdbc.queryForObject(anyString(), eq(Integer.class), eq("admin@example.com")))
                .thenReturn(1);

        assertThrows(AuthException.class, () -> service.resolveOrCreate("facebook",
                new OAuthProviderClient.Profile("fb-1", "Admin@Example.com", "Admin")));
        verify(passwords, never()).encode(anyString());
    }

    @Test
    void newSubjectCreatesClientAndProviderLink() {
        when(jdbc.queryForObject(anyString(), eq(Integer.class), eq("google"), eq("sub-new")))
                .thenThrow(new EmptyResultDataAccessException(1));
        when(jdbc.queryForObject(anyString(), eq(Integer.class), eq("new@example.com")))
                .thenReturn(0);
        when(passwords.encode(anyString())).thenReturn("bcrypt-hash");
        when(jdbc.queryForObject(anyString(), eq(Integer.class), eq("New User"),
                eq("new@example.com"), eq("bcrypt-hash"))).thenReturn(31);
        User created = new User();
        created.setId(31);
        created.setIsActive(1);
        when(users.findById(31)).thenReturn(created);

        assertEquals(created, service.resolveOrCreate("google",
                new OAuthProviderClient.Profile("sub-new", "New@Example.com", "New User")));
        verify(jdbc).update(anyString(), eq(31), eq("google"), eq("sub-new"));
    }
}

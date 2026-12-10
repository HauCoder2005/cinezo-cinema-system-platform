package com.cinezo.config;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.security.crypto.password.PasswordEncoder;

import com.cinezo.models.User;
import com.cinezo.repositories.users.UserRepository;

class DatabaseSeederTest {

    private final UserRepository users = org.mockito.Mockito.mock(UserRepository.class);
    private final PasswordEncoder encoder = org.mockito.Mockito.mock(PasswordEncoder.class);
    private final DatabaseSeeder seeder = new DatabaseSeeder();

    @Test
    void refusesAdminSeedWithoutExplicitPassword() {
        var runner = seeder.initAdminAccount(users, encoder, "admin@example.test", "");

        assertThrows(IllegalStateException.class, () -> runner.run());
        verify(users, never()).save(any(User.class));
    }

    @Test
    void encodesProvidedPasswordBeforeSaving() throws Exception {
        when(users.existsByEmail("admin@example.test")).thenReturn(false);
        when(encoder.encode("provided-password")).thenReturn("encoded-password");
        var runner = seeder.initAdminAccount(
                users, encoder, "admin@example.test", "provided-password");

        runner.run();

        ArgumentCaptor<User> saved = ArgumentCaptor.forClass(User.class);
        verify(users).save(saved.capture());
        assertEquals("admin@example.test", saved.getValue().getEmail());
        assertEquals("encoded-password", saved.getValue().getPassword());
    }
}

package com.cinezo.security;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;
import java.time.LocalDate;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;

import com.cinezo.dtos.users.admin.UpdateUserRequestDTO;
import com.cinezo.models.User;
import com.cinezo.repositories.users.UserRepository;
import com.cinezo.service.auth.AuthService;
import com.cinezo.service.auth.RefreshTokenService;
import com.cinezo.service.auth.exceptions.AuthException;
import com.cinezo.service.users.UserService;
import com.cinezo.repositories.showtime.ShowtimeSchedulerAdminRepository;
import com.cinezo.service.showtime.ShowtimeSchedulerAdminService;
import com.cinezo.repositories.cinema.CinemaRepository;
import com.cinezo.service.cinema.CinemaService;
import com.cinezo.dtos.cinema.CinemaRequestDTO;

class AuthRbacRegressionTest {

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void lockedUserCannotLoginOrRefresh() {
        UserRepository users = mock(UserRepository.class);
        JwtService jwt = mock(JwtService.class);
        RefreshTokenService refreshTokens = mock(RefreshTokenService.class);
        PasswordEncoder encoder = mock(PasswordEncoder.class);
        AuthService auth = new AuthService(users, jwt, refreshTokens, encoder);
        User locked = user("manager@test.local", "MANAGER", 7, 2, 0);
        locked.setPassword("hash");
        when(users.findByEmail(locked.getEmail())).thenReturn(locked);
        when(users.findById(10)).thenReturn(locked);
        when(encoder.matches("password", "hash")).thenReturn(true);
        when(refreshTokens.rotateRefreshToken("old", null, null))
                .thenReturn(new RefreshTokenService.RotationResult("new", 10));

        assertThrows(AuthException.class, () -> auth.login(locked.getEmail(), "password"));
        assertThrows(AuthException.class, () -> auth.refresh("old", null, null));
        verify(refreshTokens, never()).createRefreshToken(anyInt(), any(), any());
        verify(refreshTokens).revokeToken("new");
        verify(jwt, never()).generateAccessToken(any());
    }

    @Test
    void jwtUsesCurrentDatabaseRoleAndRejectsLockedAccount() throws Exception {
        JwtService jwt = mock(JwtService.class);
        AuthCookieService cookies = mock(AuthCookieService.class);
        UserRepository users = mock(UserRepository.class);
        JwtAuthFilter filter = new JwtAuthFilter(jwt, cookies, users);
        when(jwt.validateToken("signed")).thenReturn(true);
        when(jwt.getEmail("signed")).thenReturn("staff@test.local");
        when(users.findByEmail("staff@test.local"))
                .thenReturn(user("staff@test.local", "STAFF", 7, 3, 1))
                .thenReturn(user("staff@test.local", "STAFF", 7, 3, 0));

        MockHttpServletRequest first = requestWithBearerToken();
        filter.doFilter(first, new MockHttpServletResponse(), new MockFilterChain());
        AuthUserPrincipal principal = assertInstanceOf(AuthUserPrincipal.class,
                SecurityContextHolder.getContext().getAuthentication().getPrincipal());
        assertEquals("STAFF", principal.role());
        assertEquals(7, principal.cinemaId());

        SecurityContextHolder.clearContext();
        filter.doFilter(requestWithBearerToken(), new MockHttpServletResponse(), new MockFilterChain());
        assertNull(SecurityContextHolder.getContext().getAuthentication());
    }

    @Test
    void jwtAcceptsClientRoleUsedByDatabaseAndFrontend() throws Exception {
        JwtService jwt = mock(JwtService.class);
        AuthCookieService cookies = mock(AuthCookieService.class);
        UserRepository users = mock(UserRepository.class);
        when(jwt.validateToken("signed")).thenReturn(true);
        when(jwt.getEmail("signed")).thenReturn("client@test.local");
        when(users.findByEmail("client@test.local"))
                .thenReturn(user("client@test.local", "CLIENT", 0, 2, 1));

        new JwtAuthFilter(jwt, cookies, users)
                .doFilter(requestWithBearerToken(), new MockHttpServletResponse(), new MockFilterChain());

        AuthUserPrincipal principal = assertInstanceOf(AuthUserPrincipal.class,
                SecurityContextHolder.getContext().getAuthentication().getPrincipal());
        assertEquals("CLIENT", principal.role());
    }

    @Test
    void managerCannotPromoteOrMoveStaffOrLockOtherManager() {
        UserRepository users = mock(UserRepository.class);
        UserService service = new UserService(users, mock(PasswordEncoder.class), mock(AuthService.class));
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(
                new AuthUserPrincipal("manager@test.local", "MANAGER", 7), null, List.of()));
        when(users.findById(10)).thenReturn(user("staff@test.local", "STAFF", 7, 3, 1));
        when(users.findById(11)).thenReturn(user("manager2@test.local", "MANAGER", 7, 2, 1));

        UpdateUserRequestDTO promote = new UpdateUserRequestDTO();
        promote.setRoleId(2);
        assertThrows(RuntimeException.class, () -> service.updateUser(10, promote));

        UpdateUserRequestDTO move = new UpdateUserRequestDTO();
        move.setCinemaId(8);
        assertThrows(RuntimeException.class, () -> service.updateUser(10, move));
        assertThrows(RuntimeException.class, () -> service.lockUser(11));
        verify(users, never()).updateUser(anyInt(), any());

        UpdateUserRequestDTO allowed = new UpdateUserRequestDTO();
        allowed.setFullName("Updated Staff");
        service.updateUser(10, allowed);
        verify(users).updateUser(10, allowed);
    }

    @Test
    void managerCannotReadOrCancelAnotherCinemasShowtime() {
        ShowtimeSchedulerAdminRepository showtimes = mock(ShowtimeSchedulerAdminRepository.class);
        AuthService auth = mock(AuthService.class);
        when(auth.getPrincipal()).thenReturn(new AuthUserPrincipal("manager@test.local", "MANAGER", 7));
        ShowtimeSchedulerAdminService service = new ShowtimeSchedulerAdminService(showtimes, auth,
                new com.cinezo.service.media.PublicMediaUrl("/media"));

        assertThrows(AccessDeniedException.class, () -> service.getScheduler(8, LocalDate.now()));
        assertThrows(AccessDeniedException.class, () -> service.cancelShowtime(42));
        verify(showtimes, never()).findShowtimeById(anyInt());
        verify(showtimes, never()).updateStatus(anyInt(), any());
        assertNotNull(service.getScheduler(7, LocalDate.now()));
    }

    @Test
    void managerCannotChangeAnotherCinemaOrCreateOne() {
        CinemaRepository cinemas = mock(CinemaRepository.class);
        AuthService auth = mock(AuthService.class);
        when(auth.getPrincipal()).thenReturn(new AuthUserPrincipal("manager@test.local", "MANAGER", 7));
        CinemaService service = new CinemaService(cinemas, auth);

        assertThrows(AccessDeniedException.class, () -> service.update(8, new CinemaRequestDTO()));
        assertThrows(AccessDeniedException.class, () -> service.activate(8));
        assertThrows(AccessDeniedException.class, () -> service.create(new CinemaRequestDTO()));
        verify(cinemas, never()).findById(anyInt());
    }

    @Test
    void managerWithoutCinemaCannotListAllStaffAndCannotListCustomers() {
        UserRepository users = mock(UserRepository.class);
        AuthService auth = mock(AuthService.class);
        UserService service = new UserService(users, mock(PasswordEncoder.class), auth);
        when(auth.getPrincipal()).thenReturn(new AuthUserPrincipal("manager@test.local", "MANAGER", null));

        assertThrows(AccessDeniedException.class, () -> service.getStaffs(1, 10, null, null));
        assertThrows(AccessDeniedException.class, () -> service.getCustomers(1, 10, null));
        verify(users, never()).findPagedUsers(any(), any(), any(), anyInt(), anyInt());
    }

    private MockHttpServletRequest requestWithBearerToken() {
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/users/me");
        request.setServletPath("/api/users/me");
        request.addHeader("Authorization", "Bearer signed");
        return request;
    }

    private User user(String email, String role, int cinemaId, int roleId, int active) {
        User user = new User();
        user.setEmail(email);
        user.setRoleName(role);
        user.setCinemaId(cinemaId);
        user.setRoleId(roleId);
        user.setIsActive(active);
        return user;
    }
}

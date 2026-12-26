package com.cinezo.security;

import java.util.List;

import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;

import com.cinezo.models.User;
import jakarta.servlet.http.HttpServletRequest;

/** Map only a current database account to a principal, identically for sessions and JWTs. */
public final class RequestAuthentication {
    private RequestAuthentication() {}

    public static void authenticate(User user, HttpServletRequest request) {
        String role = user.getRoleName();
        AuthUserPrincipal principal = new AuthUserPrincipal(user.getEmail(), role,
                user.getCinemaId() > 0 ? user.getCinemaId() : null, user.getFullName());
        var authentication = new UsernamePasswordAuthenticationToken(principal, null,
                List.of(new SimpleGrantedAuthority(role), new SimpleGrantedAuthority("ROLE_" + role)));
        authentication.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
        SecurityContextHolder.getContext().setAuthentication(authentication);
    }
}

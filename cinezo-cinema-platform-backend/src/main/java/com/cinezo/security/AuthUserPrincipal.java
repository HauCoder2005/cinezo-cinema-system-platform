package com.cinezo.security;

public record AuthUserPrincipal(String email, String role, Integer cinemaId, String fullName) {
    public AuthUserPrincipal(String email, String role, Integer cinemaId) {
        this(email, role, cinemaId, null);
    }
}

package com.cinezo.security;

public record AuthUserPrincipal(String email, String role, Integer cinemaId) {}

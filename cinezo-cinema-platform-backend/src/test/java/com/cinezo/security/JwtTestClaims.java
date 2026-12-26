package com.cinezo.security;

import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.doThrow;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;

/** Test fixtures identify the token purpose explicitly, just like real token readers. */
public final class JwtTestClaims {
    private JwtTestClaims() {}

    public static Claims claims(String email) {
        return Jwts.claims().subject(email).add("ver", 0).build();
    }

    public static void stub(JwtService jwt, String token, String email, JwtService.TokenType type) {
        if (type != JwtService.TokenType.ACCESS) {
            doThrow(new JwtException("Wrong type")).when(jwt).parseClaims(token, JwtService.TokenType.ACCESS);
        }
        doReturn(claims(email)).when(jwt).parseClaims(token, type);
    }
}

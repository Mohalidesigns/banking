package com.banking.backend.auth;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.UUID;

@Service
public class JwtService {

    private final SecretKey key;
    private final long expirationMs;

    public JwtService(
            @Value("${app.jwt.secret}") String secret,
            @Value("${app.jwt.expiration-ms:86400000}") long expirationMs
    ) {
        this.key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        this.expirationMs = expirationMs;
    }

    public String generateToken(AppUserEntity user) {
        Date now = new Date();
        Date expiry = new Date(now.getTime() + expirationMs);
        var builder = Jwts.builder()
                .subject(user.getId().toString())
                .claim("email", user.getEmail())
                .claim("fullName", user.getFullName())
                .claim("role", user.getRoleKey())
                .issuedAt(now)
                .expiration(expiry);

        if (user.getPortalInstitutionId() != null) {
            builder.claim("institutionId", user.getPortalInstitutionId().toString());
            builder.claim("institutionCode", user.getPortalInstitutionCode());
        }
        return builder.signWith(key).compact();
    }

    public AuthenticatedActor parseToken(String token) {
        Claims claims = Jwts.parser()
                .verifyWith(key)
                .build()
                .parseSignedClaims(token)
                .getPayload();

        UUID userId = UUID.fromString(claims.getSubject());
        String email = claims.get("email", String.class);
        String fullName = claims.get("fullName", String.class);
        RoleKey role = RoleKey.fromKey(claims.get("role", String.class));
        String instIdStr = claims.get("institutionId", String.class);
        UUID instId = instIdStr != null ? UUID.fromString(instIdStr) : null;
        String instCode = claims.get("institutionCode", String.class);
        return new AuthenticatedActor(userId, fullName, email, role, instId, instCode);
    }
}

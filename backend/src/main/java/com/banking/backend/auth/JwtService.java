package com.banking.backend.auth;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.UUID;

@Service
public class JwtService {

    static final int MIN_SECRET_BYTES = 32;
    private static final String DEV_FALLBACK_SECRET =
            "dev-profile-only-ephemeral-signing-key-not-for-prod";

    private final SecretKey key;
    private final long expirationMs;

    @Autowired
    public JwtService(
            @Value("${app.jwt.secret:}") String secret,
            @Value("${app.jwt.expiration-ms:86400000}") long expirationMs,
            Environment environment
    ) {
        boolean isDevProfile = environment != null && environment.acceptsProfiles(Profiles.of("dev"));
        String resolved = resolveAndValidateSecret(secret, isDevProfile);
        this.key = Keys.hmacShaKeyFor(resolved.getBytes(StandardCharsets.UTF_8));
        this.expirationMs = expirationMs;
    }

    static String resolveAndValidateSecret(String configuredSecret, boolean isDevProfile) {
        if ((configuredSecret == null || configuredSecret.isBlank()) && isDevProfile) {
            return DEV_FALLBACK_SECRET;
        }
        if (configuredSecret == null || configuredSecret.isBlank()) {
            throw new IllegalStateException(
                    "APP_JWT_SECRET (app.jwt.secret) must be configured outside the 'dev' profile"
            );
        }
        int byteLength = configuredSecret.getBytes(StandardCharsets.UTF_8).length;
        if (byteLength < MIN_SECRET_BYTES) {
            throw new IllegalStateException(
                    "APP_JWT_SECRET (app.jwt.secret) must be at least " + MIN_SECRET_BYTES
                            + " bytes (got " + byteLength + " bytes)"
            );
        }
        return configuredSecret;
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

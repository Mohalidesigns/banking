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
            @Value("${app.jwt.expiration-ms:900000}") long expirationMs,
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

    public static final String ISSUER = "atheris-reg";
    public static final String AUDIENCE = "atheris-reg-api";
    /** Restricted scopes: the token may only reach the enrolment / password-change endpoints. */
    public static final String SCOPE_MFA_ENROL = "mfa-enrol";
    public static final String SCOPE_PASSWORD_CHANGE = "password-change";

    public record ParsedToken(AuthenticatedActor actor, int tokenVersion, String scope, String jti) {}

    public long getExpirationMs() {
        return expirationMs;
    }

    public String generateToken(AppUserEntity user) {
        return generateToken(user, null);
    }

    public String generateToken(AppUserEntity user, String scope) {
        Date now = new Date();
        Date expiry = new Date(now.getTime() + expirationMs);
        var builder = Jwts.builder()
                .issuer(ISSUER)
                .audience().add(AUDIENCE).and()
                .id(UUID.randomUUID().toString())
                .subject(user.getId().toString())
                .claim("email", user.getEmail())
                .claim("fullName", user.getFullName())
                .claim("role", user.getRoleKey())
                .claim("tv", user.getTokenVersion())
                .issuedAt(now)
                .expiration(expiry);
        if (scope != null) {
            builder.claim("scope", scope);
        }
        if (user.getPortalInstitutionId() != null) {
            builder.claim("institutionId", user.getPortalInstitutionId().toString());
            builder.claim("institutionCode", user.getPortalInstitutionCode());
        }
        return builder.signWith(key).compact();
    }

    public AuthenticatedActor parseToken(String token) {
        return parse(token).actor();
    }

    /** Verifies signature, expiry, issuer and audience. Token-version and account state are checked by JwtAuthFilter. */
    public ParsedToken parse(String token) {
        Claims claims = Jwts.parser()
                .verifyWith(key)
                .requireIssuer(ISSUER)
                .requireAudience(AUDIENCE)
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
        Integer tv = claims.get("tv", Integer.class);
        return new ParsedToken(
                new AuthenticatedActor(userId, fullName, email, role, instId, instCode),
                tv == null ? -1 : tv,
                claims.get("scope", String.class),
                claims.getId());
    }
}

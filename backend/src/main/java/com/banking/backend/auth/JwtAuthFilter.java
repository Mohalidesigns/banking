package com.banking.backend.auth;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Authenticates Bearer access tokens. Beyond signature/expiry/iss/aud (JwtService) it rejects tokens
 * whose user is suspended or whose token_version is stale (role change, suspension, password change,
 * logout-all), and confines restricted-scope tokens to the enrolment / password-change endpoints.
 */
@Component
public class JwtAuthFilter extends OncePerRequestFilter {

    private static final Set<String> ALWAYS_ALLOWED_FOR_RESTRICTED = Set.of(
            "/api/v1/auth/me", "/api/v1/auth/logout", "/api/v1/auth/refresh");

    private static final Map<String, Set<String>> SCOPE_PATHS = Map.of(
            JwtService.SCOPE_MFA_ENROL, Set.of("/api/v1/auth/mfa/setup", "/api/v1/auth/mfa/verify-setup"),
            JwtService.SCOPE_PASSWORD_CHANGE, Set.of("/api/v1/auth/change-password"));

    private final JwtService jwtService;
    private final AppUserRepository userRepository;

    public JwtAuthFilter(JwtService jwtService, AppUserRepository userRepository) {
        this.jwtService = jwtService;
        this.userRepository = userRepository;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        String header = request.getHeader("Authorization");
        if (header != null && header.startsWith("Bearer ")) {
            JwtService.ParsedToken parsed = null;
            try {
                parsed = jwtService.parse(header.substring(7));
            } catch (Exception ignored) {
                SecurityContextHolder.clearContext();
            }
            if (parsed != null && isCurrent(parsed)) {
                if (parsed.scope() != null && !scopeAllows(parsed.scope(), request.getRequestURI())) {
                    String code = JwtService.SCOPE_MFA_ENROL.equals(parsed.scope())
                            ? "MFA_ENROLMENT_REQUIRED" : "PASSWORD_CHANGE_REQUIRED";
                    response.setStatus(403);
                    response.setContentType("application/json");
                    response.getWriter().write("{\"status\":403,\"error\":\"Forbidden\",\"code\":\"" + code
                            + "\",\"message\":\"Complete " + parsed.scope() + " before using the platform\"}");
                    return;
                }
                AuthenticatedActor actor = parsed.actor();
                var authority = new SimpleGrantedAuthority("ROLE_" + actor.role().name());
                var auth = new UsernamePasswordAuthenticationToken(actor, null, List.of(authority));
                SecurityContextHolder.getContext().setAuthentication(auth);
            }
        }
        filterChain.doFilter(request, response);
    }

    private boolean isCurrent(JwtService.ParsedToken parsed) {
        return userRepository.findTokenState(parsed.actor().userId())
                .map(state -> state.getActive() && state.getTokenVersion() == parsed.tokenVersion())
                .orElse(false);
    }

    private static boolean scopeAllows(String scope, String path) {
        return ALWAYS_ALLOWED_FOR_RESTRICTED.contains(path)
                || SCOPE_PATHS.getOrDefault(scope, Set.of()).contains(path);
    }
}

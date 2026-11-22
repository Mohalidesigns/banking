package com.banking.backend.auth;

import com.banking.backend.auth.dto.AuthDtos.PasswordResetRequest;
import com.banking.backend.auth.dto.AuthDtos.PasswordResetResponse;
import com.banking.backend.auth.dto.AuthDtos.PortalLoginRequest;
import com.banking.backend.auth.dto.AuthDtos.RegulatorLoginRequest;
import com.banking.backend.auth.dto.AuthDtos.SessionResponse;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/login")
    public SessionResponse login(@Valid @RequestBody RegulatorLoginRequest req) {
        return authService.signIn(req);
    }

    @PostMapping("/portal-login")
    public SessionResponse portalLogin(@Valid @RequestBody PortalLoginRequest req) {
        return authService.portalSignIn(req);
    }

    @GetMapping("/me")
    public SessionResponse me(@AuthenticationPrincipal AuthenticatedActor actor) {
        return authService.currentSession(actor.userId());
    }

    @PostMapping("/password-reset/request")
    public PasswordResetResponse requestReset(@Valid @RequestBody PasswordResetRequest req) {
        return authService.requestPasswordReset(req.email());
    }
}

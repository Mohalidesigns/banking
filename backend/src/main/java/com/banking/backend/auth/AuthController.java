package com.banking.backend.auth;

import com.banking.backend.auth.dto.AuthDtos.PasswordResetConfirmRequest;
import com.banking.backend.auth.dto.AuthDtos.ChangePasswordRequest;
import com.banking.backend.auth.dto.AuthDtos.LogoutRequest;
import com.banking.backend.auth.dto.AuthDtos.RefreshRequest;
import com.banking.backend.auth.dto.AuthDtos.MfaSetupRequest;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.http.HttpStatus;
import jakarta.servlet.http.HttpServletRequest;
import com.banking.backend.auth.dto.AuthDtos.MfaCodeRequest;
import com.banking.backend.auth.dto.AuthDtos.MfaSetupResponse;
import com.banking.backend.auth.dto.AuthDtos.MfaStatusResponse;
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
    public SessionResponse login(@Valid @RequestBody RegulatorLoginRequest req, HttpServletRequest http) {
        return authService.signIn(req, http.getRemoteAddr());
    }

    @PostMapping("/portal-login")
    public SessionResponse portalLogin(@Valid @RequestBody PortalLoginRequest req, HttpServletRequest http) {
        return authService.portalSignIn(req, http.getRemoteAddr());
    }

    @GetMapping("/me")
    public SessionResponse me(@AuthenticationPrincipal AuthenticatedActor actor) {
        return authService.currentSession(actor.userId());
    }

    @PostMapping("/password-reset/request")
    public PasswordResetResponse requestReset(@Valid @RequestBody PasswordResetRequest req, HttpServletRequest http) {
        return authService.requestPasswordReset(req.email(), http.getRemoteAddr());
    }

    @PostMapping("/mfa/setup")
    public MfaSetupResponse setupMfa(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @RequestBody(required = false) MfaSetupRequest req
    ) {
        return authService.setupMfa(actor.userId(), req == null ? null : req.code());
    }

    @PostMapping("/mfa/verify-setup")
    public MfaStatusResponse verifyMfaSetup(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @Valid @RequestBody MfaCodeRequest req
    ) {
        return authService.verifyMfaSetup(actor.userId(), req.code());
    }

    @PostMapping("/mfa/disable")
    public MfaStatusResponse disableMfa(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @Valid @RequestBody MfaCodeRequest req
    ) {
        return authService.disableMfa(actor.userId(), req.code());
    }

    @PostMapping("/refresh")
    public SessionResponse refresh(@Valid @RequestBody RefreshRequest req) {
        return authService.refresh(req.refreshToken());
    }

    @PostMapping("/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void logout(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @RequestBody(required = false) LogoutRequest req
    ) {
        authService.logout(actor, req);
    }

    @PostMapping("/change-password")
    public SessionResponse changePassword(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @Valid @RequestBody ChangePasswordRequest req
    ) {
        return authService.changePassword(actor.userId(), req);
    }

    @PostMapping("/password-reset/confirm")
    public PasswordResetResponse confirmReset(@Valid @RequestBody PasswordResetConfirmRequest req) {
        return authService.confirmPasswordReset(req);
    }
}

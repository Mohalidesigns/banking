package com.banking.backend.admin;

import com.banking.backend.admin.dto.AdminDtos.AdminUserDto;
import com.banking.backend.admin.dto.AdminDtos.AuditEventDto;
import com.banking.backend.admin.dto.AdminDtos.CreateTeamRequest;
import com.banking.backend.admin.dto.AdminDtos.CreateUserRequest;
import com.banking.backend.admin.dto.AdminDtos.RoleSummaryDto;
import com.banking.backend.admin.dto.AdminDtos.TeamDto;
import com.banking.backend.auth.AuthenticatedActor;
import com.banking.backend.common.api.PaginatedResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/admin")
public class AdminController {

    private final AdminService adminService;

    public AdminController(AdminService adminService) {
        this.adminService = adminService;
    }

    @GetMapping("/users")
    public List<AdminUserDto> listUsers(@AuthenticationPrincipal AuthenticatedActor actor) {
        return adminService.listUsers(actor);
    }

    @PostMapping("/users")
    @ResponseStatus(HttpStatus.CREATED)
    public AdminUserDto provisionUser(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @Valid @RequestBody CreateUserRequest req
    ) {
        return adminService.provisionUser(actor, req);
    }

    @PostMapping("/users/{userId}/suspend")
    public AdminUserDto suspendUser(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID userId
    ) {
        return adminService.setUserActive(actor, userId, false);
    }

    @PostMapping("/users/{userId}/reactivate")
    public AdminUserDto reactivateUser(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @PathVariable UUID userId
    ) {
        return adminService.setUserActive(actor, userId, true);
    }

    @GetMapping("/roles")
    public List<RoleSummaryDto> listRoles(@AuthenticationPrincipal AuthenticatedActor actor) {
        return adminService.listRoles(actor);
    }

    @GetMapping("/teams")
    public List<TeamDto> listTeams(@AuthenticationPrincipal AuthenticatedActor actor) {
        return adminService.listTeams(actor);
    }

    @PostMapping("/teams")
    @ResponseStatus(HttpStatus.CREATED)
    public TeamDto createTeam(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @Valid @RequestBody CreateTeamRequest req
    ) {
        return adminService.createTeam(actor, req);
    }

    @GetMapping("/audit-trail")
    public PaginatedResponse<AuditEventDto> listAuditTrail(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int pageSize
    ) {
        return adminService.listAuditTrail(actor, page, pageSize);
    }
}

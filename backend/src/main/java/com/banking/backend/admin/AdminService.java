package com.banking.backend.admin;

import com.banking.backend.admin.dto.AdminDtos.AdminUserDto;
import com.banking.backend.admin.dto.AdminDtos.AuditEventDto;
import com.banking.backend.admin.dto.AdminDtos.CreateTeamRequest;
import com.banking.backend.admin.dto.AdminDtos.CreateUserRequest;
import com.banking.backend.admin.dto.AdminDtos.RoleSummaryDto;
import com.banking.backend.admin.dto.AdminDtos.TeamDto;
import com.banking.backend.auth.AppUserEntity;
import com.banking.backend.auth.AppUserRepository;
import com.banking.backend.auth.AuthenticatedActor;
import com.banking.backend.auth.RoleKey;
import com.banking.backend.common.api.PaginatedResponse;
import com.banking.backend.common.exception.ConflictException;
import com.banking.backend.common.exception.ResourceNotFoundException;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Arrays;
import java.util.List;
import java.util.UUID;

@Service
public class AdminService {

    private final AppUserRepository userRepository;
    private final SupervisoryTeamRepository teamRepository;
    private final AuditEventRepository auditRepository;
    private final AuditService auditService;
    private final PasswordEncoder passwordEncoder;

    public AdminService(
            AppUserRepository userRepository,
            SupervisoryTeamRepository teamRepository,
            AuditEventRepository auditRepository,
            AuditService auditService,
            PasswordEncoder passwordEncoder
    ) {
        this.userRepository = userRepository;
        this.teamRepository = teamRepository;
        this.auditRepository = auditRepository;
        this.auditService = auditService;
        this.passwordEncoder = passwordEncoder;
    }

    public List<AdminUserDto> listUsers(AuthenticatedActor actor) {
        actor.requireRegulator("view-users");
        return userRepository.findAll().stream().map(this::toUserDto).toList();
    }

    @Transactional
    public AdminUserDto provisionUser(AuthenticatedActor actor, CreateUserRequest req) {
        AdminPermissionPolicy.requireManageUsers(actor);
        if (userRepository.findByEmailIgnoreCase(req.email().trim()).isPresent()) {
            throw new ConflictException("Email already registered: " + req.email());
        }
        RoleKey role = RoleKey.fromKey(req.roleKey());

        AppUserEntity entity = new AppUserEntity();
        entity.setId(UUID.randomUUID());
        entity.setStaffId("REG-" + (100 + userRepository.count() + 1));
        entity.setFullName(req.fullName().trim());
        entity.setEmail(req.email().trim().toLowerCase());
        entity.setInitials(computeInitials(req.fullName()));
        entity.setJobTitle(req.jobTitle().trim());
        entity.setRoleKey(role.getKey());
        entity.setPasswordHash(passwordEncoder.encode(
                req.initialPassword() != null && !req.initialPassword().isBlank()
                        ? req.initialPassword()
                        : "demo1234"
        ));
        entity.setActive(true);
        entity.setMfaEnabled(true);

        AppUserEntity saved = userRepository.save(entity);
        auditService.record(actor, "USER_PROVISIONED", "User", saved.getId().toString(),
                "Provisioned " + saved.getEmail() + " with role " + role.getKey());
        return toUserDto(saved);
    }

    @Transactional
    public AdminUserDto setUserActive(AuthenticatedActor actor, UUID userId, boolean active) {
        AdminPermissionPolicy.requireManageUsers(actor);
        AppUserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found: " + userId));
        user.setActive(active);
        AppUserEntity saved = userRepository.save(user);
        auditService.record(actor, active ? "USER_REACTIVATED" : "USER_SUSPENDED",
                "User", saved.getId().toString(),
                (active ? "Reactivated " : "Suspended ") + saved.getEmail());
        return toUserDto(saved);
    }

    public List<RoleSummaryDto> listRoles(AuthenticatedActor actor) {
        actor.requireRegulator("view-roles");
        List<AppUserEntity> users = userRepository.findAll();
        return Arrays.stream(RoleKey.values())
                .map(r -> new RoleSummaryDto(
                        r.getKey(),
                        r.getLabel(),
                        r.isInstitutionRole(),
                        users.stream().filter(u -> u.getRoleKey().equals(r.getKey())).count()
                ))
                .toList();
    }

    public List<TeamDto> listTeams(AuthenticatedActor actor) {
        actor.requireRegulator("view-teams");
        return teamRepository.findAllByOrderByNameAsc().stream()
                .map(t -> new TeamDto(t.getId(), t.getName(), t.getDepartment(), t.getLeadUserId(), t.getLeadName()))
                .toList();
    }

    @Transactional
    public TeamDto createTeam(AuthenticatedActor actor, CreateTeamRequest req) {
        AdminPermissionPolicy.requireManageTeams(actor);
        SupervisoryTeamEntity entity = new SupervisoryTeamEntity();
        entity.setName(req.name().trim());
        entity.setDepartment(req.department().trim());
        entity.setLeadUserId(req.leadUserId());
        entity.setLeadName(req.leadName().trim());
        SupervisoryTeamEntity saved = teamRepository.save(entity);
        auditService.record(actor, "TEAM_CREATED", "Team", saved.getId().toString(),
                "Created supervisory team " + saved.getName());
        return new TeamDto(saved.getId(), saved.getName(), saved.getDepartment(), saved.getLeadUserId(), saved.getLeadName());
    }

    public PaginatedResponse<AuditEventDto> listAuditTrail(AuthenticatedActor actor, int page, int pageSize) {
        AdminPermissionPolicy.requireViewAuditTrail(actor);
        var springPage = auditRepository
                .findAllByOrderByOccurredAtDesc(PageRequest.of(Math.max(page - 1, 0), Math.min(Math.max(pageSize, 1), 100)))
                .map(e -> new AuditEventDto(
                        e.getId(), e.getCorrelationId(), e.getActorId(), e.getActorName(),
                        e.getActorRole(), e.getAction(), e.getTargetType(), e.getTargetId(),
                        e.getOutcome(), e.getDetail(), e.getOccurredAt()
                ));
        return PaginatedResponse.from(springPage);
    }

    private AdminUserDto toUserDto(AppUserEntity u) {
        RoleKey role = RoleKey.fromKey(u.getRoleKey());
        return new AdminUserDto(
                u.getId(), u.getStaffId(), u.getFullName(), u.getEmail(), u.getInitials(),
                u.getJobTitle(), u.getRoleKey(), role.getLabel(), u.isActive(), u.isMfaEnabled(),
                u.getPortalInstitutionCode()
        );
    }

    private static String computeInitials(String fullName) {
        String[] parts = fullName.trim().split("\\s+");
        if (parts.length == 0) return "U";
        if (parts.length == 1) return parts[0].substring(0, Math.min(2, parts[0].length())).toUpperCase();
        return ("" + parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
    }
}

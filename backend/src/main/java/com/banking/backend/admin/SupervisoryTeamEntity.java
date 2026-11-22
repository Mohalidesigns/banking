package com.banking.backend.admin;

import com.banking.backend.common.domain.AuditableEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import java.util.UUID;

@Entity
@Table(name = "supervisory_teams")
public class SupervisoryTeamEntity extends AuditableEntity {

    @Column(nullable = false, unique = true, length = 120)
    private String name;

    @Column(nullable = false, length = 160)
    private String department;

    @Column(name = "lead_user_id")
    private UUID leadUserId;

    @Column(name = "lead_name", nullable = false, length = 160)
    private String leadName;

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getDepartment() { return department; }
    public void setDepartment(String department) { this.department = department; }
    public UUID getLeadUserId() { return leadUserId; }
    public void setLeadUserId(UUID leadUserId) { this.leadUserId = leadUserId; }
    public String getLeadName() { return leadName; }
    public void setLeadName(String leadName) { this.leadName = leadName; }
}

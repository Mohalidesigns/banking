package com.banking.backend.auth;

import com.banking.backend.common.domain.AuditableEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

@Entity
@Table(name = "jurisdictions")
public class JurisdictionEntity extends AuditableEntity {

    @Column(nullable = false, unique = true, length = 32)
    private String code;

    @Column(nullable = false, length = 160)
    private String name;

    @Column(name = "short_name", nullable = false, length = 64)
    private String shortName;

    @Column(nullable = false, length = 16)
    private String currency;

    @Column(nullable = false)
    private boolean active = true;

    public String getCode() { return code; }
    public String getName() { return name; }
    public String getShortName() { return shortName; }
    public String getCurrency() { return currency; }
    public boolean isActive() { return active; }
}

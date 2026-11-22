package com.banking.backend.institution;

import com.banking.backend.common.domain.AuditableEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "institutions")
public class InstitutionEntity extends AuditableEntity {

    @Column(nullable = false, unique = true, length = 32)
    private String code;

    @Column(name = "legal_name", nullable = false, length = 200)
    private String legalName;

    @Column(name = "trading_name", nullable = false, length = 180)
    private String tradingName;

    @Column(name = "registration_number", nullable = false, length = 64)
    private String registrationNumber;

    @Column(name = "licence_number", nullable = false, length = 64)
    private String licenceNumber;

    @Column(name = "licence_type", nullable = false, length = 120)
    private String licenceType;

    @Column(name = "licence_status", nullable = false, length = 32)
    private String licenceStatus;

    @Column(nullable = false, length = 64)
    private String category;

    @Column(name = "legal_form", nullable = false, length = 80)
    private String legalForm;

    @Column(name = "ownership_type", nullable = false, length = 80)
    private String ownershipType;

    @Column(name = "jurisdiction_id", nullable = false)
    private UUID jurisdictionId;

    @Column(nullable = false, length = 16)
    private String currency;

    @Column(nullable = false, length = 80)
    private String region;

    @Column(nullable = false, length = 80)
    private String country;

    @Column(name = "incorporation_date", nullable = false)
    private LocalDate incorporationDate;

    @Column(name = "licence_issue_date", nullable = false)
    private LocalDate licenceIssueDate;

    @Column(name = "commencement_date", nullable = false)
    private LocalDate commencementDate;

    @Column(name = "registered_address", nullable = false, length = 240)
    private String registeredAddress;

    @Column(nullable = false, length = 200)
    private String website;

    @Column(name = "official_contact_name", nullable = false, length = 160)
    private String officialContactName;

    @Column(name = "official_contact_email", nullable = false, length = 180)
    private String officialContactEmail;

    @Column(name = "official_contact_phone", nullable = false, length = 40)
    private String officialContactPhone;

    @Column(name = "liaison_name", nullable = false, length = 160)
    private String liaisonName;

    @Column(name = "liaison_email", nullable = false, length = 180)
    private String liaisonEmail;

    @Column(name = "liaison_phone", nullable = false, length = 40)
    private String liaisonPhone;

    @Column(name = "supervisory_department", nullable = false, length = 160)
    private String supervisoryDepartment;

    @Column(name = "supervisory_portfolio", nullable = false, length = 160)
    private String supervisoryPortfolio;

    @Column(name = "lead_supervisor_id")
    private UUID leadSupervisorId;

    @Column(name = "lead_supervisor_name", nullable = false, length = 160)
    private String leadSupervisorName;

    @Column(name = "team_id")
    private UUID teamId;

    @Column(name = "team_name", nullable = false, length = 120)
    private String teamName;

    @Column(name = "risk_rating", nullable = false, length = 24)
    private String riskRating;

    @Column(name = "supervisory_rating", nullable = false)
    private int supervisoryRating;

    @Column(name = "portfolio_status", nullable = false, length = 32)
    private String portfolioStatus;

    @Column(nullable = false, length = 32)
    private String status;

    @Column(name = "last_examination_date")
    private LocalDate lastExaminationDate;

    @Column(name = "open_findings_count", nullable = false)
    private int openFindingsCount;

    @Column(name = "branch_count", nullable = false)
    private int branchCount;

    @Column(name = "total_assets_mm", nullable = false, precision = 18, scale = 2)
    private BigDecimal totalAssetsMM;

    @Column(name = "on_watchlist", nullable = false)
    private boolean onWatchlist;

    @Column(columnDefinition = "TEXT")
    private String notes;

    @Column(name = "logo_bg", length = 16)
    private String logoBg;

    @Column(name = "logo_fg", length = 16)
    private String logoFg;

    @Column(name = "logo_accent", length = 16)
    private String logoAccent;

    @Column(name = "logo_monogram", length = 12)
    private String logoMonogram;

    public String getCode() { return code; }
    public void setCode(String code) { this.code = code; }
    public String getLegalName() { return legalName; }
    public void setLegalName(String legalName) { this.legalName = legalName; }
    public String getTradingName() { return tradingName; }
    public void setTradingName(String tradingName) { this.tradingName = tradingName; }
    public String getRegistrationNumber() { return registrationNumber; }
    public void setRegistrationNumber(String registrationNumber) { this.registrationNumber = registrationNumber; }
    public String getLicenceNumber() { return licenceNumber; }
    public void setLicenceNumber(String licenceNumber) { this.licenceNumber = licenceNumber; }
    public String getLicenceType() { return licenceType; }
    public void setLicenceType(String licenceType) { this.licenceType = licenceType; }
    public String getLicenceStatus() { return licenceStatus; }
    public void setLicenceStatus(String licenceStatus) { this.licenceStatus = licenceStatus; }
    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }
    public String getLegalForm() { return legalForm; }
    public void setLegalForm(String legalForm) { this.legalForm = legalForm; }
    public String getOwnershipType() { return ownershipType; }
    public void setOwnershipType(String ownershipType) { this.ownershipType = ownershipType; }
    public UUID getJurisdictionId() { return jurisdictionId; }
    public void setJurisdictionId(UUID jurisdictionId) { this.jurisdictionId = jurisdictionId; }
    public String getCurrency() { return currency; }
    public void setCurrency(String currency) { this.currency = currency; }
    public String getRegion() { return region; }
    public void setRegion(String region) { this.region = region; }
    public String getCountry() { return country; }
    public void setCountry(String country) { this.country = country; }
    public LocalDate getIncorporationDate() { return incorporationDate; }
    public void setIncorporationDate(LocalDate incorporationDate) { this.incorporationDate = incorporationDate; }
    public LocalDate getLicenceIssueDate() { return licenceIssueDate; }
    public void setLicenceIssueDate(LocalDate licenceIssueDate) { this.licenceIssueDate = licenceIssueDate; }
    public LocalDate getCommencementDate() { return commencementDate; }
    public void setCommencementDate(LocalDate commencementDate) { this.commencementDate = commencementDate; }
    public String getRegisteredAddress() { return registeredAddress; }
    public void setRegisteredAddress(String registeredAddress) { this.registeredAddress = registeredAddress; }
    public String getWebsite() { return website; }
    public void setWebsite(String website) { this.website = website; }
    public String getOfficialContactName() { return officialContactName; }
    public void setOfficialContactName(String officialContactName) { this.officialContactName = officialContactName; }
    public String getOfficialContactEmail() { return officialContactEmail; }
    public void setOfficialContactEmail(String officialContactEmail) { this.officialContactEmail = officialContactEmail; }
    public String getOfficialContactPhone() { return officialContactPhone; }
    public void setOfficialContactPhone(String officialContactPhone) { this.officialContactPhone = officialContactPhone; }
    public String getLiaisonName() { return liaisonName; }
    public void setLiaisonName(String liaisonName) { this.liaisonName = liaisonName; }
    public String getLiaisonEmail() { return liaisonEmail; }
    public void setLiaisonEmail(String liaisonEmail) { this.liaisonEmail = liaisonEmail; }
    public String getLiaisonPhone() { return liaisonPhone; }
    public void setLiaisonPhone(String liaisonPhone) { this.liaisonPhone = liaisonPhone; }
    public String getSupervisoryDepartment() { return supervisoryDepartment; }
    public void setSupervisoryDepartment(String supervisoryDepartment) { this.supervisoryDepartment = supervisoryDepartment; }
    public String getSupervisoryPortfolio() { return supervisoryPortfolio; }
    public void setSupervisoryPortfolio(String supervisoryPortfolio) { this.supervisoryPortfolio = supervisoryPortfolio; }
    public UUID getLeadSupervisorId() { return leadSupervisorId; }
    public void setLeadSupervisorId(UUID leadSupervisorId) { this.leadSupervisorId = leadSupervisorId; }
    public String getLeadSupervisorName() { return leadSupervisorName; }
    public void setLeadSupervisorName(String leadSupervisorName) { this.leadSupervisorName = leadSupervisorName; }
    public UUID getTeamId() { return teamId; }
    public void setTeamId(UUID teamId) { this.teamId = teamId; }
    public String getTeamName() { return teamName; }
    public void setTeamName(String teamName) { this.teamName = teamName; }
    public String getRiskRating() { return riskRating; }
    public void setRiskRating(String riskRating) { this.riskRating = riskRating; }
    public int getSupervisoryRating() { return supervisoryRating; }
    public void setSupervisoryRating(int supervisoryRating) { this.supervisoryRating = supervisoryRating; }
    public String getPortfolioStatus() { return portfolioStatus; }
    public void setPortfolioStatus(String portfolioStatus) { this.portfolioStatus = portfolioStatus; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public LocalDate getLastExaminationDate() { return lastExaminationDate; }
    public void setLastExaminationDate(LocalDate lastExaminationDate) { this.lastExaminationDate = lastExaminationDate; }
    public int getOpenFindingsCount() { return openFindingsCount; }
    public void setOpenFindingsCount(int openFindingsCount) { this.openFindingsCount = openFindingsCount; }
    public int getBranchCount() { return branchCount; }
    public void setBranchCount(int branchCount) { this.branchCount = branchCount; }
    public BigDecimal getTotalAssetsMM() { return totalAssetsMM; }
    public void setTotalAssetsMM(BigDecimal totalAssetsMM) { this.totalAssetsMM = totalAssetsMM; }
    public boolean isOnWatchlist() { return onWatchlist; }
    public void setOnWatchlist(boolean onWatchlist) { this.onWatchlist = onWatchlist; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public String getLogoBg() { return logoBg; }
    public void setLogoBg(String logoBg) { this.logoBg = logoBg; }
    public String getLogoFg() { return logoFg; }
    public void setLogoFg(String logoFg) { this.logoFg = logoFg; }
    public String getLogoAccent() { return logoAccent; }
    public void setLogoAccent(String logoAccent) { this.logoAccent = logoAccent; }
    public String getLogoMonogram() { return logoMonogram; }
    public void setLogoMonogram(String logoMonogram) { this.logoMonogram = logoMonogram; }
}

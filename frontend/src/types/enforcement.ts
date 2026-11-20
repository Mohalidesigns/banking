/**
 * Enforcement & supervisory intervention data contracts (Spec §12, §18.4,
 * Phase 5A). Extends the Phase-2A `EnforcementCase` summary with the full
 * case lifecycle (§12.2 tabs: overview, linked findings, legal/regulatory
 * basis, proposed measure, reviews & approvals, directive, institution
 * response, corrective actions, monitoring, closure, audit history) plus
 * supervisory directives and sanctions/penalties (§12.3). The corrective
 * action plans register (§12.3) is a supervisory-side view over the EXISTING
 * remediation `CorrectiveActionDetail` data — no parallel CAP type here.
 *
 * HARD RULE (Spec §12.2): a system-generated recommendation never
 * constitutes a legally authorised enforcement decision — every measure
 * carries an explicit authorised-approval event before it can be issued,
 * and the UI must label recommendations as such. Fictional demo data only.
 */
import type { RiskRating } from '@/types/common'
import type { ClosureDecision } from '@/types/finding'
import type { EnforcementCase } from '@/types/supervision'

// ---------------------------------------------------------------------------
// Enforcement cases (Spec §12.1–§12.2)
// ---------------------------------------------------------------------------

/** Legally configured measure types (Spec §12.2 wizard step 3). */
export type EnforcementMeasureType =
  | 'Corrective Directive'
  | 'Formal Warning'
  | 'Monetary Penalty'
  | 'Licence Suspension'
  | 'Licence Revocation'
  | 'Restriction of Activities'
  | 'Management Removal'
  | 'Capital Restoration Order'

export const ENFORCEMENT_MEASURE_TYPES: EnforcementMeasureType[] = [
  'Corrective Directive',
  'Formal Warning',
  'Monetary Penalty',
  'Licence Suspension',
  'Licence Revocation',
  'Restriction of Activities',
  'Management Removal',
  'Capital Restoration Order',
]

/** Workflow stage of a case (§12.2 creation wizard steps 1–9). Distinct axis
 *  from `EnforcementCaseStatus` (the register's "current status" column). */
export type EnforcementCaseStage =
  | 'Draft'
  | 'Legal Review'
  | 'Authorised Approval'
  | 'Measure Issued'
  | 'Monitoring'
  | 'Closure Review'
  | 'Closed'

/** Legal/regulatory basis record (§12.2 "Legal/Regulatory Basis" tab). */
export interface EnforcementBasisItem {
  id: string
  /** Demo citation, e.g. "MBA/PRU/2024 §3.1". */
  citation: string
  description: string
  /** Linked §10.1 requirement record id, when the citation resolves. */
  requirementId?: string
  /** Linked obligation reference, e.g. OBL-2026-001. */
  obligationRef?: string
}

/** Proposed measure (§12.2 "Proposed Measure" tab). */
export interface ProposedMeasure {
  measureType: EnforcementMeasureType
  severity: RiskRating
  /** The drafted proposed action (wizard step 5). */
  proposedAction: string
  /** Supporting evidence references (wizard step 4), e.g. EV-2026-109. */
  evidenceRefs: string[]
  /** System-generated analysis behind the proposal, if any. Always labelled
   *  a demo recommendation — never a legally authorised decision (§12.2). */
  systemRecommendation?: string
}

export type EnforcementReviewStage = 'Legal Review' | 'Policy Review' | 'Authorised Approval'

export type EnforcementReviewDecision =
  | 'Submitted'
  | 'Cleared'
  | 'Returned'
  | 'Approved'
  | 'Rejected'

/** Reviews & approvals event (§12.2 — wizard steps 6–7). */
export interface EnforcementReviewEvent {
  id: string
  /** ISO 8601 */
  at: string
  actorName: string
  actorRoleLabel: string
  stage: EnforcementReviewStage
  decision: EnforcementReviewDecision
  comment?: string
}

/** Institution response (§12.2 "Institution Response" tab; §12.3 response
 *  and extension-request states apply here for case-linked directives). */
export interface InstitutionResponseRecord {
  id: string
  /** ISO 8601 */
  at: string
  respondedByName: string
  respondedByOrg: string
  position: 'Accepted' | 'Partially Accepted' | 'Disputed'
  responseText: string
  /** ISO 8601 — date the institution committed to respond/act by. */
  committedDate?: string
}

/** Monitoring entry (§12.2 "Monitoring" tab; §12.3 monitoring state). */
export interface EnforcementMonitoringEntry {
  id: string
  /** ISO 8601 */
  at: string
  byName: string
  note: string
  /** Optional supervisory judgement recorded with the entry. */
  assessment?: 'On Track' | 'Concerns' | 'Breach'
}

/** Audit history event (§12.2 "Audit History" tab). */
export interface EnforcementAuditEvent {
  id: string
  /** ISO 8601 */
  at: string
  actorName: string
  actorRoleLabel: string
  action: string
  detail?: string
}

/** Full enforcement case (§12.2) — extends the Phase-2A register summary. */
export interface EnforcementCaseDetail extends EnforcementCase {
  /** Register columns (§12.1): measure type, severity, response deadline. */
  measureType: EnforcementMeasureType
  severity: RiskRating
  /** ISO 8601 — institution's deadline to respond to the case/directive. */
  responseDeadline?: string
  /** ISO 8601 */
  closedDate?: string
  stage: EnforcementCaseStage
  /** Related finding references (FND-…), resolved to ids by the repository. */
  findingRefs: string[]
  /** Related finding ids (resolved). */
  findingIds: string[]
  /** Examination the case arose from, if any (e.g. EXM-2026-012). */
  examinationRef?: string
  /** Early-warning alerts feeding the case (e.g. EWA-2026-008). */
  alertRefs: string[]
  /** Directives issued under this case (DIR-…). */
  directiveRefs: string[]
  /** Sanctions/penalties imposed or proposed under this case (SAN-…). */
  sanctionRefs: string[]
  /** Corrective action plans managed under this case (CAP-…) — the SAME
   *  remediation-module records; never a parallel dataset. */
  capRefs: string[]
  basis: EnforcementBasisItem[]
  proposedMeasure: ProposedMeasure
  reviews: EnforcementReviewEvent[]
  responses: InstitutionResponseRecord[]
  monitoring: EnforcementMonitoringEntry[]
  auditTrail: EnforcementAuditEvent[]
  closure?: ClosureDecision
}

/** Input for opening a case (§12.2 wizard; demo one-shot form). */
export interface OpenEnforcementCaseInput {
  institutionId: string
  title: string
  measureType: EnforcementMeasureType
  severity: RiskRating
  findingRefs: string[]
  basis: Array<{ citation: string; description: string }>
  proposedAction: string
  evidenceRefs: string[]
  /** ISO 8601 */
  responseDeadline?: string
  summary: string
}

// ---------------------------------------------------------------------------
// Supervisory directives (Spec §12.3)
// ---------------------------------------------------------------------------

export type DirectiveType =
  | 'Corrective'
  | 'Liquidity Buffer'
  | 'Capital Restoration'
  | 'Information Request'
  | 'Restriction'

/** §12.3 states: approval, issue, response, extension request, monitoring,
 *  closure. */
export type DirectiveStatus =
  | 'Draft'
  | 'Under Approval'
  | 'Issued'
  | 'Acknowledged'
  | 'Complied'
  | 'Escalated'
  | 'Closed'

export interface DirectiveExtensionRequest {
  id: string
  /** ISO 8601 */
  requestedAt: string
  requestedByName: string
  /** ISO 8601 */
  newDeadline: string
  reason: string
  status: 'Pending' | 'Approved' | 'Rejected'
  decidedByName?: string
  /** ISO 8601 */
  decidedAt?: string
  decisionNote?: string
}

export interface SupervisoryDirective {
  id: string
  /** e.g. DIR-2026-002, DIR-2026-004 */
  reference: string
  institutionId: string
  title: string
  type: DirectiveType
  status: DirectiveStatus
  /** Enforcement case the directive was issued under (ENF-…), if any. */
  caseRef?: string
  /** Findings the directive addresses (FND-…). */
  findingRefs: string[]
  /** Corrective actions mandated/tracked by the directive (CAP-…). */
  capRefs: string[]
  /** Demo regulatory citations, e.g. "MBA/AML/2023 §6.3". */
  citations: string[]
  issuerName: string
  /** ISO 8601 */
  issuedDate?: string
  /** ISO 8601 — compliance/response deadline (§12.3 escalation tracker). */
  responseDeadline?: string
  directiveText: string
  /** Required actions with deadlines (§12.3 deadline tracker). */
  requiredActions: Array<{
    id: string
    label: string
    /** ISO 8601 */
    deadline: string
    done: boolean
  }>
  responses: InstitutionResponseRecord[]
  extensions: DirectiveExtensionRequest[]
  monitoring: EnforcementMonitoringEntry[]
  auditTrail: EnforcementAuditEvent[]
  closure?: ClosureDecision
}

export interface IssueDirectiveInput {
  institutionId: string
  title: string
  type: DirectiveType
  caseRef?: string
  findingRefs: string[]
  capRefs: string[]
  citations: string[]
  /** ISO 8601 */
  responseDeadline: string
  directiveText: string
  requiredActions: Array<{ label: string; deadline: string }>
}

// ---------------------------------------------------------------------------
// Sanctions & penalties (Spec §12.3)
// ---------------------------------------------------------------------------

export type SanctionType =
  | 'Monetary Penalty'
  | 'Licence Suspension'
  | 'Licence Revocation'
  | 'Restriction of Activities'
  | 'Management Disqualification'
  | 'Public Reprimand'

export type SanctionStatus =
  | 'Proposed'
  | 'Under Legal Review'
  | 'Approved'
  | 'Imposed'
  | 'Under Appeal'
  | 'Settled'
  | 'Lifted'
  | 'Closed'

export interface SanctionPenalty {
  id: string
  /** e.g. SAN-2026-001 */
  reference: string
  institutionId: string
  /** Enforcement case the sanction arises from (ENF-…). */
  caseRef?: string
  type: SanctionType
  status: SanctionStatus
  severity: RiskRating
  /** Decimal string in demo currency (₦ millions label on the page);
   *  undefined for non-monetary sanctions. */
  amountMM?: string
  /** ISO 8601 */
  proposedDate: string
  /** ISO 8601 — date imposed, once approved and issued. */
  imposedDate?: string
  /** ISO 8601 — review/appeal deadline where applicable (§12.3 tracker). */
  deadline?: string
  /** Authorised decision-maker (never a system recommendation — §12.2). */
  decidedByName?: string
  officerName: string
  summary: string
  /** Legal basis citations, e.g. "MBA/PRU/2024 §9.1". */
  citations: string[]
  reviews: EnforcementReviewEvent[]
  auditTrail: EnforcementAuditEvent[]
  closure?: ClosureDecision
}

export interface ProposeSanctionInput {
  institutionId: string
  caseRef?: string
  type: SanctionType
  severity: RiskRating
  amountMM?: string
  citations: string[]
  summary: string
  /** ISO 8601 */
  deadline?: string
}

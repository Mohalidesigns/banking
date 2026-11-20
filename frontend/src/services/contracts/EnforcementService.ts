import type { ActorContext } from '@/types/common'
import type {
  EnforcementCaseDetail,
  EnforcementMonitoringEntry,
  EnforcementReviewDecision,
  EnforcementReviewStage,
  InstitutionResponseRecord,
  IssueDirectiveInput,
  OpenEnforcementCaseInput,
  ProposeSanctionInput,
  SanctionPenalty,
  SupervisoryDirective,
} from '@/types/enforcement'

/**
 * Enforcement & supervisory intervention contract (Spec §12, §18.3,
 * Phase 5A). Cases (§12.1–§12.2), directives and sanctions/penalties
 * (§12.3). The §12.3 corrective-action-plans register is a supervisory-side
 * view over the EXISTING `RemediationService` data — it is deliberately NOT
 * duplicated here.
 *
 * HARD RULES (Spec §12.2, §19):
 * - A system recommendation never constitutes a legally authorised
 *   enforcement decision — measure issuance requires an explicit
 *   `Authorised Approval` review event from a role holding
 *   `approve-enforcement`.
 * - Institution roles may only respond and request extensions
 *   (`respond-enforcement`); they can never issue, impose or close.
 */

export interface EnforcementCaseQuery {
  institutionId?: string
  status?: string
  stage?: string
  measureType?: string
  severity?: string
  officerName?: string
  /** ISO date range on openedDate. */
  openedFrom?: string
  openedTo?: string
  search?: string
}

export interface DirectiveQuery {
  institutionId?: string
  status?: string
  type?: string
  caseRef?: string
  search?: string
}

export interface SanctionQuery {
  institutionId?: string
  status?: string
  type?: string
  caseRef?: string
  search?: string
}

export type ResponseInput = Omit<InstitutionResponseRecord, 'id' | 'at'>

export interface EnforcementService {
  // -- Cases (Spec §12.1–§12.2) ---------------------------------------------
  listCases(query?: EnforcementCaseQuery): Promise<EnforcementCaseDetail[]>
  /** Accepts a UUID id or an ENF-… reference. */
  getCase(idOrRef: string): Promise<EnforcementCaseDetail | undefined>
  openCase(input: OpenEnforcementCaseInput, actor: ActorContext): Promise<EnforcementCaseDetail>
  reviewCase(
    idOrRef: string,
    stage: EnforcementReviewStage,
    decision: EnforcementReviewDecision,
    comment: string | undefined,
    actor: ActorContext,
  ): Promise<EnforcementCaseDetail | undefined>
  addCaseResponse(idOrRef: string, input: ResponseInput, actor: ActorContext): Promise<EnforcementCaseDetail | undefined>
  addCaseMonitoring(
    idOrRef: string,
    note: string,
    assessment: EnforcementMonitoringEntry['assessment'],
    actor: ActorContext,
  ): Promise<EnforcementCaseDetail | undefined>
  /** Move the case into the closure-review stage (§12.2 Closure tab). */
  requestCaseClosure(idOrRef: string, actor: ActorContext): Promise<EnforcementCaseDetail | undefined>
  /** Closure review decision — regulator roles with `approve-enforcement` only. */
  closeCase(idOrRef: string, closed: boolean, rationale: string, actor: ActorContext): Promise<EnforcementCaseDetail | undefined>

  // -- Directives (Spec §12.3) ------------------------------------------------
  listDirectives(query?: DirectiveQuery): Promise<SupervisoryDirective[]>
  getDirective(idOrRef: string): Promise<SupervisoryDirective | undefined>
  /** Issue a demo directive; when linked to a case the case must already hold
   *  an authorised approval (stage `Measure Issued`). */
  issueDirective(input: IssueDirectiveInput, actor: ActorContext): Promise<SupervisoryDirective>
  respondDirective(idOrRef: string, input: ResponseInput, actor: ActorContext): Promise<SupervisoryDirective | undefined>
  requestDirectiveExtension(idOrRef: string, input: { newDeadline: string; reason: string }, actor: ActorContext): Promise<SupervisoryDirective | undefined>
  decideDirectiveExtension(idOrRef: string, requestId: string, approve: boolean, note: string | undefined, actor: ActorContext): Promise<SupervisoryDirective | undefined>
  toggleDirectiveAction(idOrRef: string, actionId: string, actor: ActorContext): Promise<SupervisoryDirective | undefined>
  monitorDirective(idOrRef: string, note: string, assessment: EnforcementMonitoringEntry['assessment'], actor: ActorContext): Promise<SupervisoryDirective | undefined>
  /** Closure-validation decision — regulator roles with `approve-enforcement`. */
  closeDirective(idOrRef: string, closed: boolean, rationale: string, actor: ActorContext): Promise<SupervisoryDirective | undefined>

  // -- Sanctions & penalties (Spec §12.3) --------------------------------------
  listSanctions(query?: SanctionQuery): Promise<SanctionPenalty[]>
  getSanction(idOrRef: string): Promise<SanctionPenalty | undefined>
  proposeSanction(input: ProposeSanctionInput, actor: ActorContext): Promise<SanctionPenalty>
  reviewSanction(idOrRef: string, decision: EnforcementReviewDecision, comment: string | undefined, actor: ActorContext): Promise<SanctionPenalty | undefined>
  /** Impose an approved sanction — `approve-enforcement` only. */
  imposeSanction(idOrRef: string, actor: ActorContext): Promise<SanctionPenalty | undefined>
  recordSanctionAppeal(idOrRef: string, note: string, actor: ActorContext): Promise<SanctionPenalty | undefined>
  liftSanction(idOrRef: string, rationale: string, actor: ActorContext): Promise<SanctionPenalty | undefined>
}

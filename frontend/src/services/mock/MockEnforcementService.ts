import { USE_LIVE_API } from '@/services/api/apiClient'
import { createApiEnforcementService } from '@/services/api/ApiEnforcementService'
import { enforcementRepository } from '@/mocks/repositories/enforcementRepository'
import { notificationRepository } from '@/mocks/repositories/notificationRepository'
import type { ActorContext } from '@/types/common'
import type {
  EnforcementCaseDetail,
  EnforcementMonitoringEntry,
  EnforcementReviewDecision,
  EnforcementReviewStage,
  IssueDirectiveInput,
  OpenEnforcementCaseInput,
  ProposeSanctionInput,
  SanctionPenalty,
  SupervisoryDirective,
} from '@/types/enforcement'
import type {
  DirectiveQuery,
  EnforcementCaseQuery,
  EnforcementService,
  ResponseInput,
  SanctionQuery,
} from '@/services/contracts/EnforcementService'
import { assertCan, assertRegulator } from '@/services/mock/gating'
import { latency } from '@/services/mock/latency'

/**
 * Mock enforcement workflow service (Spec §12, §19, Phase 5A). Role gating:
 * - `manage-enforcement` — open cases, record monitoring, draft directives
 *   and sanction proposals (legal/enforcement officer and approval tier).
 * - `review-enforcement` — legal/policy review clearance.
 * - `approve-enforcement` — the AUTHORISED tier: approve measures, issue
 *   directives, decide extensions, impose sanctions and take closure-review
 *   decisions (assistant director and above; never institution roles).
 * - `respond-enforcement` — institution responses, extension requests and
 *   appeals.
 * HARD RULE (Spec §12.2): issuing a measure requires an authorised-approval
 * review event on the case — a system recommendation never suffices, and the
 * service refuses to issue a directive on a case that lacks it.
 */
export class MockEnforcementService implements EnforcementService {
  // -- Cases ------------------------------------------------------------------

  async listCases(query: EnforcementCaseQuery = {}): Promise<EnforcementCaseDetail[]> {
    await latency()
    const search = query.search?.trim().toLowerCase()
    return enforcementRepository
      .listCases()
      .filter((c) => !query.institutionId || c.institutionId === query.institutionId)
      .filter((c) => !query.status || c.status === query.status)
      .filter((c) => !query.stage || c.stage === query.stage)
      .filter((c) => !query.measureType || c.measureType === query.measureType)
      .filter((c) => !query.severity || c.severity === query.severity)
      .filter((c) => !query.officerName || c.officerName === query.officerName)
      .filter((c) => !query.openedFrom || c.openedDate >= query.openedFrom)
      .filter((c) => !query.openedTo || c.openedDate <= query.openedTo)
      .filter((c) => !search || `${c.reference} ${c.title} ${c.officerName} ${c.summary}`.toLowerCase().includes(search))
      .sort((a, b) => b.openedDate.localeCompare(a.openedDate))
  }

  async getCase(idOrRef: string): Promise<EnforcementCaseDetail | undefined> {
    await latency()
    return enforcementRepository.getCase(idOrRef)
  }

  async openCase(input: OpenEnforcementCaseInput, actor: ActorContext): Promise<EnforcementCaseDetail> {
    assertRegulator(actor, 'manage-enforcement')
    await latency()
    const created = enforcementRepository.openCase(input, actor)
    notificationRepository.push({
      category: 'review-required',
      severity: 'warning',
      title: `Enforcement case ${created.reference} opened`,
      body: `${created.title} — routed for legal/policy review (demo notification; nothing real is enforced).`,
      link: `/app/enforcement/${created.id}`,
    })
    return created
  }

  async reviewCase(
    idOrRef: string,
    stage: EnforcementReviewStage,
    decision: EnforcementReviewDecision,
    comment: string | undefined,
    actor: ActorContext,
  ): Promise<EnforcementCaseDetail | undefined> {
    // Authorised approval (and rejection) is the approve-enforcement tier;
    // legal/policy clearance and submissions are the review tier.
    if (stage === 'Authorised Approval' && (decision === 'Approved' || decision === 'Rejected')) {
      assertRegulator(actor, 'approve-enforcement')
    } else {
      assertRegulator(actor, 'review-enforcement')
    }
    await latency()
    const updated = enforcementRepository.reviewCase(idOrRef, stage, decision, comment, actor)
    if (updated) {
      notificationRepository.push({
        category: decision === 'Approved' ? 'approval-required' : 'review-required',
        severity: decision === 'Rejected' || decision === 'Returned' ? 'warning' : 'info',
        title: `${updated.reference}: ${stage} — ${decision}`,
        body: `${comment ?? 'No comment'} (demo notification).`,
        link: `/app/enforcement/${updated.id}`,
      })
    }
    return updated
  }

  async addCaseResponse(idOrRef: string, input: ResponseInput, actor: ActorContext): Promise<EnforcementCaseDetail | undefined> {
    assertCan(actor, 'respond-enforcement')
    await latency()
    return enforcementRepository.addCaseResponse(idOrRef, { ...input, respondedByName: input.respondedByName || actor.actorName }, actor)
  }

  async addCaseMonitoring(
    idOrRef: string,
    note: string,
    assessment: EnforcementMonitoringEntry['assessment'],
    actor: ActorContext,
  ): Promise<EnforcementCaseDetail | undefined> {
    assertRegulator(actor, 'manage-enforcement')
    await latency()
    return enforcementRepository.addCaseMonitoring(idOrRef, note, assessment, actor)
  }

  async requestCaseClosure(idOrRef: string, actor: ActorContext): Promise<EnforcementCaseDetail | undefined> {
    assertRegulator(actor, 'manage-enforcement')
    await latency()
    const updated = enforcementRepository.requestCaseClosure(idOrRef, actor)
    if (updated) {
      notificationRepository.push({
        category: 'approval-required',
        severity: 'info',
        title: `${updated.reference} moved to closure review`,
        body: 'Closure review requested — an authorised approver must decide (demo notification).',
        link: `/app/enforcement/${updated.id}`,
      })
    }
    return updated
  }

  async closeCase(idOrRef: string, closed: boolean, rationale: string, actor: ActorContext): Promise<EnforcementCaseDetail | undefined> {
    // HARD RULE — closure review is an authorised decision; institution roles
    // can never close an enforcement case.
    assertRegulator(actor, 'approve-enforcement')
    await latency()
    const updated = enforcementRepository.closeCase(idOrRef, closed, rationale, actor)
    if (updated) {
      notificationRepository.push({
        category: 'task-assigned',
        severity: closed ? 'info' : 'warning',
        title: `${updated.reference} closure ${closed ? 'approved' : 'rejected'}`,
        body: `${rationale} — decided by ${actor.actorName} (demo notification).`,
        link: `/app/enforcement/${updated.id}`,
      })
    }
    return updated
  }

  // -- Directives ---------------------------------------------------------------

  async listDirectives(query: DirectiveQuery = {}): Promise<SupervisoryDirective[]> {
    await latency()
    const search = query.search?.trim().toLowerCase()
    return enforcementRepository
      .listDirectives()
      .filter((d) => !query.institutionId || d.institutionId === query.institutionId)
      .filter((d) => !query.status || d.status === query.status)
      .filter((d) => !query.type || d.type === query.type)
      .filter((d) => !query.caseRef || d.caseRef === query.caseRef)
      .filter((d) => !search || `${d.reference} ${d.title} ${d.issuerName}`.toLowerCase().includes(search))
      .sort((a, b) => (b.issuedDate ?? '').localeCompare(a.issuedDate ?? ''))
  }

  async getDirective(idOrRef: string): Promise<SupervisoryDirective | undefined> {
    await latency()
    return enforcementRepository.getDirective(idOrRef)
  }

  async issueDirective(input: IssueDirectiveInput, actor: ActorContext): Promise<SupervisoryDirective> {
    assertRegulator(actor, 'manage-enforcement')
    // HARD RULE (Spec §12.2): a directive under a case may only be issued
    // after the authorised approval recorded on that case.
    if (input.caseRef) {
      const c = enforcementRepository.getCase(input.caseRef)
      if (!c) throw new Error(`Demo case ${input.caseRef} not found`)
      if (c.stage !== 'Measure Issued' && c.stage !== 'Monitoring' && c.stage !== 'Closure Review') {
        throw new Error('A directive can only be issued after authorised approval has been recorded on the case (demo rule — a proposal is never an authorised decision).')
      }
    }
    await latency()
    const issued = enforcementRepository.issueDirective(input, actor)
    notificationRepository.push({
      category: 'task-assigned',
      severity: 'warning',
      title: `Directive ${issued.reference} issued (demo)`,
      body: `${issued.title} — response due ${issued.responseDeadline}. Issued in the prototype session; nothing real is sent.`,
      link: `/app/directives?reference=${encodeURIComponent(issued.reference)}`,
    })
    return issued
  }

  async respondDirective(idOrRef: string, input: ResponseInput, actor: ActorContext): Promise<SupervisoryDirective | undefined> {
    assertCan(actor, 'respond-enforcement')
    await latency()
    const updated = enforcementRepository.respondDirective(idOrRef, { ...input, respondedByName: input.respondedByName || actor.actorName }, actor)
    if (updated) {
      notificationRepository.push({
        category: 'task-assigned',
        severity: 'info',
        title: `Response recorded on ${updated.reference}`,
        body: `Position: ${input.position} (demo notification).`,
        link: `/app/directives?reference=${encodeURIComponent(updated.reference)}`,
      })
    }
    return updated
  }

  async requestDirectiveExtension(idOrRef: string, input: { newDeadline: string; reason: string }, actor: ActorContext): Promise<SupervisoryDirective | undefined> {
    assertCan(actor, 'respond-enforcement')
    await latency()
    return enforcementRepository.requestDirectiveExtension(idOrRef, input, actor)
  }

  async decideDirectiveExtension(idOrRef: string, requestId: string, approve: boolean, note: string | undefined, actor: ActorContext): Promise<SupervisoryDirective | undefined> {
    assertRegulator(actor, 'approve-enforcement')
    await latency()
    return enforcementRepository.decideDirectiveExtension(idOrRef, requestId, approve, note, actor)
  }

  async toggleDirectiveAction(idOrRef: string, actionId: string, actor: ActorContext): Promise<SupervisoryDirective | undefined> {
    assertRegulator(actor, 'manage-enforcement')
    await latency()
    return enforcementRepository.toggleDirectiveAction(idOrRef, actionId, actor)
  }

  async monitorDirective(idOrRef: string, note: string, assessment: EnforcementMonitoringEntry['assessment'], actor: ActorContext): Promise<SupervisoryDirective | undefined> {
    assertRegulator(actor, 'manage-enforcement')
    await latency()
    return enforcementRepository.monitorDirective(idOrRef, note, assessment, actor)
  }

  async closeDirective(idOrRef: string, closed: boolean, rationale: string, actor: ActorContext): Promise<SupervisoryDirective | undefined> {
    assertRegulator(actor, 'approve-enforcement')
    await latency()
    const updated = enforcementRepository.closeDirective(idOrRef, closed, rationale, actor)
    if (updated) {
      notificationRepository.push({
        category: 'task-assigned',
        severity: closed ? 'info' : 'warning',
        title: `${updated.reference} closure ${closed ? 'validated' : 'rejected'}`,
        body: `${rationale} (demo notification).`,
        link: `/app/directives?reference=${encodeURIComponent(updated.reference)}`,
      })
    }
    return updated
  }

  // -- Sanctions & penalties -------------------------------------------------------

  async listSanctions(query: SanctionQuery = {}): Promise<SanctionPenalty[]> {
    await latency()
    const search = query.search?.trim().toLowerCase()
    return enforcementRepository
      .listSanctions()
      .filter((s) => !query.institutionId || s.institutionId === query.institutionId)
      .filter((s) => !query.status || s.status === query.status)
      .filter((s) => !query.type || s.type === query.type)
      .filter((s) => !query.caseRef || s.caseRef === query.caseRef)
      .filter((s) => !search || `${s.reference} ${s.type} ${s.summary} ${s.officerName}`.toLowerCase().includes(search))
      .sort((a, b) => b.proposedDate.localeCompare(a.proposedDate))
  }

  async getSanction(idOrRef: string): Promise<SanctionPenalty | undefined> {
    await latency()
    return enforcementRepository.getSanction(idOrRef)
  }

  async proposeSanction(input: ProposeSanctionInput, actor: ActorContext): Promise<SanctionPenalty> {
    assertRegulator(actor, 'manage-enforcement')
    await latency()
    const created = enforcementRepository.proposeSanction(input, actor)
    notificationRepository.push({
      category: 'review-required',
      severity: 'warning',
      title: `Sanction ${created.reference} proposed (demo)`,
      body: `${created.type} — awaiting legal review and authorised approval; a proposal is never an authorised decision.`,
      link: `/app/sanctions?reference=${encodeURIComponent(created.reference)}`,
    })
    return created
  }

  async reviewSanction(idOrRef: string, decision: EnforcementReviewDecision, comment: string | undefined, actor: ActorContext): Promise<SanctionPenalty | undefined> {
    if (decision === 'Approved' || decision === 'Rejected') {
      assertRegulator(actor, 'approve-enforcement')
    } else {
      assertRegulator(actor, 'review-enforcement')
    }
    await latency()
    return enforcementRepository.reviewSanction(idOrRef, decision, comment, actor)
  }

  async imposeSanction(idOrRef: string, actor: ActorContext): Promise<SanctionPenalty | undefined> {
    // HARD RULE — only the authorised tier imposes sanctions.
    assertRegulator(actor, 'approve-enforcement')
    await latency()
    const imposed = enforcementRepository.imposeSanction(idOrRef, actor)
    if (!imposed) {
      throw new Error('Only an approved sanction can be imposed (demo rule — record the authorised approval first).')
    }
    notificationRepository.push({
      category: 'task-assigned',
      severity: 'critical',
      title: `Sanction ${imposed.reference} imposed (demo)`,
      body: `${imposed.type} — imposed in the prototype session; nothing real is enforced.`,
      link: `/app/sanctions?reference=${encodeURIComponent(imposed.reference)}`,
    })
    return imposed
  }

  async recordSanctionAppeal(idOrRef: string, note: string, actor: ActorContext): Promise<SanctionPenalty | undefined> {
    assertCan(actor, 'respond-enforcement')
    await latency()
    return enforcementRepository.recordSanctionAppeal(idOrRef, note, actor)
  }

  async liftSanction(idOrRef: string, rationale: string, actor: ActorContext): Promise<SanctionPenalty | undefined> {
    assertRegulator(actor, 'approve-enforcement')
    await latency()
    return enforcementRepository.liftSanction(idOrRef, rationale, actor)
  }
}

export const enforcementService: EnforcementService = USE_LIVE_API
  ? createApiEnforcementService(new MockEnforcementService())
  : new MockEnforcementService()

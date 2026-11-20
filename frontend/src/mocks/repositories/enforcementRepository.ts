/**
 * Mock enforcement repository (Spec §12, §17.4, Phase 5A). Owns the mutable
 * enforcement-case lifecycle (draft → legal review → authorised approval →
 * measure issued → monitoring → closure review), the directive register
 * (issue, acknowledge, extension requests, monitoring, closure) and the
 * sanction/penalty register (propose → legal review → approve → impose →
 * appeal/lift). The §12.3 CAP register is served by the EXISTING
 * `remediationRepository` — this repository only links CAP references.
 * Role gating lives in the service layer (Spec §19); nothing here enforces
 * permissions. New cases are also appended to the shared `ENFORCEMENT_CASES`
 * fixture array so Phase-2A consumers (dashboard counts, global search seeds)
 * stay coherent within the prototype session. Demo data only.
 */
import {
  DIRECTIVES,
  SANCTIONS,
  buildEnforcementDetail,
} from '@/mocks/fixtures/enforcement.fixture'
import { ENFORCEMENT_CASES } from '@/mocks/fixtures/supervision.fixture'
import { REQUIREMENT_ID_BY_CITATION } from '@/mocks/fixtures/storyRefs'
import { DEMO_ROLE_LABELS } from '@/types/auth'
import type { ActorContext } from '@/types/common'
import type { EnforcementCase } from '@/types/supervision'
import type {
  EnforcementAuditEvent,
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

// ---------------------------------------------------------------------------
// Mutable record stores
// ---------------------------------------------------------------------------

const nowIso = (): string => new Date().toISOString()

const eventId = (prefix: string): string =>
  `${prefix}-${Date.now().toString(16)}-${Math.floor(Math.random() * 1e6).toString(16)}`

const roleLabel = (actor: ActorContext): string => DEMO_ROLE_LABELS[actor.actorRole]

const audit = (actor: ActorContext, action: string, detail?: string): EnforcementAuditEvent => ({
  id: eventId('enf-aud'),
  at: nowIso(),
  actorName: actor.actorName,
  actorRoleLabel: roleLabel(actor),
  action,
  detail,
})

const cloneCase = (c: EnforcementCaseDetail): EnforcementCaseDetail => ({
  ...c,
  findingRefs: [...c.findingRefs],
  findingIds: [...c.findingIds],
  alertRefs: [...c.alertRefs],
  directiveRefs: [...c.directiveRefs],
  sanctionRefs: [...c.sanctionRefs],
  capRefs: [...c.capRefs],
  basis: c.basis.map((b) => ({ ...b })),
  proposedMeasure: { ...c.proposedMeasure, evidenceRefs: [...c.proposedMeasure.evidenceRefs] },
  reviews: c.reviews.map((r) => ({ ...r })),
  responses: c.responses.map((r) => ({ ...r })),
  monitoring: c.monitoring.map((m) => ({ ...m })),
  auditTrail: c.auditTrail.map((a) => ({ ...a })),
  closure: c.closure ? { ...c.closure } : undefined,
})

const cloneDirective = (d: SupervisoryDirective): SupervisoryDirective => ({
  ...d,
  findingRefs: [...d.findingRefs],
  capRefs: [...d.capRefs],
  citations: [...d.citations],
  requiredActions: d.requiredActions.map((a) => ({ ...a })),
  responses: d.responses.map((r) => ({ ...r })),
  extensions: d.extensions.map((x) => ({ ...x })),
  monitoring: d.monitoring.map((m) => ({ ...m })),
  auditTrail: d.auditTrail.map((a) => ({ ...a })),
  closure: d.closure ? { ...d.closure } : undefined,
})

const cloneSanction = (s: SanctionPenalty): SanctionPenalty => ({
  ...s,
  citations: [...s.citations],
  reviews: s.reviews.map((r) => ({ ...r })),
  auditTrail: s.auditTrail.map((a) => ({ ...a })),
  closure: s.closure ? { ...s.closure } : undefined,
})

const buildCase = (index: number, base: EnforcementCase): EnforcementCaseDetail => {
  const detail = buildEnforcementDetail(index, base)
  // Resolve §10.1 requirement ids for basis citations, where they exist.
  detail.basis = detail.basis.map((b) => ({
    ...b,
    requirementId: b.requirementId ?? REQUIREMENT_ID_BY_CITATION[b.citation],
  }))
  return detail
}

const caseRecords: EnforcementCaseDetail[] = ENFORCEMENT_CASES.map((c, i) => buildCase(i, c))
const directiveRecords: SupervisoryDirective[] = DIRECTIVES.map(cloneDirective)
const sanctionRecords: SanctionPenalty[] = SANCTIONS.map(cloneSanction)

/** Fixture seed length — runtime-created cases are truncated on reset. */
const SEED_CASE_COUNT = ENFORCEMENT_CASES.length

// ---------------------------------------------------------------------------
// Lookups (accept reference-or-id — 4B lesson)
// ---------------------------------------------------------------------------

const caseByIdOrRef = (idOrRef: string): EnforcementCaseDetail | undefined =>
  caseRecords.find((c) => c.id === idOrRef || c.reference === idOrRef)

const directiveByIdOrRef = (idOrRef: string): SupervisoryDirective | undefined =>
  directiveRecords.find((d) => d.id === idOrRef || d.reference === idOrRef)

const sanctionByIdOrRef = (idOrRef: string): SanctionPenalty | undefined =>
  sanctionRecords.find((s) => s.id === idOrRef || s.reference === idOrRef)

/** Next sequential reference for a prefix, e.g. ENF-2026-003. */
const nextRef = (prefix: string, existing: string[]): string => {
  const year = new Date().getFullYear()
  const head = `${prefix}-${year}-`
  const max = existing
    .filter((r) => r.startsWith(head))
    .reduce((m, r) => Math.max(m, Number(r.slice(head.length)) || 0), 0)
  return `${head}${String(max + 1).padStart(3, '0')}`
}

// ---------------------------------------------------------------------------
// Repository
// ---------------------------------------------------------------------------

export const enforcementRepository = {
  // -- Cases (Spec §12.1–§12.2) --------------------------------------------

  listCases(): EnforcementCaseDetail[] {
    return caseRecords.map(cloneCase)
  },

  getCase(idOrRef: string): EnforcementCaseDetail | undefined {
    const c = caseByIdOrRef(idOrRef)
    return c ? cloneCase(c) : undefined
  },

  openCase(input: OpenEnforcementCaseInput, actor: ActorContext): EnforcementCaseDetail {
    const reference = nextRef('ENF', caseRecords.map((c) => c.reference))
    const openedDate = nowIso().slice(0, 10)
    const base: EnforcementCase = {
      id: eventId('enf'),
      reference,
      institutionId: input.institutionId,
      title: input.title,
      status: 'Open',
      openedDate,
      officerName: actor.actorName,
      summary: `${input.summary} (demo case created in the prototype session)`,
    }
    const detail: EnforcementCaseDetail = {
      ...base,
      measureType: input.measureType,
      severity: input.severity,
      stage: 'Legal Review',
      responseDeadline: input.responseDeadline,
      findingRefs: [...input.findingRefs],
      findingIds: [],
      alertRefs: [],
      directiveRefs: [],
      sanctionRefs: [],
      capRefs: [],
      basis: input.basis.map((b) => ({
        ...b,
        id: eventId('enf-basis'),
        requirementId: REQUIREMENT_ID_BY_CITATION[b.citation],
      })),
      proposedMeasure: {
        measureType: input.measureType,
        severity: input.severity,
        proposedAction: input.proposedAction,
        evidenceRefs: [...input.evidenceRefs],
      },
      reviews: [
        {
          id: eventId('enf-rev'),
          at: nowIso(),
          actorName: actor.actorName,
          actorRoleLabel: roleLabel(actor),
          stage: 'Legal Review',
          decision: 'Submitted',
          comment: 'Case submitted for legal/policy review (demo workflow step 6).',
        },
      ],
      responses: [],
      monitoring: [],
      auditTrail: [audit(actor, 'Case opened', `Created via the demo case wizard; measure type ${input.measureType} (demo).`)],
      closure: undefined,
    }
    caseRecords.push(detail)
    // Keep the shared Phase-2A fixture array coherent for dashboard counts.
    ENFORCEMENT_CASES.push({ ...base })
    return cloneCase(detail)
  },

  reviewCase(
    idOrRef: string,
    stage: EnforcementReviewStage,
    decision: EnforcementReviewDecision,
    comment: string | undefined,
    actor: ActorContext,
  ): EnforcementCaseDetail | undefined {
    const c = caseByIdOrRef(idOrRef)
    if (!c || c.closure) return undefined
    c.reviews.push({
      id: eventId('enf-rev'),
      at: nowIso(),
      actorName: actor.actorName,
      actorRoleLabel: roleLabel(actor),
      stage,
      decision,
      comment,
    })
    if (stage === 'Legal Review' && (decision === 'Cleared' || decision === 'Approved')) {
      c.stage = 'Authorised Approval'
    } else if (stage === 'Policy Review' && decision === 'Returned') {
      c.stage = 'Legal Review'
    } else if (stage === 'Authorised Approval' && decision === 'Approved') {
      c.stage = 'Measure Issued'
    } else if (stage === 'Authorised Approval' && decision === 'Rejected') {
      c.stage = 'Legal Review'
    }
    c.auditTrail.push(audit(actor, `Review recorded (${stage}: ${decision})`, comment))
    return cloneCase(c)
  },

  addCaseResponse(
    idOrRef: string,
    input: { respondedByName: string; respondedByOrg: string; position: InstitutionResponseRecord['position']; responseText: string; committedDate?: string },
    actor: ActorContext,
  ): EnforcementCaseDetail | undefined {
    const c = caseByIdOrRef(idOrRef)
    if (!c || c.closure) return undefined
    c.responses.push({ id: eventId('enf-resp'), at: nowIso(), ...input })
    c.auditTrail.push(audit(actor, 'Institution response recorded', `Position: ${input.position} (demo).`))
    return cloneCase(c)
  },

  addCaseMonitoring(
    idOrRef: string,
    note: string,
    assessment: EnforcementMonitoringEntry['assessment'],
    actor: ActorContext,
  ): EnforcementCaseDetail | undefined {
    const c = caseByIdOrRef(idOrRef)
    if (!c || c.closure) return undefined
    c.monitoring.push({ id: eventId('enf-mon'), at: nowIso(), byName: actor.actorName, note, assessment })
    c.auditTrail.push(audit(actor, 'Monitoring entry added', assessment ? `Assessment: ${assessment} (demo).` : undefined))
    return cloneCase(c)
  },

  /** Closure review decision (Spec §12.2 "Closure" tab; §21 acceptance). */
  closeCase(idOrRef: string, closed: boolean, rationale: string, actor: ActorContext): EnforcementCaseDetail | undefined {
    const c = caseByIdOrRef(idOrRef)
    if (!c) return undefined
    c.closure = {
      at: nowIso(),
      decidedByName: actor.actorName,
      decidedByRoleLabel: roleLabel(actor),
      decision: closed ? 'Closed' : 'Closure Rejected',
      rationale,
    }
    if (closed) {
      c.status = 'Closed'
      c.stage = 'Closed'
      c.closedDate = nowIso().slice(0, 10)
    } else {
      c.stage = 'Monitoring'
    }
    c.auditTrail.push(audit(actor, closed ? 'Case closed' : 'Closure rejected', rationale))
    return cloneCase(c)
  },

  /** Move an approved/issued case into the closure-review stage. */
  requestCaseClosure(idOrRef: string, actor: ActorContext): EnforcementCaseDetail | undefined {
    const c = caseByIdOrRef(idOrRef)
    if (!c || c.closure) return undefined
    c.stage = 'Closure Review'
    c.auditTrail.push(audit(actor, 'Closure review requested', 'Case moved to the closure review queue (demo).'))
    return cloneCase(c)
  },

  // -- Directives (Spec §12.3) ----------------------------------------------

  listDirectives(): SupervisoryDirective[] {
    return directiveRecords.map(cloneDirective)
  },

  getDirective(idOrRef: string): SupervisoryDirective | undefined {
    const d = directiveByIdOrRef(idOrRef)
    return d ? cloneDirective(d) : undefined
  },

  issueDirective(input: IssueDirectiveInput, actor: ActorContext): SupervisoryDirective {
    const reference = nextRef('DIR', directiveRecords.map((d) => d.reference))
    const directive: SupervisoryDirective = {
      id: eventId('dir'),
      reference,
      institutionId: input.institutionId,
      title: input.title,
      type: input.type,
      status: 'Issued',
      caseRef: input.caseRef,
      findingRefs: [...input.findingRefs],
      capRefs: [...input.capRefs],
      citations: [...input.citations],
      issuerName: actor.actorName,
      issuedDate: nowIso().slice(0, 10),
      responseDeadline: input.responseDeadline,
      directiveText: `${input.directiveText} (issued in the prototype session — demo directive, nothing real is issued)`,
      requiredActions: input.requiredActions.map((a) => ({
        id: eventId('dir-act'),
        label: a.label,
        deadline: a.deadline,
        done: false,
      })),
      responses: [],
      extensions: [],
      monitoring: [],
      auditTrail: [audit(actor, 'Directive issued', `Issued under ${input.caseRef ?? 'supervisory monitoring'} with deadline ${input.responseDeadline} (demo).`)],
    }
    directiveRecords.push(directive)
    if (input.caseRef) {
      const c = caseByIdOrRef(input.caseRef)
      if (c && !c.directiveRefs.includes(reference)) {
        c.directiveRefs.push(reference)
        c.stage = c.stage === 'Measure Issued' || c.stage === 'Legal Review' || c.stage === 'Authorised Approval' ? 'Monitoring' : c.stage
        c.auditTrail.push(audit(actor, 'Directive linked', `${reference} issued under this case (demo).`))
      }
    }
    return cloneDirective(directive)
  },

  respondDirective(
    idOrRef: string,
    input: { respondedByName: string; respondedByOrg: string; position: InstitutionResponseRecord['position']; responseText: string; committedDate?: string },
    actor: ActorContext,
  ): SupervisoryDirective | undefined {
    const d = directiveByIdOrRef(idOrRef)
    if (!d || d.closure) return undefined
    d.responses.push({ id: eventId('dir-resp'), at: nowIso(), ...input })
    if (d.status === 'Issued') d.status = 'Acknowledged'
    d.auditTrail.push(audit(actor, 'Response recorded', `Position: ${input.position} (demo).`))
    return cloneDirective(d)
  },

  requestDirectiveExtension(
    idOrRef: string,
    input: { newDeadline: string; reason: string },
    actor: ActorContext,
  ): SupervisoryDirective | undefined {
    const d = directiveByIdOrRef(idOrRef)
    if (!d || d.closure) return undefined
    d.extensions.push({
      id: eventId('dir-ext'),
      requestedAt: nowIso(),
      requestedByName: actor.actorName,
      newDeadline: input.newDeadline,
      reason: input.reason,
      status: 'Pending',
    })
    d.auditTrail.push(audit(actor, 'Extension requested', `New deadline ${input.newDeadline}: ${input.reason} (demo).`))
    return cloneDirective(d)
  },

  decideDirectiveExtension(
    idOrRef: string,
    requestId: string,
    approve: boolean,
    note: string | undefined,
    actor: ActorContext,
  ): SupervisoryDirective | undefined {
    const d = directiveByIdOrRef(idOrRef)
    if (!d) return undefined
    const x = d.extensions.find((r) => r.id === requestId && r.status === 'Pending')
    if (!x) return undefined
    x.status = approve ? 'Approved' : 'Rejected'
    x.decidedByName = actor.actorName
    x.decidedAt = nowIso()
    x.decisionNote = note
    if (approve) {
      d.responseDeadline = x.newDeadline
      d.requiredActions.forEach((a) => {
        if (!a.done && a.deadline < x.newDeadline) a.deadline = x.newDeadline
      })
    }
    d.auditTrail.push(audit(actor, approve ? 'Extension approved' : 'Extension rejected', note))
    return cloneDirective(d)
  },

  toggleDirectiveAction(idOrRef: string, actionId: string, actor: ActorContext): SupervisoryDirective | undefined {
    const d = directiveByIdOrRef(idOrRef)
    if (!d || d.closure) return undefined
    const a = d.requiredActions.find((x) => x.id === actionId)
    if (!a) return undefined
    a.done = !a.done
    d.auditTrail.push(audit(actor, a.done ? 'Required action completed' : 'Required action reopened', a.label))
    if (d.status === 'Acknowledged' && d.requiredActions.every((x) => x.done)) d.status = 'Complied'
    return cloneDirective(d)
  },

  monitorDirective(
    idOrRef: string,
    note: string,
    assessment: EnforcementMonitoringEntry['assessment'],
    actor: ActorContext,
  ): SupervisoryDirective | undefined {
    const d = directiveByIdOrRef(idOrRef)
    if (!d || d.closure) return undefined
    d.monitoring.push({ id: eventId('dir-mon'), at: nowIso(), byName: actor.actorName, note, assessment })
    if (assessment === 'Breach' && d.status !== 'Closed') d.status = 'Escalated'
    d.auditTrail.push(audit(actor, 'Monitoring entry added', assessment ? `Assessment: ${assessment} (demo).` : undefined))
    return cloneDirective(d)
  },

  /** Closure validation decision for a directive (§12.3 closure state). */
  closeDirective(idOrRef: string, closed: boolean, rationale: string, actor: ActorContext): SupervisoryDirective | undefined {
    const d = directiveByIdOrRef(idOrRef)
    if (!d) return undefined
    d.closure = {
      at: nowIso(),
      decidedByName: actor.actorName,
      decidedByRoleLabel: roleLabel(actor),
      decision: closed ? 'Closed' : 'Closure Rejected',
      rationale,
    }
    if (closed) d.status = 'Closed'
    d.auditTrail.push(audit(actor, closed ? 'Directive closed' : 'Closure rejected', rationale))
    return cloneDirective(d)
  },

  // -- Sanctions & penalties (Spec §12.3) ------------------------------------

  listSanctions(): SanctionPenalty[] {
    return sanctionRecords.map(cloneSanction)
  },

  getSanction(idOrRef: string): SanctionPenalty | undefined {
    const s = sanctionByIdOrRef(idOrRef)
    return s ? cloneSanction(s) : undefined
  },

  proposeSanction(input: ProposeSanctionInput, actor: ActorContext): SanctionPenalty {
    const reference = nextRef('SAN', sanctionRecords.map((s) => s.reference))
    const sanction: SanctionPenalty = {
      id: eventId('san'),
      reference,
      institutionId: input.institutionId,
      caseRef: input.caseRef,
      type: input.type,
      status: 'Proposed',
      severity: input.severity,
      amountMM: input.amountMM,
      proposedDate: nowIso().slice(0, 10),
      deadline: input.deadline,
      officerName: actor.actorName,
      summary: `${input.summary} (demo proposal — not a legally authorised enforcement decision)`,
      citations: [...input.citations],
      reviews: [
        {
          id: eventId('san-rev'),
          at: nowIso(),
          actorName: actor.actorName,
          actorRoleLabel: roleLabel(actor),
          stage: 'Legal Review',
          decision: 'Submitted',
          comment: 'Sanction proposal submitted for legal review (demo).',
        },
      ],
      auditTrail: [audit(actor, 'Sanction proposed', `${input.type} drafted${input.caseRef ? ` under ${input.caseRef}` : ''} — proposal only (demo).`)],
    }
    sanctionRecords.push(sanction)
    if (input.caseRef) {
      const c = caseByIdOrRef(input.caseRef)
      if (c && !c.sanctionRefs.includes(reference)) {
        c.sanctionRefs.push(reference)
        c.auditTrail.push(audit(actor, 'Sanction proposal linked', `${reference} drafted under this case (demo).`))
      }
    }
    return cloneSanction(sanction)
  },

  reviewSanction(
    idOrRef: string,
    decision: EnforcementReviewDecision,
    comment: string | undefined,
    actor: ActorContext,
  ): SanctionPenalty | undefined {
    const s = sanctionByIdOrRef(idOrRef)
    if (!s || s.closure) return undefined
    const stage: EnforcementReviewStage = decision === 'Approved' || decision === 'Rejected' ? 'Authorised Approval' : 'Legal Review'
    s.reviews.push({
      id: eventId('san-rev'),
      at: nowIso(),
      actorName: actor.actorName,
      actorRoleLabel: roleLabel(actor),
      stage,
      decision,
      comment,
    })
    if (s.status === 'Proposed' && (decision === 'Cleared' || decision === 'Submitted')) s.status = 'Under Legal Review'
    if (decision === 'Cleared') s.status = 'Under Legal Review'
    if (decision === 'Approved') {
      s.status = 'Approved'
      s.decidedByName = actor.actorName
    }
    if (decision === 'Rejected') s.status = 'Closed'
    s.auditTrail.push(audit(actor, `Sanction review recorded (${decision})`, comment))
    return cloneSanction(s)
  },

  imposeSanction(idOrRef: string, actor: ActorContext): SanctionPenalty | undefined {
    const s = sanctionByIdOrRef(idOrRef)
    if (!s || s.status !== 'Approved') return undefined
    s.status = 'Imposed'
    s.imposedDate = nowIso().slice(0, 10)
    s.auditTrail.push(audit(actor, 'Sanction imposed', 'Institution notified in the prototype session (demo — nothing real is enforced).'))
    if (s.caseRef) {
      const c = caseByIdOrRef(s.caseRef)
      if (c && !c.closure && c.status === 'Open') {
        c.status = 'Sanction Imposed'
        c.auditTrail.push(audit(actor, 'Sanction imposed', `${s.reference} imposed under this case (demo).`))
      }
    }
    return cloneSanction(s)
  },

  recordSanctionAppeal(idOrRef: string, note: string, actor: ActorContext): SanctionPenalty | undefined {
    const s = sanctionByIdOrRef(idOrRef)
    if (!s || s.status !== 'Imposed') return undefined
    s.status = 'Under Appeal'
    s.auditTrail.push(audit(actor, 'Appeal recorded', note))
    return cloneSanction(s)
  },

  liftSanction(idOrRef: string, rationale: string, actor: ActorContext): SanctionPenalty | undefined {
    const s = sanctionByIdOrRef(idOrRef)
    if (!s || (s.status !== 'Imposed' && s.status !== 'Under Appeal')) return undefined
    s.status = 'Lifted'
    s.closure = {
      at: nowIso(),
      decidedByName: actor.actorName,
      decidedByRoleLabel: roleLabel(actor),
      decision: 'Closed',
      rationale,
    }
    s.auditTrail.push(audit(actor, 'Sanction lifted', rationale))
    return cloneSanction(s)
  },

  // -- Reset (Spec §17.4) -----------------------------------------------------

  reset(): void {
    // Drop runtime-created cases from the shared fixture array FIRST so the
    // rebuild below only sees the seeded records.
    ENFORCEMENT_CASES.splice(SEED_CASE_COUNT)
    caseRecords.length = 0
    ENFORCEMENT_CASES.forEach((c, i) => caseRecords.push(buildCase(i, c)))
    directiveRecords.length = 0
    DIRECTIVES.forEach((d) => directiveRecords.push(cloneDirective(d)))
    sanctionRecords.length = 0
    SANCTIONS.forEach((s) => sanctionRecords.push(cloneSanction(s)))
  },
}

import { USE_LIVE_API } from '@/services/api/apiClient'
import { createApiPortalService } from '@/services/api/ApiPortalService'
import { enforcementRepository } from '@/mocks/repositories/enforcementRepository'
import { evidenceRepository } from '@/mocks/repositories/evidenceRepository'
import { examinationRepository } from '@/mocks/repositories/examinationRepository'
import { findingRepository } from '@/mocks/repositories/findingRepository'
import { institutionRepository } from '@/mocks/repositories/institutionRepository'
import { notificationRepository } from '@/mocks/repositories/notificationRepository'
import { portalRepository } from '@/mocks/repositories/portalRepository'
import { regulatoryRepository } from '@/mocks/repositories/regulatoryRepository'
import { remediationRepository } from '@/mocks/repositories/remediationRepository'
import { returnsRepository } from '@/mocks/repositories/returnsRepository'
import { PORTAL_LABELS } from '@/mocks/fixtures/portal.fixture'
import { getRoleProfile } from '@/config/roles'
import { isInstitutionRole } from '@/types/auth'
import { DemoPermissionError } from '@/services/contracts/errors'
import { assertCan } from '@/services/mock/gating'
import { latency } from '@/services/mock/latency'
import type { ActorContext } from '@/types/common'
import type { DemoAction } from '@/types/auth'
import type { PortalService } from '@/services/contracts/PortalService'
import type { RegulatoryCorrespondence } from '@/types/regulatory'
import type { CorrectiveActionDetail } from '@/types/finding'
import type { ReturnSubmissionDetail } from '@/types/returns'
import type {
  PortalActorContext,
  PortalAddUserInput,
  PortalCorrespondenceItem,
  PortalDashboard,
  PortalDirective,
  PortalDocumentPage,
  PortalDocumentUploadInput,
  PortalEvidenceItem,
  PortalEvidenceUploadInput,
  PortalExaminationNotice,
  PortalExtensionInput,
  PortalInformationRequest,
  PortalMessage,
  PortalOrganisationProfile,
  PortalOrganisationUser,
  PortalPreferences,
  PortalProfilePage,
  PortalRemediationItem,
  PortalRemediationUpdateInput,
  PortalRequestAttachment,
  PortalRequestResponse,
  PortalRequestResponseInput,
  PortalReturnDetail,
  PortalReturnRow,
  PortalSendMessageInput,
  PortalSubmitReturnInput,
  PortalUserRole,
} from '@/types/portal'

/**
 * Mock institution-portal service (Spec §15, §11.4, Phase 6B).
 *
 * ONE-STORY RULE: every read is a live institution-facing PROJECTION of the
 * shared repositories (returns, correspondence, enforcement, remediation,
 * evidence, institutions, examinations) scoped to the signed-in portal
 * context's institution. Regulator-only information is stripped here, at
 * the service boundary: internal risk scores, five-Cs/severity rationale,
 * approval trails, enforcement deliberations, draft/under-review
 * correspondence and other institutions' records never reach a portal
 * screen. Mutations are prototype-session-only, role-gated per §19 through
 * the portal DemoActions, and permanently labelled per §17.4.
 */

// Correspondence statuses an institution may see (drafts and in-review
// letters are regulator-internal and NEVER projected, Spec §11.4).
const VISIBLE_CORRESPONDENCE_STATUSES: RegulatoryCorrespondence['status'][] = [
  'Sent',
  'Response Required',
  'Closed',
  'Received',
]

// Directive statuses an institution may see (Draft/Under Approval are
// internal enforcement deliberations, Spec §11.4).
const VISIBLE_DIRECTIVE_STATUSES = ['Issued', 'Acknowledged', 'Complied', 'Escalated', 'Closed']

const today = (): string => new Date().toISOString().slice(0, 10)

const ATTACHMENT_NOTE = PORTAL_LABELS.simulatedUpload

/** Scope guard: institution roles only, always their own institution. */
function scopeOf(actor: PortalActorContext): string {
  if (!isInstitutionRole(actor.actorRole)) {
    throw new DemoPermissionError('view', actor.actorRole)
  }
  return actor.portal.institutionId
}

/** Gate a portal mutation and verify the actor is an institution user. */
function gate(actor: PortalActorContext, action: DemoAction): string {
  const institutionId = scopeOf(actor)
  assertCan(actor as ActorContext, action)
  return institutionId
}

const toAttachment = (a: { id: string; fileName: string; sizeKb: number; confidentiality: string; storageNote?: string }): PortalRequestAttachment => ({
  id: a.id,
  fileName: a.fileName,
  sizeKb: a.sizeKb,
  confidentiality: a.confidentiality,
  storageNote: a.storageNote ?? ATTACHMENT_NOTE,
})

/** §15 "Confidentiality instruction" — derived from the request's own
 *  attachment handling classes; never invented per user. */
function confidentialityInstruction(c: RegulatoryCorrespondence): string {
  if (c.attachments.some((a) => a.confidentiality === 'Restricted')) {
    return 'Restricted handling — the attached schedule is classified Restricted. Share only with authorised institution representatives; do not redistribute outside the response team (demo instruction).'
  }
  if (c.attachments.some((a) => a.confidentiality === 'Internal')) {
    return 'Internal handling — share only with authorised institution representatives involved in preparing the response (demo instruction).'
  }
  return 'No special handling instruction — standard portal confidentiality applies (demo).'
}

/** §15 "Required document" — the numbered items of the request letter, with
 *  the attached schedules as fallback. */
function requiredDocuments(c: RegulatoryCorrespondence): string[] {
  const items = c.body
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => /^\d+\.\s+/.test(line))
    .map((line) => line.replace(/^\d+\.\s+/, ''))
  if (items.length > 0) return items
  return c.attachments.map((a) => a.fileName)
}

const seedResponsesFromThread = (c: RegulatoryCorrespondence): PortalRequestResponse[] =>
  c.thread
    .filter((t) => t.action === 'Response received')
    .map((t) => ({
      id: `${c.id}-thread-${t.id}`,
      at: t.at,
      byName: t.byName,
      text: t.note ?? 'Response filed with the Authority.',
      attachments: [],
      submissionLabel: PORTAL_LABELS.submitted,
    }))

// --- returns projection -----------------------------------------------------

const RETURN_ACTIONS_VISIBLE_TO_INSTITUTION = [
  'Submitted (demo)',
  'Resubmitted (demo)',
  'Validation run',
  'Review decision — Accepted',
  'Review decision — Rejected',
  'Review decision — Returned for Correction',
]

function toReturnRow(s: ReturnSubmissionDetail): PortalReturnRow {
  const notYetSubmitted = !s.submittedAt && (s.status === 'Due Soon' || s.status === 'Overdue')
  const correctResubmit = s.reviewStatus === 'Rejected' || s.reviewStatus === 'Returned for Correction'
  return {
    id: s.id,
    reference: s.reference,
    returnCode: s.returnCode,
    returnName: s.returnName,
    period: s.period,
    dueDate: s.dueDate,
    submittedAt: s.submittedAt,
    status: s.status,
    reviewStatus: s.reviewStatus,
    version: s.version,
    validation: s.validation,
    actionable: notYetSubmitted || correctResubmit,
    actionNote: notYetSubmitted
      ? 'Prepare and submit — Simulated upload (demo)'
      : correctResubmit
        ? 'Correct and resubmit — Simulated upload (demo)'
        : undefined,
  }
}

function toReturnDetail(s: ReturnSubmissionDetail): PortalReturnDetail {
  const def = returnsRepository.definitionById(s.definitionId)
  return {
    ... toReturnRow(s),
    frequency: def?.frequency ?? '—',
    submissionFormat: def?.submissionFormat ?? 'Excel workbook',
    certificationStatement: def?.certification[0]?.statement,
    certifiedByName: s.certification?.certifiedByName,
    data: s.data.map((d) => ({ fieldCode: d.fieldCode, label: d.label, section: d.section, value: d.value, unit: d.unit })),
    validationIssues: (s.validationResult?.fieldErrors ?? []).map((e) => ({
      id: e.id,
      fieldLabel: e.fieldLabel,
      severity: e.severity,
      message: e.message,
    })),
    activity: s.activity
      .filter((a) => RETURN_ACTIONS_VISIBLE_TO_INSTITUTION.includes(a.action))
      .map((a) => ({ id: a.id, at: a.at, action: a.action, detail: a.detail })),
    reviewNotes: s.reviewNotes.map((n) => ({ id: n.id, at: n.at, authorName: n.authorName, text: n.text, decision: n.decision })),
    fileMetadata: s.fileMetadata
      ? { fileName: s.fileMetadata.fileName, sizeKb: s.fileMetadata.sizeKb, uploadedAt: s.fileMetadata.uploadedAt, uploadedByName: s.fileMetadata.uploadedByName }
      : undefined,
  }
}

// --- information request projection ------------------------------------------

function toInformationRequest(c: RegulatoryCorrespondence): PortalInformationRequest {
  const sessionResponses = portalRepository.listResponses(c.id)
  const responses = [...seedResponsesFromThread(c), ...sessionResponses].sort((a, b) => a.at.localeCompare(b.at))
  const status: PortalInformationRequest['status'] =
    c.status === 'Closed' ? 'Closed' : sessionResponses.length > 0 ? 'Responded (demo)' : 'Response Required'
  const examRelation = c.relations.find((r) => r.targetRef.startsWith('EXM-'))
  return {
    id: c.id,
    reference: c.reference,
    regulator: 'The Authority — Banking Supervision Department',
    regulatorContact: `${c.senderName}, ${c.senderRole}`,
    relatedExaminationRef: examRelation?.targetRef,
    relatedExaminationLabel: examRelation?.targetLabel,
    subject: c.subject,
    description: c.body,
    requiredDocuments: requiredDocuments(c),
    dueDate: c.responseDueDate,
    overdue: Boolean(c.responseDueDate && c.responseDueDate < today() && status === 'Response Required'),
    confidentialityInstruction: confidentialityInstruction(c),
    status,
    responses,
    attachments: c.attachments.map(toAttachment),
    relatedRefs: c.relations.map((r) => ({ ref: r.targetRef, label: r.targetLabel })),
  }
}

// --- examination notice projection --------------------------------------------

function toExaminationNotice(c: RegulatoryCorrespondence): PortalExaminationNotice {
  const examRelation = c.relations.find((r) => r.targetRef.startsWith('EXM-'))
  const exam = examRelation ? examinationRepository.getDetailByReference(examRelation.targetRef) : undefined
  return {
    id: c.id,
    reference: c.reference,
    subject: c.subject,
    body: c.body,
    examinationRef: exam?.reference ?? examRelation?.targetRef,
    examinationType: exam?.type,
    scopeAreas: exam ? [...exam.scopeAreas] : [],
    startDate: exam?.startDate,
    plannedEndDate: exam?.plannedEndDate,
    issuedByName: c.senderName,
    issuedByRole: c.senderRole,
    issuedDate: c.date,
    attachments: c.attachments.map(toAttachment),
    acknowledgement: portalRepository.getAcknowledgement(`notice:${c.id}`),
  }
}

// --- remediation projection ----------------------------------------------------

function evidenceFor(cap: CorrectiveActionDetail): PortalEvidenceItem[] {
  const linked = cap.evidenceIds
    .map((id) => evidenceRepository.getById(id))
    .filter((e): e is NonNullable<typeof e> => Boolean(e))
    .map((e) => ({
      id: e.id,
      fileName: e.fileName,
      uploadedAt: e.uploadedAt,
      uploadedByName: e.uploadedByName,
      storageNote: ATTACHMENT_NOTE,
    }))
  return [...linked, ...portalRepository.listEvidence(cap.id)].sort((a, b) =>
    b.uploadedAt.localeCompare(a.uploadedAt),
  )
}

function toRemediationItem(cap: CorrectiveActionDetail): PortalRemediationItem {
  // The finding is exposed ONLY through its approved institution-facing
  // description — never the five-Cs, severity rationale or approval trail
  // (Spec §11.4/§15).
  const finding = cap.findingRef ? findingRepository.list().find((f) => f.reference === cap.findingRef) : undefined
  const overdue = !cap.closure && cap.dueDate < today() && cap.progressPct < 100
  return {
    id: cap.id,
    reference: cap.reference,
    title: cap.title,
    status: cap.closure ? 'Closed' : overdue ? 'Overdue' : cap.validationStatus === 'Validated' ? 'Validated' : cap.progressPct > 0 || cap.institutionUpdates.length > 0 ? 'In Progress' : 'Open',
    validationStatus: cap.validationStatus,
    findingRef: finding?.reference,
    findingTitle: finding?.title,
    findingDescription: finding?.description,
    findingStatus: finding?.status,
    agreedAction: cap.agreedPlan,
    ownerName: cap.ownerName,
    targetDate: cap.dueDate,
    overdue,
    progressPct: cap.progressPct,
    milestones: cap.milestones.map((m) => ({ ...m })),
    updates: cap.institutionUpdates.map((u) => ({ ...u })),
    evidence: evidenceFor(cap),
    extensionRequests: cap.extensionRequests.map((x) => ({ ...x })),
    closureNote: cap.closure
      ? `${cap.closure.decision} by ${cap.closure.decidedByName} (${cap.closure.decidedByRoleLabel}) — ${cap.closure.rationale}`
      : undefined,
  }
}

// --- directive projection --------------------------------------------------------

function toDirective(d: ReturnType<typeof enforcementRepository.listDirectives>[number], institutionName: string): PortalDirective {
  void institutionName
  return {
    id: d.id,
    reference: d.reference,
    title: d.title,
    type: d.type,
    status: d.status,
    issuedByName: d.issuerName,
    issuedDate: d.issuedDate,
    responseDeadline: d.responseDeadline,
    directiveText: d.directiveText,
    citations: [...d.citations],
    findingRefs: [...d.findingRefs],
    capRefs: [...d.capRefs],
    requiredActions: d.requiredActions.map((a) => ({ ...a })),
    // The institution's own responses only — supervisory monitoring,
    // reviews and the internal audit trail are never projected (§11.4).
    responses: d.responses.map((r) => ({ id: r.id, at: r.at, byName: r.respondedByName, text: r.responseText })),
    acknowledgement: portalRepository.getAcknowledgement(`directive:${d.id}`),
  }
}

// --- correspondence projection ------------------------------------------------------

const CORRESPONDENCE_TYPES_WITH_OWN_PAGES = ['Information Request', 'Examination Notice']

function toCorrespondenceItem(c: RegulatoryCorrespondence): PortalCorrespondenceItem {
  return {
    id: c.id,
    reference: c.reference,
    type: c.type,
    direction: c.direction === 'Incoming' ? 'Sent by you' : 'From the Authority',
    subject: c.subject,
    body: c.body,
    date: c.date,
    status: c.status,
    responseDueDate: c.responseDueDate,
    senderName: c.senderName,
    senderRole: c.senderRole,
    attachments: c.attachments.map(toAttachment),
    relatedRefs: c.relations.map((r) => ({ ref: r.targetRef, label: r.targetLabel })),
  }
}

const visibleCorrespondence = (institutionId: string): RegulatoryCorrespondence[] =>
  regulatoryRepository
    .listCorrespondence()
    .filter((c) => c.institutionId === institutionId)
    .filter((c) => VISIBLE_CORRESPONDENCE_STATUSES.includes(c.status))

export class MockPortalService implements PortalService {
  // Dashboard (§15) ----------------------------------------------------------------
  async dashboard(actor: PortalActorContext): Promise<PortalDashboard> {
    const institutionId = scopeOf(actor)
    await latency()
    const returns = returnsRepository.list().filter((s) => s.institutionId === institutionId)
    const requests = visibleCorrespondence(institutionId)
      .filter((c) => c.type === 'Information Request')
      .map(toInformationRequest)
    const caps = remediationRepository.list().filter((c) => c.institutionId === institutionId)
    const messages = portalRepository.listMessages(institutionId)
    const correspondence = visibleCorrespondence(institutionId).map(toCorrespondenceItem)

    const dueReturns = returns.filter((s) => !s.submittedAt && (s.status === 'Due Soon' || s.status === 'Overdue'))
    const submittedReturns = returns.filter((s) => Boolean(s.submittedAt))
    const outstanding = requests.filter((r) => r.status === 'Response Required')
    const soon = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10)
    const remediationDue = caps.filter((c) => !c.closure && c.dueDate <= soon && c.progressPct < 100)
    const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString().slice(0, 10)
    const unreadMessages = messages.filter((m) => m.direction === 'incoming' && !m.read).length
    const freshCorrespondence = correspondence.filter((c) => c.direction === 'From the Authority' && c.date >= weekAgo).length

    const calendar: PortalDashboard['calendar'] = []
    returns.forEach((s) => {
      if (!s.submittedAt && (s.status === 'Due Soon' || s.status === 'Overdue')) {
        calendar.push({ date: s.dueDate.slice(0, 10), kind: 'return-due', label: `${s.returnCode} — ${s.period}`, reference: s.reference, link: `/portal/returns?ref=${s.reference}` })
      }
      if (s.submittedAt) {
        calendar.push({ date: s.submittedAt.slice(0, 10), kind: 'return-submitted', label: `${s.returnCode} — ${s.period} submitted`, reference: s.reference, link: `/portal/returns?ref=${s.reference}` })
      }
    })
    outstanding.forEach((r) => {
      if (r.dueDate) {
        calendar.push({ date: r.dueDate, kind: 'request-due', label: r.subject, reference: r.reference, link: `/portal/requests?ref=${r.reference}` })
      }
    })
    caps.forEach((c) => {
      if (!c.closure && c.progressPct < 100) {
        calendar.push({ date: c.dueDate, kind: 'remediation-due', label: c.title, reference: c.reference, link: `/portal/remediation?ref=${c.reference}` })
      }
    })
    const in60 = new Date(Date.now() + 60 * 86_400_000).toISOString().slice(0, 10)
    calendar.sort((a, b) => a.date.localeCompare(b.date))
    const calendarWindow = calendar.filter((e) => e.date <= in60)

    const activity: PortalDashboard['activity'] = []
    returns.forEach((s) => {
      s.activity
        .filter((a) => RETURN_ACTIONS_VISIBLE_TO_INSTITUTION.includes(a.action) && !a.action.startsWith('Review'))
        .forEach((a) => activity.push({ id: a.id, at: a.at, label: `${s.reference} — ${a.action}`, detail: a.detail, kind: 'return', link: `/portal/returns?ref=${s.reference}` }))
    })
    requests.forEach((r) => {
      r.responses.forEach((resp) =>
        activity.push({ id: resp.id, at: resp.at, label: `Response submitted for ${r.reference}`, detail: resp.text.slice(0, 120), kind: 'request', link: `/portal/requests?ref=${r.reference}` }),
      )
    })
    caps.forEach((c) => {
      c.institutionUpdates.forEach((u) =>
        activity.push({ id: u.id, at: u.at, label: `Progress update on ${c.reference}`, detail: u.text.slice(0, 120), kind: 'remediation', link: `/portal/remediation?ref=${c.reference}` }),
      )
    })
    messages
      .filter((m) => m.direction === 'outgoing')
      .forEach((m) => activity.push({ id: m.id, at: m.at, label: `Message sent — ${m.subject}`, detail: m.body.slice(0, 120), kind: 'message', link: '/portal/messages' }))
    activity.sort((a, b) => b.at.localeCompare(a.at))

    return {
      kpis: {
        returnsDue: dueReturns.length,
        returnsSubmitted: submittedReturns.length,
        requestsOutstanding: outstanding.length,
        remediationDue: remediationDue.length,
        newCommunications: unreadMessages + freshCorrespondence,
      },
      calendar: calendarWindow,
      outstandingRequests: outstanding.map((r) => ({
        id: r.id,
        reference: r.reference,
        subject: r.subject,
        dueDate: r.dueDate,
        overdue: r.overdue,
        status: r.status,
      })),
      remediationProgress: caps
        .filter((c) => !c.closure)
        .map((c) => {
          const item = toRemediationItem(c)
          return { id: item.id, reference: item.reference, findingRef: item.findingRef, title: item.title, status: item.status, dueDate: item.targetDate, progressPct: item.progressPct, overdue: item.overdue }
        }),
      recentCorrespondence: [...correspondence]
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 5)
        .map((c) => ({ id: c.id, reference: c.reference, type: c.type, subject: c.subject, date: c.date, status: c.status })),
      activity: activity.slice(0, 8),
    }
  }

  // Regulatory returns (§11.4) -------------------------------------------------------
  async listReturns(actor: PortalActorContext): Promise<PortalReturnRow[]> {
    const institutionId = scopeOf(actor)
    await latency()
    return returnsRepository
      .list()
      .filter((s) => s.institutionId === institutionId)
      .map(toReturnRow)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
  }

  async getReturn(actor: PortalActorContext, submissionId: string): Promise<PortalReturnDetail | undefined> {
    const institutionId = scopeOf(actor)
    await latency()
    const s = returnsRepository.getById(submissionId)
    // Scope guard: another institution's submission is never projected.
    if (!s || s.institutionId !== institutionId) return undefined
    return toReturnDetail(s)
  }

  async validateReturn(actor: PortalActorContext, submissionId: string): Promise<PortalReturnDetail | undefined> {
    const institutionId = gate(actor, 'submit-return')
    await latency()
    const existing = returnsRepository.getById(submissionId)
    if (!existing || existing.institutionId !== institutionId) return undefined
    const validated = returnsRepository.runValidation(submissionId, actor)
    return validated ? toReturnDetail(validated) : undefined
  }

  async submitReturn(actor: PortalActorContext, submissionId: string, input: PortalSubmitReturnInput): Promise<PortalReturnDetail | undefined> {
    const institutionId = gate(actor, 'submit-return')
    await latency()
    const existing = returnsRepository.getById(submissionId)
    if (!existing || existing.institutionId !== institutionId) return undefined
    const submitted = returnsRepository.submitByInstitution(
      submissionId,
      { fileName: input.fileName, sizeKb: input.sizeKb, certificationNote: input.certificationNote },
      actor.actorName,
    )
    if (submitted) {
      notificationRepository.push({
        category: 'review-required',
        severity: 'info',
        title: `${submitted.reference} submitted by ${actor.portal.institutionName}`,
        body: `${submitted.returnCode} ${submitted.period} (version ${submitted.version}) lodged via the institution portal — awaiting supervisory review (demo notification).`,
        link: `/app/returns/submissions/${submitted.id}`,
      })
    }
    return submitted ? toReturnDetail(submitted) : undefined
  }

  // Information requests (§15) ----------------------------------------------------------
  async listInformationRequests(actor: PortalActorContext): Promise<PortalInformationRequest[]> {
    const institutionId = scopeOf(actor)
    await latency()
    return visibleCorrespondence(institutionId)
      .filter((c) => c.type === 'Information Request')
      .map(toInformationRequest)
      .sort((a, b) => (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999'))
  }

  async getInformationRequest(actor: PortalActorContext, requestId: string): Promise<PortalInformationRequest | undefined> {
    const institutionId = scopeOf(actor)
    await latency()
    const c = regulatoryRepository.getCorrespondence(requestId)
    if (!c || c.institutionId !== institutionId || c.type !== 'Information Request') return undefined
    if (!VISIBLE_CORRESPONDENCE_STATUSES.includes(c.status)) return undefined
    return toInformationRequest(c)
  }

  async respondToInformationRequest(actor: PortalActorContext, requestId: string, input: PortalRequestResponseInput): Promise<PortalInformationRequest | undefined> {
    const institutionId = gate(actor, 'respond-information-request')
    await latency()
    const c = regulatoryRepository.getCorrespondence(requestId)
    if (!c || c.institutionId !== institutionId || c.type !== 'Information Request') return undefined
    if (c.status === 'Closed') return undefined
    portalRepository.addResponse(c.id, { text: input.text, fileName: input.fileName, sizeKb: input.sizeKb }, actor.actorName)
    // Mirror the response into the SHARED correspondence thread so the
    // regulator side sees the same story.
    regulatoryRepository.transitionCorrespondence(
      c.id,
      c.status,
      'Institution response submitted (demo)',
      actor.actorName,
      input.fileName ? `Response filed via the institution portal with simulated attachment ${input.fileName}.` : 'Response filed via the institution portal.',
    )
    notificationRepository.push({
      category: 'review-required',
      severity: 'info',
      title: `${c.reference} — institution response received`,
      body: `${actor.portal.institutionName} responded via the portal: "${input.text.slice(0, 80)}${input.text.length > 80 ? '…' : ''}" (demo notification).`,
      link: '/app/regulatory/correspondence',
    })
    const updated = regulatoryRepository.getCorrespondence(requestId)
    return updated ? toInformationRequest(updated) : undefined
  }

  // Examination notices (§15) ---------------------------------------------------------------
  async listExaminationNotices(actor: PortalActorContext): Promise<PortalExaminationNotice[]> {
    const institutionId = scopeOf(actor)
    await latency()
    return visibleCorrespondence(institutionId)
      .filter((c) => c.type === 'Examination Notice')
      .map(toExaminationNotice)
      .sort((a, b) => b.issuedDate.localeCompare(a.issuedDate))
  }

  async acknowledgeExaminationNotice(actor: PortalActorContext, noticeId: string): Promise<PortalExaminationNotice | undefined> {
    const institutionId = gate(actor, 'acknowledge-communication')
    await latency()
    const c = regulatoryRepository.getCorrespondence(noticeId)
    if (!c || c.institutionId !== institutionId || c.type !== 'Examination Notice') return undefined
    portalRepository.acknowledge(`notice:${c.id}`, actor.actorName, PORTAL_LABELS.acknowledged)
    regulatoryRepository.transitionCorrespondence(
      c.id,
      c.status,
      'Acknowledged by institution (demo)',
      actor.actorName,
      `${actor.actorName} acknowledged the notice via the institution portal.`,
    )
    notificationRepository.push({
      category: 'system',
      severity: 'info',
      title: `${c.reference} acknowledged by ${actor.portal.institutionName}`,
      body: 'The institution acknowledged the examination notice via the portal (demo notification).',
      link: '/app/regulatory/correspondence',
    })
    const updated = regulatoryRepository.getCorrespondence(noticeId)
    return updated ? toExaminationNotice(updated) : undefined
  }

  // Remediation & findings response (§15) ------------------------------------------------------
  async listRemediation(actor: PortalActorContext): Promise<PortalRemediationItem[]> {
    const institutionId = scopeOf(actor)
    await latency()
    return remediationRepository
      .list()
      .filter((c) => c.institutionId === institutionId)
      .map(toRemediationItem)
      .sort((a, b) => a.targetDate.localeCompare(b.targetDate))
  }

  async getRemediation(actor: PortalActorContext, capId: string): Promise<PortalRemediationItem | undefined> {
    const institutionId = scopeOf(actor)
    await latency()
    const cap = remediationRepository.getById(capId)
    if (!cap || cap.institutionId !== institutionId) return undefined
    return toRemediationItem(cap)
  }

  async submitRemediationUpdate(actor: PortalActorContext, capId: string, input: PortalRemediationUpdateInput): Promise<PortalRemediationItem | undefined> {
    const institutionId = gate(actor, 'submit-remediation-update')
    await latency()
    const cap = remediationRepository.getById(capId)
    if (!cap || cap.institutionId !== institutionId) return undefined
    const updated = remediationRepository.addUpdate(
      capId,
      `${input.text} (portal update, prototype session)`,
      actor.actorName,
      input.progressPct,
    )
    if (updated) {
      notificationRepository.push({
        category: 'review-required',
        severity: 'info',
        title: `${updated.reference} — portal progress update from ${actor.portal.institutionName}`,
        body: `${actor.actorName} reported ${input.progressPct ?? updated.progressPct}% progress (demo notification).`,
        link: '/app/remediation',
      })
    }
    return updated ? toRemediationItem(updated) : undefined
  }

  async uploadRemediationEvidence(actor: PortalActorContext, capId: string, input: PortalEvidenceUploadInput): Promise<PortalRemediationItem | undefined> {
    const institutionId = gate(actor, 'upload-evidence')
    await latency()
    const cap = remediationRepository.getById(capId)
    if (!cap || cap.institutionId !== institutionId) return undefined
    // One story: the upload creates a REAL evidence record in the shared
    // repository (simulated file, metadata only) and links it to the CAP,
    // so the regulator evidence view shows the same item.
    const evidence = evidenceRepository.upload({
      title: `${cap.reference} remediation evidence — ${input.fileName}`,
      fileName: input.fileName,
      mimeType: 'application/octet-stream (demo)',
      sizeKb: input.sizeKb,
      institutionId,
      domainName: 'Remediation',
      category: 'Remediation evidence',
      confidentiality: 'Internal',
      uploadedByName: actor.actorName,
      sourceDescription: input.note
        ? `${input.note} — uploaded via the institution portal (simulated, demo).`
        : 'Uploaded via the institution portal (simulated — no real file is stored).',
    })
    remediationRepository.attachEvidence(capId, evidence.id)
    const updated = remediationRepository.getById(capId)
    return updated ? toRemediationItem(updated) : undefined
  }

  async requestRemediationExtension(actor: PortalActorContext, capId: string, input: PortalExtensionInput): Promise<PortalRemediationItem | undefined> {
    const institutionId = gate(actor, 'submit-remediation-update')
    await latency()
    const cap = remediationRepository.getById(capId)
    if (!cap || cap.institutionId !== institutionId) return undefined
    const updated = remediationRepository.requestExtension(capId, {
      newDueDate: input.newDueDate,
      reason: input.reason,
      requestedByName: actor.actorName,
    })
    if (updated) {
      notificationRepository.push({
        category: 'corrective-action-overdue',
        severity: 'warning',
        title: `Extension requested for ${updated.reference}`,
        body: `${actor.portal.institutionName} requested ${input.newDueDate}: ${input.reason} (demo notification).`,
        link: '/app/remediation',
      })
    }
    return updated ? toRemediationItem(updated) : undefined
  }

  // Directives & permitted correspondence (§11.4/§15) ------------------------------------------
  async listDirectives(actor: PortalActorContext): Promise<PortalDirective[]> {
    const institutionId = scopeOf(actor)
    await latency()
    return enforcementRepository
      .listDirectives()
      .filter((d) => d.institutionId === institutionId)
      .filter((d) => VISIBLE_DIRECTIVE_STATUSES.includes(d.status))
      .map((d) => toDirective(d, actor.portal.institutionName))
      .sort((a, b) => (b.issuedDate ?? '').localeCompare(a.issuedDate ?? ''))
  }

  async acknowledgeDirective(actor: PortalActorContext, directiveId: string): Promise<PortalDirective | undefined> {
    const institutionId = gate(actor, 'acknowledge-communication')
    await latency()
    const d = enforcementRepository.getDirective(directiveId)
    if (!d || d.institutionId !== institutionId) return undefined
    if (!VISIBLE_DIRECTIVE_STATUSES.includes(d.status)) return undefined
    // A designed acknowledgement is recorded as the institution's formal
    // acceptance-of-receipt response in the SHARED directive record.
    enforcementRepository.respondDirective(
      directiveId,
      {
        respondedByName: actor.actorName,
        respondedByOrg: actor.portal.institutionName,
        position: 'Accepted',
        responseText: 'Receipt of the directive acknowledged via the institution portal (demo).',
      },
      actor,
    )
    portalRepository.acknowledge(`directive:${d.id}`, actor.actorName, PORTAL_LABELS.acknowledged)
    const updated = enforcementRepository.getDirective(directiveId)
    return updated ? toDirective(updated, actor.portal.institutionName) : undefined
  }

  async respondToDirective(
    actor: PortalActorContext,
    directiveId: string,
    input: { position: 'Accepted' | 'Partially Accepted' | 'Disputed'; text: string; committedDate?: string },
  ): Promise<PortalDirective | undefined> {
    const institutionId = gate(actor, 'respond-enforcement')
    await latency()
    const d = enforcementRepository.getDirective(directiveId)
    if (!d || d.institutionId !== institutionId) return undefined
    if (!VISIBLE_DIRECTIVE_STATUSES.includes(d.status) || d.closure) return undefined
    const updated = enforcementRepository.respondDirective(
      directiveId,
      {
        respondedByName: actor.actorName,
        respondedByOrg: actor.portal.institutionName,
        position: input.position,
        responseText: `${input.text} (portal response, prototype session)`,
        committedDate: input.committedDate,
      },
      actor,
    )
    if (updated) {
      notificationRepository.push({
        category: 'review-required',
        severity: 'info',
        title: `${updated.reference} — institution response (${input.position})`,
        body: `${actor.portal.institutionName} responded via the portal (demo notification).`,
        link: '/app/enforcement/directives',
      })
    }
    return updated ? toDirective(updated, actor.portal.institutionName) : undefined
  }

  async listCorrespondence(actor: PortalActorContext): Promise<PortalCorrespondenceItem[]> {
    const institutionId = scopeOf(actor)
    await latency()
    return visibleCorrespondence(institutionId)
      .filter((c) => !CORRESPONDENCE_TYPES_WITH_OWN_PAGES.includes(c.type))
      .map(toCorrespondenceItem)
      .sort((a, b) => b.date.localeCompare(a.date))
  }

  // Messages (§15) ---------------------------------------------------------------------------
  async listMessages(actor: PortalActorContext): Promise<PortalMessage[]> {
    const institutionId = scopeOf(actor)
    await latency()
    return portalRepository.listMessages(institutionId)
  }

  async markMessageRead(actor: PortalActorContext, messageId: string): Promise<void> {
    const institutionId = scopeOf(actor)
    await latency()
    portalRepository.markMessageRead(institutionId, messageId)
  }

  async markAllMessagesRead(actor: PortalActorContext): Promise<void> {
    const institutionId = scopeOf(actor)
    await latency()
    portalRepository.markAllMessagesRead(institutionId)
  }

  async sendMessage(actor: PortalActorContext, input: PortalSendMessageInput): Promise<PortalMessage> {
    // Sending portal mail is a content action: administrator + submitter
    // (respond-information-request); the viewer persona is read-only.
    const institutionId = gate(actor, 'respond-information-request')
    await latency()
    const created = portalRepository.sendMessage(
      institutionId,
      { subject: input.subject, body: input.body, counterpart: input.topic, relatedRefs: input.relatedRefs },
      actor.actorName,
    )
    notificationRepository.push({
      category: 'system',
      severity: 'info',
      title: `Portal message from ${actor.portal.institutionName}`,
      body: `"${created.subject}" — simulated transmission, no real message was sent (demo notification).`,
      link: '/app/notifications',
    })
    return created
  }

  // Documents (§15) ------------------------------------------------------------------------------
  async listDocuments(actor: PortalActorContext): Promise<PortalDocumentPage> {
    const institutionId = scopeOf(actor)
    await latency()
    return projectDocuments(institutionId)
  }

  async uploadDocument(actor: PortalActorContext, input: PortalDocumentUploadInput): Promise<PortalDocumentPage> {
    const institutionId = gate(actor, 'upload-evidence')
    await latency()
    institutionRepository.addDocument({
      id: `doc-${Date.now().toString(16)}-${Math.floor(Math.random() * 1e6).toString(16)}`,
      institutionId,
      category: input.category,
      title: input.fileName,
      version: '1.0 (demo)',
      uploadedDate: new Date().toISOString().slice(0, 10),
      uploader: `${actor.actorName} — ${PORTAL_LABELS.simulatedUpload}`,
      confidentiality: 'Internal',
    })
    return projectDocuments(institutionId)
  }

  // Organisation users (§15) ------------------------------------------------------------------------
  async listOrganisationUsers(actor: PortalActorContext): Promise<PortalOrganisationUser[]> {
    const institutionId = scopeOf(actor)
    await latency()
    return portalRepository.listUsers(institutionId)
  }

  async addOrganisationUser(actor: PortalActorContext, input: PortalAddUserInput): Promise<PortalOrganisationUser> {
    const institutionId = gate(actor, 'manage-organisation-users')
    await latency()
    return portalRepository.addUser(institutionId, input)
  }

  async setOrganisationUserActive(actor: PortalActorContext, userId: string, active: boolean): Promise<PortalOrganisationUser | undefined> {
    const institutionId = gate(actor, 'manage-organisation-users')
    await latency()
    // Guard: never deactivate your own signed-in demo identity.
    if (!active && userId === actor.actorId) return undefined
    return portalRepository.setUserActive(institutionId, userId, active)
  }

  // Profile (§15) ----------------------------------------------------------------------------------------
  async getProfile(actor: PortalActorContext): Promise<PortalProfilePage> {
    const institutionId = scopeOf(actor)
    await latency()
    const institution = institutionRepository.byId(institutionId)
    const organisation = institution ? toOrganisationProfile(institution) : undefined
    const profile = getRoleProfile(actor.actorRole)
    const roleMap: Record<string, PortalUserRole> = {
      'institution-administrator': 'Administrator',
      'institution-submitter': 'Submitter',
      'institution-viewer': 'Viewer',
    }
    return {
      organisation: organisation ?? {
        institutionId,
        code: actor.portal.institutionCode,
        legalName: actor.portal.institutionName,
        tradingName: actor.portal.institutionName,
        category: '—',
        licenceType: '—',
        licenceStatus: '—',
        licenceNumber: '—',
        registrationNumber: '—',
        region: '—',
        country: '—',
        incorporatedOn: '—',
        licencedOn: '—',
        commencedOn: '—',
        registeredAddress: '—',
        website: '—',
        officialContact: { name: '—', email: '—', phone: '—' },
        regulatoryLiaison: { name: '—', email: '—', phone: '—' },
        supervisoryTeam: { department: '—', teamName: '—', leadSupervisorName: '—' },
        branchCount: 0,
      },
      preferences: portalRepository.getPreferences(institutionId, actor.portal.institutionName),
      signedInUser: {
        fullName: actor.actorName,
        email: `${actor.actorName.toLowerCase().replace(/\s+/g, '.')}@${actor.portal.institutionCode.toLowerCase().replace(/[^a-z]/g, '')}.demo`,
        jobTitle: 'Institution portal user (demo)',
        role: roleMap[actor.actorRole] ?? 'Viewer',
      },
      restrictedAreas: [...profile.restrictedAreas],
    }
  }

  async getOrganisation(actor: PortalActorContext): Promise<PortalOrganisationProfile | undefined> {
    const institutionId = scopeOf(actor)
    await latency()
    const institution = institutionRepository.byId(institutionId)
    return institution ? toOrganisationProfile(institution) : undefined
  }

  async savePreferences(actor: PortalActorContext, patch: Partial<PortalPreferences>): Promise<PortalPreferences> {
    const institutionId = gate(actor, 'manage-organisation-profile')
    await latency()
    return portalRepository.savePreferences(institutionId, patch)
  }
}

/** Institution-facing profile projection — internal supervisory ratings,
 *  risk scores, watchlist flags and supervisory notes are NEVER included
 *  (Spec §11.4). */
function toOrganisationProfile(i: NonNullable<ReturnType<typeof institutionRepository.byId>>): PortalOrganisationProfile {
  return {
    institutionId: i.id,
    code: i.code,
    legalName: i.legalName,
    tradingName: i.tradingName,
    category: i.category,
    licenceType: i.licenceType,
    licenceStatus: i.licenceStatus,
    licenceNumber: i.licenceNumber,
    registrationNumber: i.registrationNumber,
    region: i.region,
    country: i.country,
    incorporatedOn: i.dates.incorporation,
    licencedOn: i.dates.licenceIssue,
    commencedOn: i.dates.commencement,
    registeredAddress: i.registeredAddress,
    website: i.website,
    officialContact: { ...i.officialContact },
    regulatoryLiaison: { ...i.regulatoryLiaison },
    supervisoryTeam: {
      department: i.supervisory.department,
      teamName: i.supervisory.teamName,
      leadSupervisorName: i.supervisory.leadSupervisorName,
    },
    branchCount: i.branchCount,
  }
}

function projectDocuments(institutionId: string): PortalDocumentPage {
  const all = institutionRepository.documents(institutionId)
  // Confidentiality-suppressed content stays suppressed: Restricted-class
  // regulator documents are withheld, and the count is reported honestly.
  const visible = all.filter((d) => d.confidentiality !== 'Restricted')
  return {
    documents: visible
      .map((d) => ({
        id: d.id,
        title: d.title,
        category: d.category,
        version: d.version,
        uploadedDate: d.uploadedDate,
        uploader: d.uploader,
        confidentiality: d.confidentiality,
      }))
      .sort((a, b) => b.uploadedDate.localeCompare(a.uploadedDate)),
    suppressedRestrictedCount: all.length - visible.length,
  }
}

export const portalService: PortalService = USE_LIVE_API
  ? createApiPortalService(new MockPortalService())
  : new MockPortalService()

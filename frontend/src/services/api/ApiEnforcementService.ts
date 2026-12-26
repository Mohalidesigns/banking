import { z } from 'zod'
import { apiFetch, ApiRequestError } from '@/services/api/apiClient'
import type {
  DirectiveQuery,
  EnforcementCaseQuery,
  EnforcementService,
  ResponseInput,
  SanctionQuery,
} from '@/services/contracts/EnforcementService'
import type { ActorContext, RiskRating } from '@/types/common'
import type {
  DirectiveStatus,
  DirectiveType,
  EnforcementCaseDetail,
  EnforcementCaseStage,
  EnforcementMonitoringEntry,
  EnforcementReviewDecision,
  EnforcementReviewStage,
  IssueDirectiveInput,
  OpenEnforcementCaseInput,
  ProposeSanctionInput,
  SanctionPenalty,
  SanctionStatus,
  SanctionType,
  SupervisoryDirective,
} from '@/types/enforcement'
import type { EnforcementCaseStatus } from '@/types/supervision'

const EnforcementCaseDtoSchema = z.object({
  id: z.string(),
  createdAt: z.string().nullable().optional(),
  updatedAt: z.string().nullable().optional(),
  reference: z.string(),
  institutionId: z.string(),
  institutionName: z.string().nullable().optional(),
  title: z.string(),
  severity: z.string(),
  status: z.string(),
  leadOfficerName: z.string().nullable().optional(),
  linkedDirectiveRef: z.string().nullable().optional(),
  linkedFindingRef: z.string().nullable().optional(),
  summary: z.string().nullable().optional(),
})

const DirectiveDtoSchema = z.object({
  id: z.string(),
  createdAt: z.string().nullable().optional(),
  updatedAt: z.string().nullable().optional(),
  reference: z.string(),
  institutionId: z.string(),
  institutionName: z.string().nullable().optional(),
  title: z.string(),
  directiveType: z.string(),
  status: z.string(),
  severity: z.string(),
  summary: z.string().nullable().optional(),
  citations: z.string().nullable().optional(),
  requiredActions: z.string().nullable().optional(),
  issueDate: z.string().nullable().optional(),
  responseDeadline: z.string().nullable().optional(),
  issuedByName: z.string().nullable().optional(),
  acknowledgedAt: z.string().nullable().optional(),
  acknowledgedByName: z.string().nullable().optional(),
  institutionRespPosition: z.string().nullable().optional(),
  institutionRespText: z.string().nullable().optional(),
  respondedAt: z.string().nullable().optional(),
})

const SanctionPenaltyDtoSchema = z.object({
  id: z.string(),
  createdAt: z.string().nullable().optional(),
  updatedAt: z.string().nullable().optional(),
  reference: z.string(),
  institutionId: z.string(),
  institutionName: z.string().nullable().optional(),
  category: z.string(),
  title: z.string(),
  amountNgn: z.number().nullable().optional(),
  status: z.string(),
  rationale: z.string().nullable().optional(),
  imposedAt: z.string().nullable().optional(),
  imposedByName: z.string().nullable().optional(),
  appealNote: z.string().nullable().optional(),
  liftedAt: z.string().nullable().optional(),
})

function normalizeRisk(val: string): RiskRating {
  if (val === 'Low' || val === 'Medium' || val === 'High' || val === 'Critical') return val
  return 'Medium'
}

function normalizeCaseStatus(status: string): EnforcementCaseStatus {
  if (
    status === 'Open' ||
    status === 'Under Investigation' ||
    status === 'Sanction Imposed' ||
    status === 'Closed'
  ) {
    return status
  }
  if (status === 'Investigation' || status === 'Under Review') return 'Under Investigation'
  if (status === 'Action Taken' || status === 'Monitoring') return 'Sanction Imposed'
  return 'Open'
}

function normalizeCaseStage(status: string): EnforcementCaseStage {
  if (status === 'Closed') return 'Closed'
  if (status === 'Monitoring') return 'Monitoring'
  if (status === 'Action Taken') return 'Measure Issued'
  if (status === 'Under Approval') return 'Authorised Approval'
  if (status === 'Under Review' || status === 'Investigation') return 'Legal Review'
  return 'Draft'
}

function normalizeDirectiveType(val: string): DirectiveType {
  if (
    val === 'Corrective' ||
    val === 'Liquidity Buffer' ||
    val === 'Capital Restoration' ||
    val === 'Information Request' ||
    val === 'Restriction'
  ) {
    return val
  }
  return 'Corrective'
}

function normalizeDirectiveStatus(val: string): DirectiveStatus {
  if (
    val === 'Draft' ||
    val === 'Under Approval' ||
    val === 'Issued' ||
    val === 'Acknowledged' ||
    val === 'Complied' ||
    val === 'Escalated' ||
    val === 'Closed'
  ) {
    return val
  }
  if (val === 'Responded') return 'Acknowledged'
  return 'Draft'
}

function normalizeSanctionType(val: string): SanctionType {
  if (
    val === 'Monetary Penalty' ||
    val === 'Licence Suspension' ||
    val === 'Licence Revocation' ||
    val === 'Restriction of Activities' ||
    val === 'Management Disqualification' ||
    val === 'Public Reprimand'
  ) {
    return val
  }
  return 'Monetary Penalty'
}

function normalizeSanctionStatus(val: string): SanctionStatus {
  if (
    val === 'Proposed' ||
    val === 'Under Legal Review' ||
    val === 'Approved' ||
    val === 'Imposed' ||
    val === 'Under Appeal' ||
    val === 'Settled' ||
    val === 'Lifted' ||
    val === 'Closed'
  ) {
    return val
  }
  if (val === 'Appealed') return 'Under Appeal'
  return 'Proposed'
}

export function mapEnforcementCaseDto(raw: unknown): EnforcementCaseDetail {
  const dto = EnforcementCaseDtoSchema.parse(raw)
  const severity = normalizeRisk(dto.severity)
  return {
    id: dto.id,
    reference: dto.reference,
    institutionId: dto.institutionId,
    title: dto.title,
    status: normalizeCaseStatus(dto.status),
    openedDate: dto.createdAt?.slice(0, 10) ?? new Date().toISOString().slice(0, 10),
    officerName: dto.leadOfficerName ?? 'Enforcement Officer',
    summary: dto.summary ?? '',
    measureType: 'Corrective Directive',
    severity,
    stage: normalizeCaseStage(dto.status),
    findingRefs: dto.linkedFindingRef ? [dto.linkedFindingRef] : [],
    findingIds: [],
    alertRefs: [],
    directiveRefs: dto.linkedDirectiveRef ? [dto.linkedDirectiveRef] : [],
    sanctionRefs: [],
    capRefs: [],
    basis: [],
    proposedMeasure: {
      measureType: 'Corrective Directive',
      severity,
      proposedAction: dto.summary ?? dto.title,
      evidenceRefs: [],
    },
    reviews: [],
    responses: [],
    monitoring: [],
    auditTrail: [],
  }
}

export function mapDirectiveDto(raw: unknown): SupervisoryDirective {
  const dto = DirectiveDtoSchema.parse(raw)
  const citations = (dto.citations ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  const requiredActions = (dto.requiredActions ?? '')
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((label, idx) => ({
      id: `act-${dto.id}-${idx}`,
      label,
      deadline: dto.responseDeadline ?? new Date().toISOString().slice(0, 10),
      done: dto.status === 'Complied' || dto.status === 'Closed',
    }))

  const responses: SupervisoryDirective['responses'] = dto.institutionRespText
    ? [
        {
          id: `resp-${dto.id}`,
          at: dto.respondedAt ?? dto.updatedAt ?? new Date().toISOString(),
          respondedByName: dto.acknowledgedByName ?? 'Institution Officer',
          respondedByOrg: dto.institutionName ?? dto.institutionId,
          position:
            dto.institutionRespPosition === 'Partially Accepted' ||
            dto.institutionRespPosition === 'Disputed'
              ? dto.institutionRespPosition
              : 'Accepted',
          responseText: dto.institutionRespText,
        },
      ]
    : []

  return {
    id: dto.id,
    reference: dto.reference,
    institutionId: dto.institutionId,
    title: dto.title,
    type: normalizeDirectiveType(dto.directiveType),
    status: normalizeDirectiveStatus(dto.status),
    findingRefs: [],
    capRefs: [],
    citations,
    issuerName: dto.issuedByName ?? 'Banking Supervision',
    issuedDate: dto.issueDate ?? undefined,
    responseDeadline: dto.responseDeadline ?? undefined,
    directiveText: dto.summary ?? dto.title,
    requiredActions,
    responses,
    extensions: [],
    monitoring: [],
    auditTrail: [],
  }
}

export function mapSanctionDto(raw: unknown): SanctionPenalty {
  const dto = SanctionPenaltyDtoSchema.parse(raw)
  return {
    id: dto.id,
    reference: dto.reference,
    institutionId: dto.institutionId,
    type: normalizeSanctionType(dto.category),
    status: normalizeSanctionStatus(dto.status),
    severity: 'High',
    amountMM:
      dto.amountNgn !== null && dto.amountNgn !== undefined
        ? (dto.amountNgn / 1_000_000).toFixed(2)
        : undefined,
    proposedDate: dto.createdAt?.slice(0, 10) ?? new Date().toISOString().slice(0, 10),
    imposedDate: dto.imposedAt?.slice(0, 10) ?? undefined,
    decidedByName: dto.imposedByName ?? undefined,
    officerName: dto.imposedByName ?? 'Legal & Enforcement',
    summary: dto.rationale ?? dto.title,
    citations: [],
    reviews: [],
    auditTrail: [],
  }
}

export class ApiEnforcementService implements EnforcementService {
  async listCases(query: EnforcementCaseQuery = {}): Promise<EnforcementCaseDetail[]> {
    const raw = await apiFetch<unknown[]>('/api/v1/enforcement/cases')
    let rows = raw.map(mapEnforcementCaseDto)
    if (query.institutionId) rows = rows.filter((c) => c.institutionId === query.institutionId)
    if (query.status) rows = rows.filter((c) => c.status === query.status)
    if (query.severity) rows = rows.filter((c) => c.severity === query.severity)
    if (query.search?.trim()) {
      const needle = query.search.trim().toLowerCase()
      rows = rows.filter((c) =>
        `${c.reference} ${c.title} ${c.officerName}`.toLowerCase().includes(needle),
      )
    }
    return rows
  }

  async getCase(idOrRef: string): Promise<EnforcementCaseDetail | undefined> {
    const all = await this.listCases()
    return all.find((c) => c.id === idOrRef || c.reference === idOrRef)
  }

  async openCase(input: OpenEnforcementCaseInput, _actor: ActorContext): Promise<EnforcementCaseDetail> {
    const raw = await apiFetch<unknown>('/api/v1/enforcement/cases', {
      method: 'POST',
      body: JSON.stringify({
        institutionId: input.institutionId,
        title: input.title,
        severity: input.severity,
        summary: input.summary,
        linkedFindingRef: input.findingRefs[0] ?? null,
      }),
    })
    return mapEnforcementCaseDto(raw)
  }

  async reviewCase(
    idOrRef: string,
    _stage: EnforcementReviewStage,
    decision: EnforcementReviewDecision,
    _comment: string | undefined,
    _actor: ActorContext,
  ): Promise<EnforcementCaseDetail | undefined> {
    const status =
      decision === 'Approved' ? 'Action Taken' : decision === 'Cleared' ? 'Under Approval' : 'Under Review'
    const raw = await apiFetch<unknown>(
      `/api/v1/enforcement/cases/${encodeURIComponent(idOrRef)}/status`,
      {
        method: 'POST',
        body: JSON.stringify({ status }),
      },
    )
    return mapEnforcementCaseDto(raw)
  }

  async addCaseResponse(
    _idOrRef: string,
    _input: ResponseInput,
    _actor: ActorContext,
  ): Promise<EnforcementCaseDetail | undefined> {
    throw new Error('Case-level institution responses are recorded on linked directives in the live API.')
  }

  async addCaseMonitoring(
    idOrRef: string,
    _note: string,
    _assessment: EnforcementMonitoringEntry['assessment'],
    _actor: ActorContext,
  ): Promise<EnforcementCaseDetail | undefined> {
    const raw = await apiFetch<unknown>(
      `/api/v1/enforcement/cases/${encodeURIComponent(idOrRef)}/status`,
      {
        method: 'POST',
        body: JSON.stringify({ status: 'Monitoring' }),
      },
    )
    return mapEnforcementCaseDto(raw)
  }

  async requestCaseClosure(idOrRef: string, _actor: ActorContext): Promise<EnforcementCaseDetail | undefined> {
    const raw = await apiFetch<unknown>(
      `/api/v1/enforcement/cases/${encodeURIComponent(idOrRef)}/status`,
      {
        method: 'POST',
        body: JSON.stringify({ status: 'Under Approval' }),
      },
    )
    return mapEnforcementCaseDto(raw)
  }

  async closeCase(
    idOrRef: string,
    closed: boolean,
    _rationale: string,
    _actor: ActorContext,
  ): Promise<EnforcementCaseDetail | undefined> {
    const raw = await apiFetch<unknown>(
      `/api/v1/enforcement/cases/${encodeURIComponent(idOrRef)}/status`,
      {
        method: 'POST',
        body: JSON.stringify({ status: closed ? 'Closed' : 'Monitoring' }),
      },
    )
    return mapEnforcementCaseDto(raw)
  }

  async listDirectives(query: DirectiveQuery = {}): Promise<SupervisoryDirective[]> {
    const raw = await apiFetch<unknown[]>('/api/v1/enforcement/directives')
    let rows = raw.map(mapDirectiveDto)
    if (query.institutionId) rows = rows.filter((d) => d.institutionId === query.institutionId)
    if (query.status) rows = rows.filter((d) => d.status === query.status)
    if (query.type) rows = rows.filter((d) => d.type === query.type)
    if (query.search?.trim()) {
      const needle = query.search.trim().toLowerCase()
      rows = rows.filter((d) => `${d.reference} ${d.title}`.toLowerCase().includes(needle))
    }
    return rows
  }

  async getDirective(idOrRef: string): Promise<SupervisoryDirective | undefined> {
    try {
      const raw = await apiFetch<unknown>(
        `/api/v1/enforcement/directives/${encodeURIComponent(idOrRef)}`,
      )
      return mapDirectiveDto(raw)
    } catch (err) {
      if (err instanceof ApiRequestError && (err.status === 404 || err.status === 400)) {
        const all = await this.listDirectives()
        return all.find((d) => d.id === idOrRef || d.reference === idOrRef)
      }
      throw err
    }
  }

  async issueDirective(
    input: IssueDirectiveInput & { severity?: RiskRating },
    _actor: ActorContext,
  ): Promise<SupervisoryDirective> {
    const severity =
      input.severity ??
      (input.type === 'Restriction' || input.type === 'Capital Restoration' ? 'Critical' : 'High')
    const raw = await apiFetch<unknown>('/api/v1/enforcement/directives', {
      method: 'POST',
      body: JSON.stringify({
        institutionId: input.institutionId,
        title: input.title,
        directiveType: input.type,
        severity,
        summary: input.directiveText,
        citations: input.citations.join(', ') || 'Supervisory Mandate',
        requiredActions: input.requiredActions.map((a) => a.label).join('; ') || input.title,
        responseDeadline: input.responseDeadline || null,
      }),
    })
    return mapDirectiveDto(raw)
  }

  async respondDirective(
    idOrRef: string,
    input: ResponseInput,
    _actor: ActorContext,
  ): Promise<SupervisoryDirective | undefined> {
    const raw = await apiFetch<unknown>(
      `/api/v1/enforcement/directives/${encodeURIComponent(idOrRef)}/respond`,
      {
        method: 'POST',
        body: JSON.stringify({
          position: input.position,
          statement: input.responseText,
        }),
      },
    )
    return mapDirectiveDto(raw)
  }

  async requestDirectiveExtension(
    _idOrRef: string,
    _input: { newDeadline: string; reason: string },
    _actor: ActorContext,
  ): Promise<SupervisoryDirective | undefined> {
    throw new Error('Directive extension requests are not yet supported by the live API.')
  }

  async decideDirectiveExtension(
    _idOrRef: string,
    _requestId: string,
    _approve: boolean,
    _note: string | undefined,
    _actor: ActorContext,
  ): Promise<SupervisoryDirective | undefined> {
    throw new Error('Directive extension decisions are not yet supported by the live API.')
  }

  async toggleDirectiveAction(
    _idOrRef: string,
    _actionId: string,
    _actor: ActorContext,
  ): Promise<SupervisoryDirective | undefined> {
    throw new Error('Toggling individual directive actions is not yet supported by the live API.')
  }

  async monitorDirective(
    _idOrRef: string,
    _note: string,
    _assessment: EnforcementMonitoringEntry['assessment'],
    _actor: ActorContext,
  ): Promise<SupervisoryDirective | undefined> {
    throw new Error('Directive monitoring notes are not yet supported by the live API.')
  }

  async closeDirective(
    _idOrRef: string,
    _closed: boolean,
    _rationale: string,
    _actor: ActorContext,
  ): Promise<SupervisoryDirective | undefined> {
    throw new Error('Closing directives directly is not yet supported by the live API.')
  }

  async listSanctions(query: SanctionQuery = {}): Promise<SanctionPenalty[]> {
    const raw = await apiFetch<unknown[]>('/api/v1/enforcement/sanctions')
    let rows = raw.map(mapSanctionDto)
    if (query.institutionId) rows = rows.filter((s) => s.institutionId === query.institutionId)
    if (query.status) rows = rows.filter((s) => s.status === query.status)
    if (query.type) rows = rows.filter((s) => s.type === query.type)
    if (query.search?.trim()) {
      const needle = query.search.trim().toLowerCase()
      rows = rows.filter((s) => `${s.reference} ${s.summary}`.toLowerCase().includes(needle))
    }
    return rows
  }

  async getSanction(idOrRef: string): Promise<SanctionPenalty | undefined> {
    const all = await this.listSanctions()
    return all.find((s) => s.id === idOrRef || s.reference === idOrRef)
  }

  async proposeSanction(input: ProposeSanctionInput, _actor: ActorContext): Promise<SanctionPenalty> {
    const amountNgn = input.amountMM ? Number(input.amountMM) * 1_000_000 : 1_000_000
    const raw = await apiFetch<unknown>('/api/v1/enforcement/sanctions', {
      method: 'POST',
      body: JSON.stringify({
        institutionId: input.institutionId,
        category: input.type,
        title: input.summary.slice(0, 120),
        amountNgn,
        rationale: input.summary,
      }),
    })
    return mapSanctionDto(raw)
  }

  async reviewSanction(
    _idOrRef: string,
    _decision: EnforcementReviewDecision,
    _comment: string | undefined,
    _actor: ActorContext,
  ): Promise<SanctionPenalty | undefined> {
    throw new Error('Sanction review transitions directly via impose in the live API.')
  }

  async imposeSanction(idOrRef: string, _actor: ActorContext): Promise<SanctionPenalty | undefined> {
    const raw = await apiFetch<unknown>(
      `/api/v1/enforcement/sanctions/${encodeURIComponent(idOrRef)}/impose`,
      { method: 'POST' },
    )
    return mapSanctionDto(raw)
  }

  async recordSanctionAppeal(
    idOrRef: string,
    note: string,
    _actor: ActorContext,
  ): Promise<SanctionPenalty | undefined> {
    const raw = await apiFetch<unknown>(
      `/api/v1/enforcement/sanctions/${encodeURIComponent(idOrRef)}/appeal`,
      {
        method: 'POST',
        body: JSON.stringify({ note }),
      },
    )
    return mapSanctionDto(raw)
  }

  async liftSanction(
    idOrRef: string,
    _rationale: string,
    _actor: ActorContext,
  ): Promise<SanctionPenalty | undefined> {
    const raw = await apiFetch<unknown>(
      `/api/v1/enforcement/sanctions/${encodeURIComponent(idOrRef)}/lift`,
      { method: 'POST' },
    )
    return mapSanctionDto(raw)
  }
}

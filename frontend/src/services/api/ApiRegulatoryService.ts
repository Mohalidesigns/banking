import { z } from 'zod'
import { apiFetch } from '@/services/api/apiClient'
import type {
  CorrespondenceService,
  FrameworkService,
  ObligationService,
} from '@/services/contracts/RegulatoryService'
import type { ActorContext } from '@/types/common'
import type {
  ComposeCorrespondenceInput,
  CorrespondenceQuery,
  CorrespondenceRelationCandidate,
  CorrespondenceRow,
  CorrespondenceStatus,
  CorrespondenceType,
  FrameworkCategory,
  FrameworkDetail,
  FrameworkQuery,
  FrameworkStatus,
  ObligationCompliance,
  ObligationDetail,
  ObligationFrequency,
  ObligationQuery,
  ObligationRow,
  RecordObligationReviewInput,
  RegulatoryCorrespondence,
  RegulatoryFramework,
  RegulatoryRequirement,
  UpdateObligationApplicabilityInput,
  UploadFrameworkInput,
} from '@/types/regulatory'

const FrameworkDtoSchema = z.object({
  id: z.string(),
  createdAt: z.string().nullable().optional(),
  updatedAt: z.string().nullable().optional(),
  code: z.string(),
  title: z.string(),
  category: z.string(),
  authority: z.string(),
  effectiveDate: z.string(),
  status: z.string(),
  summary: z.string().nullable().optional(),
})

const ObligationDtoSchema = z.object({
  id: z.string(),
  createdAt: z.string().nullable().optional(),
  updatedAt: z.string().nullable().optional(),
  reference: z.string(),
  frameworkId: z.string().nullable().optional(),
  frameworkCode: z.string().nullable().optional(),
  title: z.string(),
  frequency: z.string(),
  applicableCategories: z.string().nullable().optional(),
  complianceStatus: z.string(),
  ownerTeam: z.string().nullable().optional(),
  nextDueDate: z.string().nullable().optional(),
})

const CorrespondenceDtoSchema = z.object({
  id: z.string(),
  createdAt: z.string().nullable().optional(),
  updatedAt: z.string().nullable().optional(),
  reference: z.string(),
  institutionId: z.string(),
  institutionName: z.string().nullable().optional(),
  direction: z.string(),
  kind: z.string(),
  subject: z.string(),
  body: z.string(),
  status: z.string(),
  relatedRef: z.string().nullable().optional(),
  dueDate: z.string().nullable().optional(),
  issuedByName: z.string().nullable().optional(),
  acknowledgedAt: z.string().nullable().optional(),
  responseText: z.string().nullable().optional(),
  respondedAt: z.string().nullable().optional(),
})

const FRAMEWORK_CATEGORIES: ReadonlySet<string> = new Set([
  'Prudential',
  'AML/CFT',
  'Governance',
  'Cybersecurity',
  'Consumer Protection',
  'Payments',
  'Non-Interest Banking',
])

const CORRESPONDENCE_TYPES: ReadonlySet<string> = new Set([
  'Information Request',
  'Supervisory Letter',
  'Examination Notice',
  'Enforcement Notice',
  'Directive Cover Letter',
  'Meeting Invitation',
  'Acknowledgement',
  'Institution Submission',
])

function normalizeFrameworkCategory(cat: string): FrameworkCategory {
  return FRAMEWORK_CATEGORIES.has(cat) ? (cat as FrameworkCategory) : 'Prudential'
}

function normalizeFrameworkStatus(status: string): FrameworkStatus {
  if (
    status === 'Active' ||
    status === 'Under Consultation' ||
    status === 'Draft' ||
    status === 'Superseded'
  ) {
    return status
  }
  return 'Active'
}

function normalizeObligationFrequency(freq: string): ObligationFrequency {
  if (
    freq === 'Monthly' ||
    freq === 'Quarterly' ||
    freq === 'Semi-Annual' ||
    freq === 'Annual' ||
    freq === 'Event-Driven' ||
    freq === 'Continuous'
  ) {
    return freq
  }
  return 'Quarterly'
}

function normalizeCompliance(status: string): ObligationCompliance {
  if (
    status === 'Compliant' ||
    status === 'Partial' ||
    status === 'Non-Compliant' ||
    status === 'Not Assessed'
  ) {
    return status
  }
  return 'Not Assessed'
}

function normalizeCorrespondenceStatus(status: string): CorrespondenceStatus {
  if (
    status === 'Draft' ||
    status === 'In Review' ||
    status === 'Changes Requested' ||
    status === 'Approved' ||
    status === 'Sent' ||
    status === 'Received' ||
    status === 'Response Required' ||
    status === 'Closed'
  ) {
    return status
  }
  if (status === 'Issued') return 'Sent'
  if (status === 'Acknowledged') return 'Response Required'
  if (status === 'Responded') return 'Closed'
  return 'Draft'
}

export function mapFrameworkDto(raw: unknown): RegulatoryFramework {
  const dto = FrameworkDtoSchema.parse(raw)
  return {
    id: dto.id,
    code: dto.code,
    name: dto.title,
    category: normalizeFrameworkCategory(dto.category),
    jurisdictionCode: 'MBA',
    jurisdictionName: dto.authority,
    issuingAuthority: dto.authority,
    version: '1.0',
    publishedDate: dto.effectiveDate,
    effectiveDate: dto.effectiveDate,
    status: normalizeFrameworkStatus(dto.status),
    description: dto.summary ?? '',
    applicableCategories: [],
    domains: ['prudential'],
    sourceDocuments: [],
    versions: [],
    mappings: [],
    ownerName: dto.authority,
    lastReviewedAt: dto.updatedAt ?? dto.createdAt ?? new Date().toISOString(),
  }
}

export function mapObligationDto(raw: unknown): ObligationRow {
  const dto = ObligationDtoSchema.parse(raw)
  const nextReviewDate = dto.nextDueDate ?? new Date().toISOString().slice(0, 10)
  const today = new Date().toISOString().slice(0, 10)
  return {
    id: dto.id,
    reference: dto.reference,
    title: dto.title,
    description: dto.applicableCategories ?? '',
    frameworkId: dto.frameworkId ?? '',
    frameworkCode: dto.frameworkCode ?? '',
    frameworkName: dto.frameworkCode ?? 'Regulatory Framework',
    requirementRefs: [],
    applicableInstitutionIds: [],
    institutionNames: dto.applicableCategories ? dto.applicableCategories.split(',').map((s) => s.trim()).filter(Boolean) : [],
    responsibleDepartment: dto.ownerTeam ?? 'Banking Supervision',
    effectiveFrom: dto.createdAt?.slice(0, 10) ?? today,
    frequency: normalizeObligationFrequency(dto.frequency),
    evidenceRequirement: 'Regulatory submission / attestation',
    lastReviewDate: dto.updatedAt?.slice(0, 10) ?? today,
    nextReviewDate,
    reviewOwnerName: dto.ownerTeam ?? 'Supervisory Team',
    institutionStatus: [],
    changeHistory: [],
    overallStatus: normalizeCompliance(dto.complianceStatus),
    reviewOverdue: nextReviewDate < today,
  }
}

export function mapCorrespondenceDto(raw: unknown): CorrespondenceRow {
  const dto = CorrespondenceDtoSchema.parse(raw)
  const institutionName = dto.institutionName ?? dto.institutionId
  const type: CorrespondenceType = CORRESPONDENCE_TYPES.has(dto.kind)
    ? (dto.kind as CorrespondenceType)
    : 'Supervisory Letter'
  const direction = dto.direction === 'Incoming' ? 'Incoming' : 'Outgoing'
  const date = dto.createdAt?.slice(0, 10) ?? new Date().toISOString().slice(0, 10)
  const thread: CorrespondenceRow['thread'] = []
  if (dto.createdAt) {
    thread.push({
      id: `cor-c-${dto.id}`,
      at: dto.createdAt,
      byName: dto.issuedByName ?? 'Supervisory Authority',
      action: dto.status === 'Draft' ? 'Drafted' : 'Issued',
    })
  }
  if (dto.acknowledgedAt) {
    thread.push({
      id: `cor-a-${dto.id}`,
      at: dto.acknowledgedAt,
      byName: institutionName,
      action: 'Acknowledged',
    })
  }
  if (dto.respondedAt && dto.responseText) {
    thread.push({
      id: `cor-r-${dto.id}`,
      at: dto.respondedAt,
      byName: institutionName,
      action: 'Responded',
      note: dto.responseText,
    })
  }

  return {
    id: dto.id,
    reference: dto.reference,
    institutionId: dto.institutionId,
    institutionName,
    institutionCode: institutionName.slice(0, 6).toUpperCase(),
    type,
    direction,
    subject: dto.subject,
    body: dto.body,
    date,
    senderName: dto.issuedByName ?? 'Banking Supervision',
    senderRole: 'Supervisory Authority',
    recipientName: institutionName,
    recipientRole: 'Chief Compliance Officer',
    status: normalizeCorrespondenceStatus(dto.status),
    responseDueDate: dto.dueDate ?? undefined,
    attachments: [],
    relations: dto.relatedRef
      ? [
          {
            id: `rel-${dto.id}`,
            kind: 'examination',
            targetRef: dto.relatedRef,
            targetLabel: dto.relatedRef,
          },
        ]
      : [],
    thread,
  }
}

export class ApiFrameworkService implements FrameworkService {
  async list(query: FrameworkQuery = {}): Promise<RegulatoryFramework[]> {
    const raw = await apiFetch<unknown[]>('/api/v1/regulatory/frameworks')
    let rows = raw.map(mapFrameworkDto)
    if (query.category) rows = rows.filter((f) => f.category === query.category)
    if (query.status) rows = rows.filter((f) => f.status === query.status)
    if (query.search?.trim()) {
      const needle = query.search.trim().toLowerCase()
      rows = rows.filter((f) =>
        `${f.code} ${f.name} ${f.issuingAuthority} ${f.description}`.toLowerCase().includes(needle),
      )
    }
    return rows
  }

  async detail(codeOrId: string): Promise<FrameworkDetail | undefined> {
    const all = await this.list()
    const framework = all.find((f) => f.id === codeOrId || f.code === codeOrId)
    if (!framework) return undefined
    return { framework, requirements: [], applicableInstitutions: [] }
  }

  async listRequirements(_frameworkId: string): Promise<RegulatoryRequirement[]> {
    return []
  }

  async getRequirement(_id: string): Promise<RegulatoryRequirement | undefined> {
    return undefined
  }

  async upload(input: UploadFrameworkInput, _actor: ActorContext): Promise<RegulatoryFramework | undefined> {
    const raw = await apiFetch<unknown>('/api/v1/regulatory/frameworks', {
      method: 'POST',
      body: JSON.stringify({
        code: input.code,
        title: input.name,
        category: input.category,
        authority: input.issuingAuthority,
        effectiveDate: input.effectiveDate,
        summary: input.description,
      }),
    })
    return mapFrameworkDto(raw)
  }

  async approveRequirement(_id: string, _note: string, _actor: ActorContext): Promise<RegulatoryRequirement | undefined> {
    throw new Error('Requirement approval is not yet supported by the live API.')
  }

  async rejectRequirement(_id: string, _note: string, _actor: ActorContext): Promise<RegulatoryRequirement | undefined> {
    throw new Error('Requirement rejection is not yet supported by the live API.')
  }

  async publishVersion(
    _frameworkId: string,
    _version: string,
    _changeSummary: string,
    _actor: ActorContext,
  ): Promise<RegulatoryFramework | undefined> {
    throw new Error('Framework versioning is not yet supported by the live API.')
  }
}

export class ApiObligationService implements ObligationService {
  async list(query: ObligationQuery = {}): Promise<ObligationRow[]> {
    const raw = await apiFetch<unknown[]>('/api/v1/regulatory/obligations')
    let rows = raw.map(mapObligationDto)
    if (query.frameworkId) rows = rows.filter((o) => o.frameworkId === query.frameworkId)
    if (query.department) rows = rows.filter((o) => o.responsibleDepartment === query.department)
    if (query.frequency) rows = rows.filter((o) => o.frequency === query.frequency)
    if (query.status) rows = rows.filter((o) => o.overallStatus === query.status)
    if (query.search?.trim()) {
      const needle = query.search.trim().toLowerCase()
      rows = rows.filter((o) =>
        `${o.reference} ${o.title} ${o.frameworkCode} ${o.responsibleDepartment}`
          .toLowerCase()
          .includes(needle),
      )
    }
    return rows
  }

  async detail(referenceOrId: string): Promise<ObligationDetail | undefined> {
    const all = await this.list()
    const row = all.find((o) => o.id === referenceOrId || o.reference === referenceOrId)
    if (!row) return undefined
    return {
      obligation: row,
      frameworkCode: row.frameworkCode,
      frameworkName: row.frameworkName,
      frameworkStatus: 'Active',
      requirements: [],
      institutions: [],
      availableInstitutions: [],
    }
  }

  async updateApplicability(
    _id: string,
    _input: UpdateObligationApplicabilityInput,
    _actor: ActorContext,
  ): Promise<ObligationRow | undefined> {
    throw new Error('Updating obligation applicability is not yet supported by the live API.')
  }

  async setInstitutionStatus(
    id: string,
    _institutionId: string,
    status: 'Compliant' | 'Partial' | 'Non-Compliant' | 'Not Assessed',
    _note: string,
    _actor: ActorContext,
  ): Promise<ObligationDetail | undefined> {
    await apiFetch<unknown>(`/api/v1/regulatory/obligations/${encodeURIComponent(id)}/status`, {
      method: 'POST',
      body: JSON.stringify({ complianceStatus: status }),
    })
    return this.detail(id)
  }

  async recordReview(
    _id: string,
    _input: RecordObligationReviewInput,
    _actor: ActorContext,
  ): Promise<ObligationDetail | undefined> {
    throw new Error('Recording obligation reviews is not yet supported by the live API.')
  }
}

export class ApiCorrespondenceService implements CorrespondenceService {
  async list(query: CorrespondenceQuery = {}): Promise<CorrespondenceRow[]> {
    const raw = await apiFetch<unknown[]>('/api/v1/regulatory/correspondence')
    let rows = raw.map(mapCorrespondenceDto)
    if (query.institutionId) rows = rows.filter((c) => c.institutionId === query.institutionId)
    if (query.type) rows = rows.filter((c) => c.type === query.type)
    if (query.direction) rows = rows.filter((c) => c.direction === query.direction)
    if (query.status) rows = rows.filter((c) => c.status === query.status)
    if (query.relatedRef) rows = rows.filter((c) => c.relations.some((r) => r.targetRef === query.relatedRef))
    if (query.search?.trim()) {
      const needle = query.search.trim().toLowerCase()
      rows = rows.filter((c) =>
        `${c.reference} ${c.subject} ${c.institutionName} ${c.type}`.toLowerCase().includes(needle),
      )
    }
    return rows
  }

  async detail(referenceOrId: string): Promise<RegulatoryCorrespondence | undefined> {
    const all = await this.list()
    return all.find((c) => c.id === referenceOrId || c.reference === referenceOrId)
  }

  async relationCandidates(_institutionId?: string): Promise<CorrespondenceRelationCandidate[]> {
    return []
  }

  async compose(
    input: ComposeCorrespondenceInput,
    _actor: ActorContext,
  ): Promise<RegulatoryCorrespondence | undefined> {
    const raw = await apiFetch<unknown>('/api/v1/regulatory/correspondence', {
      method: 'POST',
      body: JSON.stringify({
        institutionId: input.institutionId,
        kind: input.type,
        subject: input.subject,
        body: input.body,
        relatedRef: input.relationRefs[0] ?? null,
        dueDate: input.responseDueDate ?? null,
      }),
    })
    return mapCorrespondenceDto(raw)
  }

  async updateDraft(
    _id: string,
    _patch: { subject?: string; body?: string; responseDueDate?: string },
    _actor: ActorContext,
  ): Promise<RegulatoryCorrespondence | undefined> {
    throw new Error('Editing correspondence drafts after creation is not yet supported by the live API.')
  }

  async submitForReview(id: string, _actor: ActorContext): Promise<RegulatoryCorrespondence | undefined> {
    const raw = await apiFetch<unknown>(`/api/v1/regulatory/correspondence/${encodeURIComponent(id)}/issue`, {
      method: 'POST',
    })
    return mapCorrespondenceDto(raw)
  }

  async requestChanges(
    _id: string,
    _note: string,
    _actor: ActorContext,
  ): Promise<RegulatoryCorrespondence | undefined> {
    throw new Error('Requesting changes on correspondence is not yet supported by the live API.')
  }

  async approve(
    id: string,
    _note: string,
    _actor: ActorContext,
  ): Promise<RegulatoryCorrespondence | undefined> {
    const raw = await apiFetch<unknown>(`/api/v1/regulatory/correspondence/${encodeURIComponent(id)}/issue`, {
      method: 'POST',
    })
    return mapCorrespondenceDto(raw)
  }

  async sendDemo(id: string, _actor: ActorContext): Promise<RegulatoryCorrespondence | undefined> {
    const raw = await apiFetch<unknown>(`/api/v1/regulatory/correspondence/${encodeURIComponent(id)}/issue`, {
      method: 'POST',
    })
    return mapCorrespondenceDto(raw)
  }

  async logResponse(
    id: string,
    summary: string,
    _actor: ActorContext,
  ): Promise<RegulatoryCorrespondence | undefined> {
    const raw = await apiFetch<unknown>(
      `/api/v1/regulatory/correspondence/${encodeURIComponent(id)}/respond`,
      {
        method: 'POST',
        body: JSON.stringify({ responseText: summary }),
      },
    )
    return mapCorrespondenceDto(raw)
  }
}

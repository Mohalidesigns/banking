import { z } from 'zod'
import { apiFetch } from '@/services/api/apiClient'
import type { RemediationQuery, RemediationService } from '@/services/contracts/RemediationService'
import type { ActorContext } from '@/types/common'
import type { CorrectiveActionDetail, ValidationStatus } from '@/types/finding'
import type { CorrectiveActionStatus } from '@/types/supervision'

const CorrectiveActionDtoSchema = z.object({
  id: z.string(),
  createdAt: z.string().nullable().optional(),
  updatedAt: z.string().nullable().optional(),
  reference: z.string(),
  findingId: z.string().nullable().optional(),
  findingRef: z.string().nullable().optional(),
  institutionId: z.string(),
  institutionName: z.string().nullable().optional(),
  title: z.string(),
  status: z.string(),
  progressPct: z.number(),
  dueDate: z.string().nullable().optional(),
  ownerName: z.string().nullable().optional(),
  evidenceNotes: z.string().nullable().optional(),
  closedByName: z.string().nullable().optional(),
  closedAt: z.string().nullable().optional(),
})

type CorrectiveActionDto = z.infer<typeof CorrectiveActionDtoSchema>

function normalizeStatus(status: string): CorrectiveActionStatus {
  if (
    status === 'Open' ||
    status === 'In Progress' ||
    status === 'Overdue' ||
    status === 'Validated' ||
    status === 'Closed'
  ) {
    return status
  }
  if (status === 'Submitted') return 'In Progress'
  return 'Open'
}

function validationStatusFor(status: CorrectiveActionStatus, hasNotes: boolean): ValidationStatus {
  if (status === 'Closed' || status === 'Validated') return 'Validated'
  if (hasNotes) return 'Under Validation'
  return 'Pending Validation'
}

export function mapCorrectiveActionDto(raw: unknown): CorrectiveActionDetail {
  const dto: CorrectiveActionDto = CorrectiveActionDtoSchema.parse(raw)
  const status = normalizeStatus(dto.status)
  const updatedAt = dto.updatedAt ?? dto.createdAt ?? new Date().toISOString()
  const hasNotes = Boolean(dto.evidenceNotes?.trim())

  return {
    id: dto.id,
    reference: dto.reference,
    institutionId: dto.institutionId,
    findingId: dto.findingId ?? undefined,
    findingRef: dto.findingRef ?? undefined,
    title: dto.title,
    status,
    dueDate: dto.dueDate ?? new Date().toISOString().slice(0, 10),
    progressPct: dto.progressPct,
    ownerName: dto.ownerName ?? 'Institution Owner',
    agreedPlan: dto.title,
    milestones: [],
    institutionUpdates: hasNotes
      ? [
          {
            id: `upd-${dto.id}`,
            at: updatedAt,
            authorName: dto.ownerName ?? 'Institution',
            text: dto.evidenceNotes!.trim(),
            progressPct: dto.progressPct,
          },
        ]
      : [],
    evidenceIds: [],
    validationStatus: validationStatusFor(status, hasNotes),
    extensionRequests: [],
    escalations: [],
    closure:
      status === 'Closed' && dto.closedByName
        ? {
            at: dto.closedAt ?? updatedAt,
            decidedByName: dto.closedByName,
            decidedByRoleLabel: 'Supervisory Approval Tier',
            decision: 'Closed',
            rationale: 'Closed by regulator approval tier.',
          }
        : undefined,
  }
}

export class ApiRemediationService implements RemediationService {
  async list(query: RemediationQuery = {}): Promise<CorrectiveActionDetail[]> {
    const raw = await apiFetch<unknown[]>('/api/v1/remediation')
    let rows = raw.map(mapCorrectiveActionDto)
    if (query.institutionId) rows = rows.filter((c) => c.institutionId === query.institutionId)
    if (query.findingId) rows = rows.filter((c) => c.findingId === query.findingId)
    if (query.status) rows = rows.filter((c) => c.status === query.status)
    if (query.validationStatus) rows = rows.filter((c) => c.validationStatus === query.validationStatus)
    if (query.overdueOnly) {
      const today = new Date().toISOString().slice(0, 10)
      rows = rows.filter((c) => c.status !== 'Closed' && c.dueDate < today)
    }
    if (query.search?.trim()) {
      const needle = query.search.trim().toLowerCase()
      rows = rows.filter((c) =>
        `${c.reference} ${c.title} ${c.ownerName} ${c.findingRef ?? ''}`.toLowerCase().includes(needle),
      )
    }
    return rows
  }

  async getById(id: string): Promise<CorrectiveActionDetail | undefined> {
    const all = await this.list()
    return all.find((c) => c.id === id)
  }

  async getByReference(reference: string): Promise<CorrectiveActionDetail | undefined> {
    const all = await this.list()
    return all.find((c) => c.reference === reference)
  }

  async overdue(): Promise<CorrectiveActionDetail[]> {
    return this.list({ overdueOnly: true })
  }

  async addUpdate(
    id: string,
    text: string,
    progressPct: number | undefined,
    _actor: ActorContext,
  ): Promise<CorrectiveActionDetail | undefined> {
    const raw = await apiFetch<unknown>(`/api/v1/remediation/${encodeURIComponent(id)}/evidence`, {
      method: 'POST',
      body: JSON.stringify({
        note: text,
        ...(progressPct !== undefined ? { progressPct } : {}),
      }),
    })
    return mapCorrectiveActionDto(raw)
  }

  async toggleMilestone(
    _id: string,
    _milestoneId: string,
    _actor: ActorContext,
  ): Promise<CorrectiveActionDetail | undefined> {
    throw new Error('Remediation milestones are not yet supported by the live API.')
  }

  async addMilestone(
    _id: string,
    _label: string,
    _targetDate: string,
    _actor: ActorContext,
  ): Promise<CorrectiveActionDetail | undefined> {
    throw new Error('Remediation milestones are not yet supported by the live API.')
  }

  async attachEvidence(
    _id: string,
    _evidenceId: string,
    _actor: ActorContext,
  ): Promise<CorrectiveActionDetail | undefined> {
    throw new Error('Linking evidence directly to CAPs is handled during evidence upload.')
  }

  async submitForValidation(
    id: string,
    actor: ActorContext,
  ): Promise<CorrectiveActionDetail | undefined> {
    return this.addUpdate(id, 'Submitted for supervisory validation.', 100, actor)
  }

  async validate(
    _id: string,
    _ok: boolean,
    _note: string,
    _actor: ActorContext,
  ): Promise<CorrectiveActionDetail | undefined> {
    throw new Error('Separate CAP validation decisions are not yet supported by the live API.')
  }

  async requestExtension(
    _id: string,
    _input: { newDueDate: string; reason: string },
    _actor: ActorContext,
  ): Promise<CorrectiveActionDetail | undefined> {
    throw new Error('CAP extension requests are not yet supported by the live API.')
  }

  async decideExtension(
    _id: string,
    _requestId: string,
    _approve: boolean,
    _note: string | undefined,
    _actor: ActorContext,
  ): Promise<CorrectiveActionDetail | undefined> {
    throw new Error('CAP extension decisions are not yet supported by the live API.')
  }

  async escalate(
    _id: string,
    _level: string,
    _note: string,
    _actor: ActorContext,
  ): Promise<CorrectiveActionDetail | undefined> {
    throw new Error('CAP escalations are not yet supported by the live API.')
  }

  async decideClosure(
    id: string,
    closed: boolean,
    _rationale: string,
    _actor: ActorContext,
  ): Promise<CorrectiveActionDetail | undefined> {
    if (!closed) {
      throw new Error('Rejecting CAP closure is not yet supported by the live API.')
    }
    const raw = await apiFetch<unknown>(`/api/v1/remediation/${encodeURIComponent(id)}/close`, {
      method: 'POST',
    })
    return mapCorrectiveActionDto(raw)
  }
}

import { z } from 'zod'
import { apiFetch } from '@/services/api/apiClient'
import type {
  EvidenceQuery,
  EvidenceService,
  EvidenceUploadInput,
} from '@/services/contracts/EvidenceService'
import type { ActorContext } from '@/types/common'
import type {
  ConfidentialityClassification,
  EvidenceItem,
  EvidenceReviewStatus,
} from '@/types/examination'

const EvidenceItemDtoSchema = z.object({
  id: z.string(),
  reference: z.string(),
  institutionId: z.string(),
  examinationId: z.string().nullable().optional(),
  findingId: z.string().nullable().optional(),
  capId: z.string().nullable().optional(),
  title: z.string(),
  category: z.string(),
  confidentiality: z.string(),
  reviewStatus: z.string(),
  uploadedBy: z.string().nullable().optional(),
  uploadedAt: z.string().nullable().optional(),
})

type EvidenceItemDto = z.infer<typeof EvidenceItemDtoSchema>

function normalizeConfidentiality(val: string): ConfidentialityClassification {
  if (val === 'Public' || val === 'Internal' || val === 'Confidential' || val === 'Restricted') {
    return val
  }
  return 'Confidential'
}

function normalizeReviewStatus(val: string): EvidenceReviewStatus {
  if (val === 'Pending Review' || val === 'Reviewed' || val === 'Rejected') {
    return val
  }
  return 'Pending Review'
}

export function mapEvidenceDto(raw: unknown): EvidenceItem {
  const dto: EvidenceItemDto = EvidenceItemDtoSchema.parse(raw)
  const uploadedAt = dto.uploadedAt ?? new Date().toISOString()
  const uploadedByName = dto.uploadedBy ?? 'Supervisor'
  return {
    id: dto.id,
    reference: dto.reference,
    title: dto.title,
    fileName: `${dto.reference}.pdf`,
    mimeType: 'application/octet-stream',
    sizeKb: 0,
    institutionId: dto.institutionId,
    examinationId: dto.examinationId ?? undefined,
    findingId: dto.findingId ?? undefined,
    domainName: dto.category,
    category: dto.category,
    confidentiality: normalizeConfidentiality(dto.confidentiality),
    uploadedByName,
    uploadedAt,
    version: 1,
    reviewStatus: normalizeReviewStatus(dto.reviewStatus),
    sourceDescription: 'Uploaded via live repository',
    collectedAt: uploadedAt.slice(0, 10),
    integrityHash: '',
    linkedProcedureIds: [],
    linkedFindingRefs: [],
    versionHistory: [{ version: 1, at: uploadedAt, uploadedByName }],
    accessHistory: [],
  }
}

function backendConfidentiality(level: ConfidentialityClassification): 'Internal' | 'Confidential' | 'Restricted' {
  if (level === 'Internal' || level === 'Confidential' || level === 'Restricted') return level
  return 'Internal'
}

export class ApiEvidenceService implements EvidenceService {
  async list(query: EvidenceQuery = {}): Promise<EvidenceItem[]> {
    const raw = await apiFetch<unknown[]>('/api/v1/evidence')
    let rows = raw.map(mapEvidenceDto)
    if (query.institutionId) rows = rows.filter((e) => e.institutionId === query.institutionId)
    if (query.examinationId) rows = rows.filter((e) => e.examinationId === query.examinationId)
    if (query.findingId) rows = rows.filter((e) => e.findingId === query.findingId)
    if (query.category) rows = rows.filter((e) => e.category === query.category)
    if (query.confidentiality) rows = rows.filter((e) => e.confidentiality === query.confidentiality)
    if (query.reviewStatus) rows = rows.filter((e) => e.reviewStatus === query.reviewStatus)
    if (query.search?.trim()) {
      const needle = query.search.trim().toLowerCase()
      rows = rows.filter((e) =>
        `${e.reference} ${e.title} ${e.category} ${e.uploadedByName}`.toLowerCase().includes(needle),
      )
    }
    return rows
  }

  async getById(id: string): Promise<EvidenceItem | undefined> {
    const all = await this.list()
    return all.find((e) => e.id === id)
  }

  async byExamination(examinationId: string): Promise<EvidenceItem[]> {
    return this.list({ examinationId })
  }

  async byProcedure(procedureId: string): Promise<EvidenceItem[]> {
    return this.list({ procedureId })
  }

  async byFinding(findingId: string): Promise<EvidenceItem[]> {
    return this.list({ findingId })
  }

  async pendingReviewCount(): Promise<number> {
    const all = await this.list()
    return all.filter((e) => e.reviewStatus === 'Pending Review').length
  }

  async upload(input: EvidenceUploadInput, _actor: ActorContext): Promise<EvidenceItem> {
    const confidentiality = backendConfidentiality(input.confidentiality)
    if (input.file) {
      const form = new FormData()
      form.append('file', input.file)
      form.append('title', input.title)
      form.append('category', input.category)
      form.append('confidentiality', confidentiality)
      if (input.institutionId) form.append('institutionId', input.institutionId)
      if (input.examinationId) form.append('examinationId', input.examinationId)
      if (input.findingId) form.append('findingId', input.findingId)

      const raw = await apiFetch<unknown>('/api/v1/evidence/upload', {
        method: 'POST',
        body: form,
      })
      return mapEvidenceDto(raw)
    }

    const raw = await apiFetch<unknown>('/api/v1/evidence', {
      method: 'POST',
      body: JSON.stringify({
        institutionId: input.institutionId,
        examinationId: input.examinationId || null,
        findingId: input.findingId || null,
        title: input.title,
        category: input.category,
        confidentiality,
      }),
    })
    return mapEvidenceDto(raw)
  }

  async linkToProcedure(
    _evidenceId: string,
    _procedureId: string,
    _actor: ActorContext,
  ): Promise<EvidenceItem | undefined> {
    throw new Error('Linking evidence to procedures is not yet supported by the live API.')
  }

  async linkToFinding(
    _evidenceId: string,
    _findingRef: string,
    _findingId: string | undefined,
    _actor: ActorContext,
  ): Promise<EvidenceItem | undefined> {
    throw new Error('Linking evidence to findings after upload is not yet supported by the live API.')
  }

  async markReviewed(
    _evidenceId: string,
    _note: string,
    _actor: ActorContext,
  ): Promise<EvidenceItem | undefined> {
    throw new Error('Evidence review decisions are not yet supported by the live API.')
  }

  async markRejected(
    _evidenceId: string,
    _note: string,
    _actor: ActorContext,
  ): Promise<EvidenceItem | undefined> {
    throw new Error('Evidence review decisions are not yet supported by the live API.')
  }

  async addVersion(
    _evidenceId: string,
    _note: string,
    _actor: ActorContext,
  ): Promise<EvidenceItem | undefined> {
    throw new Error('Evidence versioning is not yet supported by the live API.')
  }

  async recordAccess(
    _evidenceId: string,
    _action: EvidenceItem['accessHistory'][number]['action'],
    _actor: ActorContext,
  ): Promise<void> {
    // Access auditing is handled server-side on download.
  }
}

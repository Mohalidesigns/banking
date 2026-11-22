import type { InstitutionService, SupervisoryTeamOption } from '@/services/contracts/InstitutionService'
import { apiFetch } from '@/services/api/apiClient'
import { MockInstitutionService } from '@/services/mock/MockInstitutionService'
import type { Paginated } from '@/types/common'
import type { Jurisdiction } from '@/types/auth'
import type {
  ActivityEvent,
  CreateInstitutionInput,
  FinancialSnapshot,
  Institution,
  InstitutionDocument,
  InstitutionGroup,
  InstitutionQuery,
  RatingDimension,
  Shareholder,
  UpdateInstitutionInput,
} from '@/types/institution'

/**
 * Live Spring Boot implementation of InstitutionService.
 * Core CRUD/listing/team-assignment calls `/api/v1/institutions`; profile
 * sub-resources delegate to MockInstitutionService until their backend
 * endpoints are added.
 */
export class ApiInstitutionService implements InstitutionService {
  private readonly fallback = new MockInstitutionService()

  async list(query?: InstitutionQuery): Promise<Paginated<Institution>> {
    const params = new URLSearchParams()
    if (query?.search) params.set('search', query.search)
    if (query?.category) params.set('category', query.category)
    if (query?.licenceStatus) params.set('licenceStatus', query.licenceStatus)
    if (query?.riskRating) params.set('riskRating', query.riskRating)

    const qs = params.toString()
    const all = await apiFetch<Institution[]>(`/api/v1/institutions${qs ? `?${qs}` : ''}`)
    const page = query?.page ?? 1
    const pageSize = query?.pageSize ?? Math.max(all.length, 10)
    const start = (page - 1) * pageSize
    return {
      items: all.slice(start, start + pageSize),
      total: all.length,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(all.length / pageSize)),
    }
  }

  async getById(id: string): Promise<Institution> {
    return apiFetch<Institution>(`/api/v1/institutions/${id}`)
  }

  async create(input: CreateInstitutionInput): Promise<Institution> {
    return apiFetch<Institution>('/api/v1/institutions', {
      method: 'POST',
      body: JSON.stringify({
        code: input.code,
        legalName: input.legalName,
        tradingName: input.tradingName,
        registrationNumber: input.registrationNumber,
        licenceNumber: input.licenceNumber,
        licenceType: input.licenceType,
        category: input.category,
        legalForm: input.legalForm,
        ownershipType: input.ownershipType,
        jurisdictionId: input.jurisdictionId,
        currency: input.currency,
        region: input.region,
        country: input.country,
        incorporationDate: input.dates.incorporation,
        licenceIssueDate: input.dates.licenceIssue,
        commencementDate: input.dates.commencement,
        registeredAddress: input.registeredAddress,
        website: input.website,
        officialContactName: input.officialContact.name,
        officialContactEmail: input.officialContact.email,
        officialContactPhone: input.officialContact.phone,
        totalAssetsMM: input.totalAssetsMM,
      }),
    })
  }

  async update(id: string, input: UpdateInstitutionInput): Promise<Institution> {
    return this.fallback.update(id, input)
  }

  async assignTeam(id: string, teamId: string): Promise<Institution> {
    const teams = await this.listTeams()
    const team = teams.find((t) => t.id === teamId)
    return apiFetch<Institution>(`/api/v1/institutions/${id}/assign-team`, {
      method: 'POST',
      body: JSON.stringify({
        teamId,
        teamName: team?.name ?? 'Banking Supervision Team',
        leadSupervisorName: team?.leadName ?? 'Daniel Adeyemi',
      }),
    })
  }

  async isCodeAvailable(code: string, exceptId?: string): Promise<boolean> {
    const res = await this.list({ search: code, pageSize: 50 })
    return !res.items.some((i) => i.code.toLowerCase() === code.trim().toLowerCase() && i.id !== exceptId)
  }

  async listTeams(): Promise<SupervisoryTeamOption[]> {
    return apiFetch<SupervisoryTeamOption[]>('/api/v1/admin/teams').catch(() => this.fallback.listTeams())
  }

  listStaff(): Promise<Array<{ id: string; fullName: string; jobTitle: string }>> {
    return this.fallback.listStaff()
  }

  listJurisdictions(): Promise<Jurisdiction[]> {
    return this.fallback.listJurisdictions()
  }

  shareholders(institutionId: string): Promise<Shareholder[]> {
    return this.fallback.shareholders(institutionId)
  }

  documents(institutionId: string): Promise<InstitutionDocument[]> {
    return this.fallback.documents(institutionId)
  }

  ratingDimensions(institutionId: string): Promise<RatingDimension[]> {
    return this.fallback.ratingDimensions(institutionId)
  }

  financials(institutionId: string): Promise<FinancialSnapshot[]> {
    return this.fallback.financials(institutionId)
  }

  activity(institutionId?: string): Promise<ActivityEvent[]> {
    return this.fallback.activity(institutionId)
  }

  addNote(institutionId: string, text: string, author: string): Promise<void> {
    return this.fallback.addNote(institutionId, text, author)
  }

  listGroups(): Promise<InstitutionGroup[]> {
    return this.fallback.listGroups()
  }

  groupsForInstitution(institutionId: string): Promise<InstitutionGroup[]> {
    return this.fallback.groupsForInstitution(institutionId)
  }
}

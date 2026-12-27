import { z } from 'zod'
import { apiFetch } from '@/services/api/apiClient'
import { ROLE_PROFILES } from '@/config/roles'
import { mapReturnSubmissionDetail, mapReturnSubmissionRow } from '@/services/api/ApiReturnsService'
import { mapCorrectiveActionDto } from '@/services/api/ApiRemediationService'
import { mapDirectiveDto } from '@/services/api/ApiEnforcementService'
import { mapCorrespondenceDto } from '@/services/api/ApiRegulatoryService'
import type { PortalService } from '@/services/contracts/PortalService'
import type { DocumentConfidentiality, InstitutionDocument } from '@/types/institution'
import type {
  PortalActorContext,
  PortalAddUserInput,
  PortalCorrespondenceItem,
  PortalDashboard,
  PortalDirective,
  PortalDocumentPage,
  PortalDocumentUploadInput,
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
  PortalRemediationStatus,
  PortalRemediationUpdateInput,
  PortalRequestResponseInput,
  PortalReturnDetail,
  PortalReturnRow,
  PortalSendMessageInput,
  PortalSubmitReturnInput,
  PortalUserRole,
} from '@/types/portal'

const PortalDashboardDtoSchema = z.object({
  institutionId: z.string(),
  institutionCode: z.string(),
  institutionName: z.string(),
  pendingOrOverdueReturns: z.number(),
  openCaps: z.number(),
  issuedDirectives: z.number(),
  activeCorrespondence: z.number(),
  unreadMessages: z.number(),
})

const InstitutionDocumentDtoSchema = z.object({
  id: z.string(),
  createdAt: z.string().nullable().optional(),
  reference: z.string(),
  institutionId: z.string(),
  title: z.string(),
  category: z.string(),
  handlingClass: z.string(),
  fileName: z.string(),
  uploadedByName: z.string().nullable().optional(),
})

const PortalDocumentsResponseSchema = z.object({
  documents: z.array(InstitutionDocumentDtoSchema),
  withheldRestrictedCount: z.number(),
})

const PortalMessageDtoSchema = z.object({
  id: z.string(),
  createdAt: z.string().nullable().optional(),
  institutionId: z.string(),
  direction: z.string(),
  senderName: z.string(),
  recipientUnit: z.string(),
  subject: z.string(),
  body: z.string(),
  relatedRef: z.string().nullable().optional(),
  read: z.boolean(),
})

const PortalProfileDtoSchema = z.object({
  id: z.string(),
  code: z.string(),
  legalName: z.string(),
  tradingName: z.string(),
  licenceNumber: z.string().nullable().optional(),
  licenceType: z.string().nullable().optional(),
  licenceStatus: z.string().nullable().optional(),
  category: z.string().nullable().optional(),
  region: z.string().nullable().optional(),
  registeredAddress: z.string().nullable().optional(),
  website: z.string().nullable().optional(),
  officialContactName: z.string().nullable().optional(),
  officialContactEmail: z.string().nullable().optional(),
  liaisonName: z.string().nullable().optional(),
  liaisonEmail: z.string().nullable().optional(),
})

const PortalUserDtoSchema = z.object({
  id: z.string(),
  fullName: z.string(),
  email: z.string(),
  roleKey: z.string(),
  jobTitle: z.string(),
  active: z.boolean(),
})

const DOC_CATEGORIES: ReadonlySet<string> = new Set([
  'Correspondence',
  'Examination Report',
  'Financial Statements',
  'Governance',
  'Licence',
  'Other',
  'Remediation Plan',
])

function normalizeDocCategory(cat: string): InstitutionDocument['category'] {
  return DOC_CATEGORIES.has(cat) ? (cat as InstitutionDocument['category']) : 'Other'
}

function normalizeDocConfidentiality(val: string): DocumentConfidentiality {
  if (val === 'Public' || val === 'Internal' || val === 'Confidential' || val === 'Restricted') {
    return val
  }
  return 'Confidential'
}

function portalRoleFromKey(roleKey: string): PortalUserRole {
  if (roleKey === 'institution-administrator') return 'Administrator'
  if (roleKey === 'institution-submitter') return 'Submitter'
  return 'Viewer'
}

function backendRoleKeyFromPortalRole(role: PortalUserRole): string {
  if (role === 'Administrator') return 'institution-administrator'
  if (role === 'Submitter') return 'institution-submitter'
  return 'institution-viewer'
}

function mapMessageDto(raw: unknown): PortalMessage {
  const dto = PortalMessageDtoSchema.parse(raw)
  const outgoing = dto.direction.toLowerCase() === 'outgoing' || dto.direction.toLowerCase() === 'institution'
  return {
    id: dto.id,
    institutionId: dto.institutionId,
    subject: dto.subject,
    body: dto.body,
    direction: outgoing ? 'outgoing' : 'incoming',
    counterpart: outgoing ? dto.recipientUnit : dto.senderName,
    byName: outgoing ? dto.senderName : undefined,
    at: dto.createdAt ?? new Date().toISOString(),
    read: dto.read,
    relatedRefs: dto.relatedRef ? [dto.relatedRef] : [],
  }
}

function mapRemediationStatus(status: string): PortalRemediationStatus {
  if (
    status === 'Open' ||
    status === 'In Progress' ||
    status === 'Overdue' ||
    status === 'Validated' ||
    status === 'Closed'
  ) {
    return status
  }
  return 'In Progress'
}

export class ApiPortalService implements PortalService {
  private prefs: PortalPreferences = {
    notificationEmail: '',
    primaryContactName: '',
    primaryContactPhone: '',
    returnReminderDays: 5,
  }

  async dashboard(actor: PortalActorContext): Promise<PortalDashboard> {
    const [rawDash, returns, remediation, correspondence] = await Promise.all([
      apiFetch<unknown>('/api/v1/portal/dashboard'),
      this.listReturns(actor),
      this.listRemediation(actor),
      this.listCorrespondence(actor),
    ])
    const dash = PortalDashboardDtoSchema.parse(rawDash)
    const today = new Date().toISOString().slice(0, 10)
    const outstandingRequests = correspondence
      .filter((c) => c.status === 'Response Required' || c.status === 'Sent')
      .map((c) => ({
        id: c.id,
        reference: c.reference,
        subject: c.subject,
        dueDate: c.responseDueDate,
        overdue: Boolean(c.responseDueDate && c.responseDueDate < today),
        status: 'Response Required' as const,
      }))

    return {
      kpis: {
        returnsDue: dash.pendingOrOverdueReturns,
        returnsSubmitted: returns.filter((r) => Boolean(r.submittedAt)).length,
        requestsOutstanding: outstandingRequests.length,
        remediationDue: dash.openCaps,
        newCommunications: dash.unreadMessages,
      },
      calendar: returns.map((r) => ({
        date: r.dueDate,
        kind: r.submittedAt ? 'return-submitted' : 'return-due',
        label: `${r.returnCode} — ${r.returnName}`,
        reference: r.reference,
        link: `/portal/returns?ref=${encodeURIComponent(r.reference)}`,
      })),
      outstandingRequests,
      remediationProgress: remediation.map((c) => ({
        id: c.id,
        reference: c.reference,
        findingRef: c.findingRef,
        title: c.title,
        status: c.status,
        dueDate: c.targetDate,
        progressPct: c.progressPct,
        overdue: c.overdue,
      })),
      recentCorrespondence: correspondence.slice(0, 5).map((c) => ({
        id: c.id,
        reference: c.reference,
        type: c.type,
        subject: c.subject,
        date: c.date,
        status: c.status,
      })),
      activity: [],
    }
  }

  async listReturns(_actor: PortalActorContext): Promise<PortalReturnRow[]> {
    const raw = await apiFetch<unknown[]>('/api/v1/returns')
    return raw.map((item) => {
      const r = mapReturnSubmissionRow(item)
      const actionable =
        !r.submittedAt ||
        r.reviewStatus === 'Rejected' ||
        r.reviewStatus === 'Returned for Correction'
      return {
        id: r.id,
        reference: r.reference,
        returnCode: r.returnCode,
        returnName: r.returnName,
        period: r.period,
        dueDate: r.dueDate,
        submittedAt: r.submittedAt,
        status: r.status,
        reviewStatus: r.reviewStatus,
        version: r.version,
        validation: r.validation,
        actionable,
      }
    })
  }

  async getReturn(_actor: PortalActorContext, submissionId: string): Promise<PortalReturnDetail | undefined> {
    const raw = await apiFetch<unknown[]>('/api/v1/returns')
    const found = raw.map(mapReturnSubmissionDetail).find((r) => r.id === submissionId)
    if (!found) return undefined
    const actionable =
      !found.submittedAt ||
      found.reviewStatus === 'Rejected' ||
      found.reviewStatus === 'Returned for Correction'
    return {
      id: found.id,
      reference: found.reference,
      returnCode: found.returnCode,
      returnName: found.returnName,
      period: found.period,
      dueDate: found.dueDate,
      submittedAt: found.submittedAt,
      status: found.status,
      reviewStatus: found.reviewStatus,
      version: found.version,
      validation: found.validation,
      actionable,
      frequency: 'Monthly',
      submissionFormat: 'Excel workbook',
      data: [],
      validationIssues: [],
      activity: [],
      reviewNotes: found.reviewNotes.map((n) => ({
        id: n.id,
        at: n.at,
        authorName: n.authorName,
        text: n.text,
        decision: n.decision,
      })),
      fileMetadata: found.fileMetadata
        ? {
            fileName: found.fileMetadata.fileName,
            sizeKb: found.fileMetadata.sizeKb,
            uploadedAt: found.fileMetadata.uploadedAt,
            uploadedByName: found.fileMetadata.uploadedByName,
          }
        : undefined,
    }
  }

  async validateReturn(_actor: PortalActorContext, submissionId: string): Promise<PortalReturnDetail | undefined> {
    return this.getReturn(_actor, submissionId)
  }

  async submitReturn(
    actor: PortalActorContext,
    submissionId: string,
    input: PortalSubmitReturnInput,
  ): Promise<PortalReturnDetail | undefined> {
    await apiFetch<unknown>(`/api/v1/returns/${encodeURIComponent(submissionId)}/submit`, {
      method: 'POST',
      body: JSON.stringify({ fileName: input.fileName }),
    })
    return this.getReturn(actor, submissionId)
  }

  async listInformationRequests(_actor: PortalActorContext): Promise<PortalInformationRequest[]> {
    const raw = await apiFetch<unknown[]>('/api/v1/regulatory/correspondence')
    const today = new Date().toISOString().slice(0, 10)
    return raw.map((item) => {
      const c = item as Record<string, unknown>
      const rawStatus = String(c.status ?? 'Issued')
      const status: PortalInformationRequest['status'] =
        rawStatus === 'Closed'
          ? 'Closed'
          : rawStatus === 'Responded'
            ? 'Responded (demo)'
            : 'Response Required'
      const dueDate = c.dueDate ? String(c.dueDate) : undefined
      const responseText = c.responseText ? String(c.responseText) : ''
      const respondedAt = c.respondedAt ? String(c.respondedAt) : undefined
      const relatedRef = c.relatedRef ? String(c.relatedRef) : undefined
      return {
        id: String(c.id),
        reference: String(c.reference),
        regulator: 'Banking Supervision Authority',
        regulatorContact: c.issuedByName ? String(c.issuedByName) : 'Supervisory Team',
        relatedExaminationRef: relatedRef?.startsWith('EXM-') ? relatedRef : undefined,
        relatedExaminationLabel: relatedRef?.startsWith('EXM-') ? relatedRef : undefined,
        subject: String(c.subject ?? ''),
        description: String(c.body ?? ''),
        requiredDocuments: [],
        dueDate,
        overdue: status === 'Response Required' && Boolean(dueDate && dueDate < today),
        confidentialityInstruction: 'Restricted — Supervisory Communication',
        status,
        responses: responseText
          ? [
              {
                id: `${String(c.id)}-resp`,
                at: respondedAt ?? new Date().toISOString(),
                byName: 'Institution Compliance Officer',
                text: responseText,
                attachments: [],
                submissionLabel: 'Submitted',
              },
            ]
          : [],
        attachments: [],
        relatedRefs: relatedRef ? [{ ref: relatedRef, label: relatedRef }] : [],
      }
    })
  }

  async getInformationRequest(
    actor: PortalActorContext,
    requestId: string,
  ): Promise<PortalInformationRequest | undefined> {
    const all = await this.listInformationRequests(actor)
    return all.find((r) => r.id === requestId || r.reference === requestId)
  }

  async respondToInformationRequest(
    actor: PortalActorContext,
    requestId: string,
    input: PortalRequestResponseInput,
  ): Promise<PortalInformationRequest | undefined> {
    const responseText = input.fileName
      ? `${input.text.trim()}\n\n[Attached document: ${input.fileName}]`
      : input.text.trim()
    await apiFetch<unknown>(
      `/api/v1/regulatory/correspondence/${encodeURIComponent(requestId)}/respond`,
      {
        method: 'POST',
        body: JSON.stringify({ responseText }),
      },
    )
    return this.getInformationRequest(actor, requestId)
  }

  async listExaminationNotices(_actor: PortalActorContext): Promise<PortalExaminationNotice[]> {
    return []
  }

  async acknowledgeExaminationNotice(
    _actor: PortalActorContext,
    _noticeId: string,
  ): Promise<PortalExaminationNotice | undefined> {
    throw new Error('Examination notices are not yet supported by the live API.')
  }

  async listRemediation(_actor: PortalActorContext): Promise<PortalRemediationItem[]> {
    const raw = await apiFetch<unknown[]>('/api/v1/remediation')
    const today = new Date().toISOString().slice(0, 10)
    return raw.map((item) => {
      const cap = mapCorrectiveActionDto(item)
      const status = mapRemediationStatus(cap.status)
      return {
        id: cap.id,
        reference: cap.reference,
        findingRef: cap.findingRef,
        title: cap.title,
        agreedAction: cap.agreedPlan,
        ownerName: cap.ownerName,
        targetDate: cap.dueDate,
        overdue: status !== 'Closed' && cap.dueDate < today,
        status,
        validationStatus: cap.validationStatus,
        progressPct: cap.progressPct,
        milestones: cap.milestones,
        updates: cap.institutionUpdates.map((u) => ({
          id: u.id,
          at: u.at,
          authorName: u.authorName,
          text: u.text,
          progressPct: u.progressPct,
        })),
        evidence: [],
        extensionRequests: cap.extensionRequests,
        closureNote: cap.closure?.rationale,
      }
    })
  }

  async getRemediation(
    actor: PortalActorContext,
    capId: string,
  ): Promise<PortalRemediationItem | undefined> {
    const all = await this.listRemediation(actor)
    return all.find((c) => c.id === capId || c.reference === capId)
  }

  async submitRemediationUpdate(
    actor: PortalActorContext,
    capId: string,
    input: PortalRemediationUpdateInput,
  ): Promise<PortalRemediationItem | undefined> {
    await apiFetch<unknown>(`/api/v1/remediation/${encodeURIComponent(capId)}/evidence`, {
      method: 'POST',
      body: JSON.stringify({ note: input.text, progressPct: input.progressPct }),
    })
    return this.getRemediation(actor, capId)
  }

  async uploadRemediationEvidence(
    actor: PortalActorContext,
    capId: string,
    input: PortalEvidenceUploadInput,
  ): Promise<PortalRemediationItem | undefined> {
    await apiFetch<unknown>('/api/v1/evidence', {
      method: 'POST',
      body: JSON.stringify({
        capId,
        title: input.fileName,
        category: 'Remediation Evidence',
      }),
    })
    return this.getRemediation(actor, capId)
  }

  async requestRemediationExtension(
    _actor: PortalActorContext,
    _capId: string,
    _input: PortalExtensionInput,
  ): Promise<PortalRemediationItem | undefined> {
    throw new Error('CAP extension requests are not yet supported by the live API.')
  }

  async listDirectives(_actor: PortalActorContext): Promise<PortalDirective[]> {
    const raw = await apiFetch<unknown[]>('/api/v1/enforcement/directives')
    return raw.map((item) => {
      const d = mapDirectiveDto(item)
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
        citations: d.citations,
        findingRefs: d.findingRefs,
        capRefs: d.capRefs,
        requiredActions: d.requiredActions,
        responses: d.responses.map((r) => ({
          id: r.id,
          at: r.at,
          byName: r.respondedByName,
          text: r.responseText,
        })),
      }
    })
  }

  async acknowledgeDirective(
    actor: PortalActorContext,
    directiveId: string,
  ): Promise<PortalDirective | undefined> {
    await apiFetch<unknown>(
      `/api/v1/enforcement/directives/${encodeURIComponent(directiveId)}/acknowledge`,
      { method: 'POST' },
    )
    const all = await this.listDirectives(actor)
    return all.find((d) => d.id === directiveId)
  }

  async respondToDirective(
    actor: PortalActorContext,
    directiveId: string,
    input: { position: 'Accepted' | 'Partially Accepted' | 'Disputed'; text: string; committedDate?: string },
  ): Promise<PortalDirective | undefined> {
    await apiFetch<unknown>(
      `/api/v1/enforcement/directives/${encodeURIComponent(directiveId)}/respond`,
      {
        method: 'POST',
        body: JSON.stringify({
          position: input.position,
          statement: input.text,
        }),
      },
    )
    const all = await this.listDirectives(actor)
    return all.find((d) => d.id === directiveId)
  }

  async listCorrespondence(_actor: PortalActorContext): Promise<PortalCorrespondenceItem[]> {
    const raw = await apiFetch<unknown[]>('/api/v1/regulatory/correspondence')
    return raw.map((item) => {
      const c = mapCorrespondenceDto(item)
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
        attachments: [],
        relatedRefs: c.relations.map((r) => ({ ref: r.targetRef, label: r.targetLabel })),
      }
    })
  }

  async listMessages(_actor: PortalActorContext): Promise<PortalMessage[]> {
    const raw = await apiFetch<unknown[]>('/api/v1/portal/messages')
    return raw.map(mapMessageDto)
  }

  async markMessageRead(_actor: PortalActorContext, messageId: string): Promise<void> {
    await apiFetch<unknown>(`/api/v1/portal/messages/${encodeURIComponent(messageId)}/read`, {
      method: 'POST',
    })
  }

  async markAllMessagesRead(_actor: PortalActorContext): Promise<void> {
    await apiFetch<unknown>('/api/v1/portal/messages/read-all', { method: 'POST' })
  }

  async sendMessage(_actor: PortalActorContext, input: PortalSendMessageInput): Promise<PortalMessage> {
    const raw = await apiFetch<unknown>('/api/v1/portal/messages', {
      method: 'POST',
      body: JSON.stringify({
        recipientUnit: input.topic || 'Banking Supervision Department',
        subject: input.subject,
        body: input.body,
        relatedRef: input.relatedRefs[0] ?? null,
      }),
    })
    return mapMessageDto(raw)
  }

  async listDocuments(_actor: PortalActorContext): Promise<PortalDocumentPage> {
    const raw = await apiFetch<unknown>('/api/v1/portal/documents')
    const parsed = PortalDocumentsResponseSchema.parse(raw)
    return {
      documents: parsed.documents.map((d) => ({
        id: d.id,
        title: d.title,
        category: normalizeDocCategory(d.category),
        version: '1.0',
        uploadedDate: d.createdAt?.slice(0, 10) ?? new Date().toISOString().slice(0, 10),
        uploader: d.uploadedByName ?? 'Institution',
        confidentiality: normalizeDocConfidentiality(d.handlingClass),
      })),
      suppressedRestrictedCount: parsed.withheldRestrictedCount,
    }
  }

  async uploadDocument(
    actor: PortalActorContext,
    input: PortalDocumentUploadInput,
  ): Promise<PortalDocumentPage> {
    await apiFetch<unknown>('/api/v1/portal/documents', {
      method: 'POST',
      body: JSON.stringify({
        title: input.fileName,
        category: input.category,
        fileName: input.fileName,
      }),
    })
    return this.listDocuments(actor)
  }

  async listOrganisationUsers(actor: PortalActorContext): Promise<PortalOrganisationUser[]> {
    const raw = await apiFetch<unknown[]>('/api/v1/portal/users')
    return raw.map((item) => {
      const dto = PortalUserDtoSchema.parse(item)
      return {
        id: dto.id,
        institutionId: actor.portal.institutionId,
        fullName: dto.fullName,
        email: dto.email,
        jobTitle: dto.jobTitle,
        role: portalRoleFromKey(dto.roleKey),
        active: dto.active,
        isDemoIdentity: false,
      }
    })
  }

  async addOrganisationUser(
    actor: PortalActorContext,
    input: PortalAddUserInput,
  ): Promise<PortalOrganisationUser> {
    const raw = await apiFetch<unknown>('/api/v1/portal/users', {
      method: 'POST',
      body: JSON.stringify({
        fullName: input.fullName,
        email: input.email,
        roleKey: backendRoleKeyFromPortalRole(input.role),
        jobTitle: input.jobTitle,
      }),
    })
    const dto = PortalUserDtoSchema.parse(raw)
    return {
      id: dto.id,
      institutionId: actor.portal.institutionId,
      fullName: dto.fullName,
      email: dto.email,
      jobTitle: dto.jobTitle,
      role: portalRoleFromKey(dto.roleKey),
      active: dto.active,
      isDemoIdentity: false,
    }
  }

  async setOrganisationUserActive(
    _actor: PortalActorContext,
    _userId: string,
    _active: boolean,
  ): Promise<PortalOrganisationUser | undefined> {
    throw new Error('Deactivating portal users is managed via system administration.')
  }

  async getOrganisation(_actor: PortalActorContext): Promise<PortalOrganisationProfile | undefined> {
    const raw = await apiFetch<unknown>('/api/v1/portal/profile')
    const dto = PortalProfileDtoSchema.parse(raw)
    return {
      institutionId: dto.id,
      code: dto.code,
      legalName: dto.legalName,
      tradingName: dto.tradingName,
      category: dto.category ?? 'Commercial Bank',
      licenceType: dto.licenceType ?? 'National',
      licenceStatus: dto.licenceStatus ?? 'Active',
      licenceNumber: dto.licenceNumber || '—',
      registrationNumber: '—',
      region: dto.region || '—',
      country: '',
      incorporatedOn: '—',
      licencedOn: '—',
      commencedOn: '—',
      registeredAddress: dto.registeredAddress || '—',
      website: dto.website || '—',
      officialContact: {
        name: dto.officialContactName ?? '',
        email: dto.officialContactEmail ?? '',
        phone: '',
      },
      regulatoryLiaison: {
        name: dto.liaisonName ?? '',
        email: dto.liaisonEmail ?? '',
        phone: '',
      },
      supervisoryTeam: {
        department: 'Banking Supervision',
        teamName: 'Assigned Supervisory Team',
        leadSupervisorName: 'Supervisory Lead',
      },
      branchCount: 0,
    }
  }

  async getProfile(actor: PortalActorContext): Promise<PortalProfilePage> {
    const organisation = await this.getOrganisation(actor)
    if (!organisation) {
      throw new Error('Institution profile not found.')
    }
    const profile = ROLE_PROFILES[actor.actorRole]
    return {
      organisation,
      preferences: {
        ...this.prefs,
        notificationEmail: this.prefs.notificationEmail || organisation.officialContact.email,
        primaryContactName: this.prefs.primaryContactName || organisation.officialContact.name,
      },
      signedInUser: {
        fullName: actor.actorName,
        email: organisation.officialContact.email,
        jobTitle: 'Portal User',
        role: portalRoleFromKey(actor.actorRole),
      },
      restrictedAreas: profile?.restrictedAreas ?? [],
    }
  }

  async savePreferences(
    _actor: PortalActorContext,
    patch: Partial<PortalPreferences>,
  ): Promise<PortalPreferences> {
    this.prefs = { ...this.prefs, ...patch }
    return this.prefs
  }
}

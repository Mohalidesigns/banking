import { apiFetch, createApiService } from '@/services/api/apiClient'
import type { PortalService } from '@/services/contracts/PortalService'

interface BackendPortalDashboard {
  unreadMessages: number
}

interface BackendPortalDocumentsResponse {
  withheldRestrictedCount: number
}

export function createApiPortalService(fallback: PortalService): PortalService {
  return createApiService(fallback, {
    async dashboard(actor) {
      const [base, live] = await Promise.all([
        fallback.dashboard(actor),
        apiFetch<BackendPortalDashboard>('/api/v1/portal/dashboard'),
      ])
      return {
        ...base,
        kpis: {
          ...base.kpis,
          newCommunications: live.unreadMessages,
        },
      }
    },

    async submitReturn(actor, submissionId, input) {
      if (/^[0-9a-f-]{36}$/i.test(submissionId)) {
        await apiFetch(`/api/v1/returns/${submissionId}/submit`, {
          method: 'POST',
          body: JSON.stringify({ fileName: input.fileName }),
        })
      }
      return fallback.submitReturn(actor, submissionId, input)
    },

    async submitRemediationUpdate(actor, capId, input) {
      if (/^[0-9a-f-]{36}$/i.test(capId)) {
        await apiFetch(`/api/v1/remediation/${capId}/evidence`, {
          method: 'POST',
          body: JSON.stringify({ note: input.text, progressPct: input.progressPct }),
        })
      }
      return fallback.submitRemediationUpdate(actor, capId, input)
    },

    async listMessages(actor) {
      const [mockRows] = await Promise.all([
        fallback.listMessages(actor),
        apiFetch<unknown[]>('/api/v1/portal/messages'),
      ])
      return mockRows
    },

    async markMessageRead(actor, messageId) {
      if (/^[0-9a-f-]{36}$/i.test(messageId)) {
        await apiFetch(`/api/v1/portal/messages/${messageId}/read`, { method: 'POST' })
      }
      return fallback.markMessageRead(actor, messageId)
    },

    async markAllMessagesRead(actor) {
      await apiFetch('/api/v1/portal/messages/read-all', { method: 'POST' })
      return fallback.markAllMessagesRead(actor)
    },

    async sendMessage(actor, input) {
      await apiFetch('/api/v1/portal/messages', {
        method: 'POST',
        body: JSON.stringify({
          recipientUnit: input.topic || 'Banking Supervision Department',
          subject: input.subject,
          body: input.body,
          relatedRef: input.relatedRefs[0],
        }),
      })
      return fallback.sendMessage(actor, input)
    },

    async listDocuments(actor) {
      const [mockPage, livePage] = await Promise.all([
        fallback.listDocuments(actor),
        apiFetch<BackendPortalDocumentsResponse>('/api/v1/portal/documents'),
      ])
      return {
        ...mockPage,
        suppressedRestrictedCount: livePage.withheldRestrictedCount,
      }
    },

    async uploadDocument(actor, input) {
      await apiFetch('/api/v1/portal/documents', {
        method: 'POST',
        body: JSON.stringify({
          title: input.fileName,
          category: input.category,
          fileName: input.fileName,
        }),
      })
      return fallback.uploadDocument(actor, input)
    },

    async listOrganisationUsers(actor) {
      const [mockUsers] = await Promise.all([
        fallback.listOrganisationUsers(actor),
        apiFetch<unknown[]>('/api/v1/portal/users'),
      ])
      return mockUsers
    },

    async addOrganisationUser(actor, input) {
      await apiFetch('/api/v1/portal/users', {
        method: 'POST',
        body: JSON.stringify({
          fullName: input.fullName,
          email: input.email,
          roleKey: input.role,
          jobTitle: input.jobTitle,
        }),
      })
      return fallback.addOrganisationUser(actor, input)
    },
  })
}

import { apiFetch, createApiService } from '@/services/api/apiClient'
import type { AdminService } from '@/services/contracts/AdminService'

export function createApiAdminService(fallback: AdminService): AdminService {
  return createApiService(fallback, {
    async listUsers(query) {
      const [mockRows] = await Promise.all([
        fallback.listUsers(query),
        apiFetch<unknown[]>('/api/v1/admin/users'),
      ])
      return mockRows
    },

    async createUser(input, actor) {
      await apiFetch('/api/v1/admin/users', {
        method: 'POST',
        body: JSON.stringify({
          fullName: input.displayName,
          email: input.email,
          roleKey: input.roles[0],
          jobTitle: input.jobTitle,
        }),
      })
      return fallback.createUser(input, actor)
    },

    async setAccountStatus(id, status, actor) {
      if (/^[0-9a-f-]{36}$/i.test(id)) {
        if (status === 'Suspended') {
          await apiFetch(`/api/v1/admin/users/${id}/suspend`, { method: 'POST' })
        } else if (status === 'Active') {
          await apiFetch(`/api/v1/admin/users/${id}/reactivate`, { method: 'POST' })
        }
      }
      return fallback.setAccountStatus(id, status, actor)
    },

    async listRoles() {
      const [mockRoles] = await Promise.all([
        fallback.listRoles(),
        apiFetch<unknown[]>('/api/v1/admin/roles'),
      ])
      return mockRoles
    },

    async listTeams() {
      const [mockTeams] = await Promise.all([
        fallback.listTeams(),
        apiFetch<unknown[]>('/api/v1/admin/teams'),
      ])
      return mockTeams
    },

    async saveTeam(id, input, actor) {
      if (!id) {
        await apiFetch('/api/v1/admin/teams', {
          method: 'POST',
          body: JSON.stringify({
            name: input.name,
            department: input.department,
            leadName: input.leadName,
          }),
        })
      }
      return fallback.saveTeam(id, input, actor)
    },

    async listAudit(query, actor) {
      const [mockAudit] = await Promise.all([
        fallback.listAudit(query, actor),
        apiFetch<unknown[]>('/api/v1/admin/audit-trail'),
      ])
      return mockAudit
    },
  })
}

import { USE_LIVE_API } from '@/services/api/apiClient'
import { ApiSearchService } from '@/services/api/ApiSearchService'
import { SEARCH_RECORDS } from '@/mocks/fixtures/search.fixture'
import { adminRepository } from '@/mocks/repositories/adminRepository'
import type { SearchService, SearchResultItem } from '@/services/contracts/SearchService'
import { SEARCH_GROUP_ORDER } from '@/services/contracts/SearchService'
import { DEMO_ROLE_LABELS } from '@/types/auth'

const LATENCY_MS = 150

/**
 * Phase 6A — Administration results are DERIVED from the live admin
 * repository (users, teams, workflows) so session-provisioned demo users are
 * searchable alongside the seeded 17 §19 identities. Destination screens
 * apply their own §19 gating.
 */
function adminResults(q: string): SearchResultItem[] {
  const out: SearchResultItem[] = []
  adminRepository
    .listUsers()
    .filter(
      (u) =>
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.staffId.toLowerCase().includes(q) ||
        u.jobTitle.toLowerCase().includes(q),
    )
    .forEach((u) =>
      out.push({
        id: `admin-user-${u.id}`,
        group: 'Administration',
        title: u.displayName,
        subtitle: `${u.staffId} · ${DEMO_ROLE_LABELS[u.roles[0]]} · ${u.department}`,
        path: `/app/admin/users/${u.id}`,
      }),
    )
  adminRepository
    .listTeams()
    .filter((t) => t.name.toLowerCase().includes(q) || t.leadName.toLowerCase().includes(q))
    .forEach((t) =>
      out.push({
        id: `admin-team-${t.id}`,
        group: 'Administration',
        title: t.name,
        subtitle: `Supervisory team · lead ${t.leadName} · ${t.institutionIds.length} portfolio institution(s)`,
        path: '/app/admin/teams',
      }),
    )
  adminRepository
    .listWorkflows()
    .filter((w) => w.name.toLowerCase().includes(q))
    .forEach((w) =>
      out.push({
        id: `admin-workflow-${w.id}`,
        group: 'Administration',
        title: w.name,
        subtitle: `Workflow · ${w.module} · v${w.version}`,
        path: '/app/admin/workflows',
      }),
    )
  return out
}

export class MockSearchService implements SearchService {
  async search(query: string): Promise<SearchResultItem[]> {
    await new Promise<void>((resolve) => setTimeout(resolve, LATENCY_MS))
    const q = query.trim().toLowerCase()
    if (q.length < 2) return []
    const matches = SEARCH_RECORDS.filter(
      (r) => r.title.toLowerCase().includes(q) || r.subtitle.toLowerCase().includes(q),
    )
    return [...matches, ...adminResults(q)].sort(
      (a, b) => SEARCH_GROUP_ORDER.indexOf(a.group) - SEARCH_GROUP_ORDER.indexOf(b.group),
    )
  }
}

export const searchService: SearchService = USE_LIVE_API
  ? new ApiSearchService()
  : new MockSearchService()

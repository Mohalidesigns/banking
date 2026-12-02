import { apiFetch } from '@/services/api/apiClient'
import type { SearchEntityGroup, SearchResultItem, SearchService } from '@/services/contracts/SearchService'

interface BackendSearchHit {
  group: string
  id: string
  title: string
  subtitle: string
  route: string
}

export class ApiSearchService implements SearchService {
  async search(query: string): Promise<SearchResultItem[]> {
    const q = query.trim()
    if (q.length < 2) return []
    const hits = await apiFetch<BackendSearchHit[]>(`/api/v1/search?q=${encodeURIComponent(q)}`)
    return hits.map((h) => ({
      id: h.id,
      group: (h.group === 'Work Queue' ? 'Examinations' : h.group) as SearchEntityGroup,
      title: h.title,
      subtitle: h.subtitle,
      path: h.route,
    }))
  }
}

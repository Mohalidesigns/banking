import { apiFetch } from '@/services/api/apiClient'
import type {
  WorkActor,
  WorkQueueCounts,
  WorkQueueQuery,
  WorkQueueService,
} from '@/services/contracts/WorkQueueService'
import { MockWorkQueueService } from '@/services/mock/MockWorkQueueService'
import type { Priority } from '@/types/common'
import type { WorkItem, WorkItemStatus, WorkItemType } from '@/types/supervision'

interface BackendWorkItem {
  id: string
  itemType: string
  title: string
  institutionId: string
  referenceCode?: string
  targetRoute?: string
  priority: string
  dueDate: string
  status: string
  assigneeId?: string
  assigneeName?: string
  notes?: string
}

function normalizeWorkItemType(raw: string): WorkItemType {
  const key = raw.trim().toLowerCase().replace(/[\s_]+/g, '-')
  const valid: WorkItemType[] = [
    'examination',
    'procedure',
    'evidence-review',
    'finding-review',
    'management-response',
    'report-approval',
    'corrective-action',
    'information-request',
    'return-validation',
  ]
  return valid.includes(key as WorkItemType) ? (key as WorkItemType) : 'examination'
}

function toWorkItem(w: BackendWorkItem): WorkItem {
  const assignee = w.assigneeName ?? 'Unassigned'
  return {
    id: w.id,
    type: normalizeWorkItemType(w.itemType),
    title: w.title,
    institutionId: w.institutionId,
    relatedRef: w.referenceCode,
    link: w.targetRoute || '/app/my-work',
    priority: w.priority as Priority,
    dueDate: w.dueDate,
    status: w.status as WorkItemStatus,
    assignedToId: w.assigneeId ?? '',
    assignedToName: assignee,
    notes: w.notes
      ? [{ id: `${w.id}-note`, author: assignee, at: new Date().toISOString(), text: w.notes }]
      : [],
  }
}

export class ApiWorkQueueService implements WorkQueueService {
  private readonly fallback = new MockWorkQueueService()

  async list(query: WorkQueueQuery): Promise<WorkItem[]> {
    const raw = await apiFetch<BackendWorkItem[]>('/api/v1/work-queue')
    const today = new Date().toISOString().slice(0, 10)
    const q = (query.search ?? '').trim().toLowerCase()
    return raw
      .map(toWorkItem)
      .filter((w) => {
        if (query.type && w.type !== query.type) return false
        if (query.priority && w.priority !== query.priority) return false
        if (query.status && w.status !== query.status) return false
        if (query.institutionId && w.institutionId !== query.institutionId) return false
        if (q && !`${w.title} ${w.relatedRef ?? ''}`.toLowerCase().includes(q)) return false
        if (query.due === 'overdue' && !(w.dueDate < today && w.status !== 'Completed')) return false
        if (query.due === 'today' && !(w.dueDate === today && w.status !== 'Completed')) return false
        if (query.due === 'upcoming' && !(w.dueDate > today && w.status !== 'Completed')) return false
        return true
      })
  }

  async counts(actor: WorkActor): Promise<WorkQueueCounts> {
    const items = await this.list({})
    const today = new Date().toISOString().slice(0, 10)
    const unfinished = items.filter((w) => w.status !== 'Completed')
    void actor
    return {
      total: items.length,
      open: items.filter((w) => w.status === 'Open').length,
      inProgress: items.filter((w) => w.status === 'In Progress').length,
      overdue: unfinished.filter((w) => w.dueDate < today).length,
      dueToday: unfinished.filter((w) => w.dueDate === today).length,
      upcoming: unfinished.filter((w) => w.dueDate > today).length,
    }
  }

  async setStatus(id: string, status: WorkItemStatus): Promise<WorkItem> {
    const updated = await apiFetch<BackendWorkItem>(`/api/v1/work-queue/${id}/status`, {
      method: 'POST',
      body: JSON.stringify({ status }),
    })
    return toWorkItem(updated)
  }

  async reassign(id: string, assigneeId: string, assigneeName: string, actor: WorkActor): Promise<WorkItem> {
    return this.fallback.reassign(id, assigneeId, assigneeName, actor)
  }

  async addNote(id: string, text: string): Promise<WorkItem> {
    const current = (await this.list({})).find((w) => w.id === id)
    const updated = await apiFetch<BackendWorkItem>(`/api/v1/work-queue/${id}/status`, {
      method: 'POST',
      body: JSON.stringify({ status: current?.status ?? 'In Progress', note: text }),
    })
    return toWorkItem(updated)
  }

  async listColleagues() {
    return this.fallback.listColleagues()
  }
}

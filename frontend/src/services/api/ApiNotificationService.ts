import { apiFetch } from '@/services/api/apiClient'
import type { NotificationService } from '@/services/contracts/NotificationService'
import { MockNotificationService } from '@/services/mock/MockNotificationService'
import type { Notification, NotificationCategory, NotificationSeverity } from '@/types/common'

interface BackendNotification {
  id: string
  category: string
  severity: string
  title: string
  body: string
  targetRoute?: string
  read: boolean
  createdAt: string
}

function toNotification(n: BackendNotification): Notification {
  return {
    id: n.id,
    category: n.category as NotificationCategory,
    severity: n.severity as NotificationSeverity,
    title: n.title,
    body: n.body,
    createdAt: n.createdAt,
    read: n.read,
    link: n.targetRoute,
  }
}

export class ApiNotificationService implements NotificationService {
  private readonly fallback = new MockNotificationService()

  async list(): Promise<Notification[]> {
    const rows = await apiFetch<BackendNotification[]>('/api/v1/notifications')
    return rows.map(toNotification)
  }

  async unreadCount(): Promise<number> {
    const items = await this.list()
    return items.filter((n) => !n.read).length
  }

  async markRead(id: string): Promise<Notification[]> {
    await apiFetch(`/api/v1/notifications/${id}/read`, { method: 'POST' })
    return this.list()
  }

  async markUnread(id: string): Promise<Notification[]> {
    return this.fallback.markUnread(id)
  }

  async markAllRead(): Promise<Notification[]> {
    await apiFetch('/api/v1/notifications/read-all', { method: 'POST' })
    return this.list()
  }

  async push(input: Parameters<NotificationService['push']>[0]): Promise<Notification[]> {
    return this.fallback.push(input)
  }

  async resetDemoData(): Promise<Notification[]> {
    return this.fallback.resetDemoData()
  }
}

import { useMemo, useState } from 'react'
import { useLoadEffect } from '@/hooks/useLoadEffect'
import { useNavigate } from 'react-router'
import {
  ArrowRight,
  Bell,
  BellOff,
  CalendarClock,
  CheckCheck,
  CircleAlert,
  Inbox,
  MailCheck,
  Scale,
  ShieldAlert,
  Siren,
  TriangleAlert,
  Wrench,
} from 'lucide-react'
import { EmptyState, LoadingSkeleton } from '@/components/feedback/States'
import { toast } from '@/components/feedback/toastStore'
import { StatusBadge } from '@/components/ui/Badges'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { AdminPill } from '@/features/admin/panels'
import { can } from '@/config/roles'
import { useActor } from '@/hooks/useActor'
import { useNotificationStore } from '@/store/notificationStore'
import type { Notification, NotificationCategory } from '@/types/common'
import { formatRelativeTime } from '@/utils/datetime'
import { cx } from '@/utils/cx'

/**
 * Notifications centre (Spec §16). Full-page view over the SAME
 * NotificationService/notificationStore that drives the topbar bell —
 * categories match the existing Notification contract exactly. Adds the
 * §16 interactions the bell panel cannot carry: category filters, unread
 * filter, mark read/unread per item, mark all read, and open-related-record
 * navigation. Authority-wide subscription configuration lives on the admin
 * Notification Settings screen; personal preferences on My Profile (§14.11).
 */

const CATEGORY_META: Record<NotificationCategory, { label: string; icon: typeof Bell; tone: string }> = {
  'task-assigned': { label: 'Tasks assigned', icon: Inbox, tone: 'bg-tint-blue text-primary' },
  'review-required': { label: 'Review required', icon: MailCheck, tone: 'bg-tint-purple text-purple' },
  'approval-required': { label: 'Approval required', icon: Scale, tone: 'bg-tint-green text-success' },
  'return-deadline': { label: 'Regulatory return deadlines', icon: CalendarClock, tone: 'bg-tint-orange text-warning' },
  'information-request-deadline': { label: 'Information request deadlines', icon: CircleAlert, tone: 'bg-tint-orange text-warning' },
  'early-warning': { label: 'Early warning escalations', icon: Siren, tone: 'bg-tint-red text-error' },
  'corrective-action-overdue': { label: 'Corrective action overdue', icon: TriangleAlert, tone: 'bg-tint-red text-error' },
  system: { label: 'System notifications', icon: Wrench, tone: 'bg-page text-ink-secondary' },
}

const SEVERITY_TONES: Record<Notification['severity'], string> = {
  info: 'border-line',
  warning: 'border-warning/50',
  critical: 'border-error/50',
}

const CATEGORIES = Object.keys(CATEGORY_META) as NotificationCategory[]

export function NotificationsPage() {
  const navigate = useNavigate()
  const actor = useActor()
  const canConfigure = can(actor.actorRole, 'manage-notification-settings')

  const { notifications, loaded, loading, refresh, markRead, markUnread, markAllRead } = useNotificationStore()
  const [fCategory, setFCategory] = useState<NotificationCategory | ''>('')
  const [unreadOnly, setUnreadOnly] = useState(false)

  useLoadEffect(refresh)

  const rows = useMemo(
    () =>
      notifications
        .filter((n) => !fCategory || n.category === fCategory)
        .filter((n) => !unreadOnly || !n.read),
    [notifications, fCategory, unreadOnly],
  )

  const unread = notifications.filter((n) => !n.read).length

  const countsByCategory = useMemo(() => {
    const map = new Map<NotificationCategory, number>()
    notifications.forEach((n) => map.set(n.category, (map.get(n.category) ?? 0) + (n.read ? 0 : 1)))
    return map
  }, [notifications])

  const open = async (n: Notification) => {
    if (!n.read) await markRead(n.id)
    if (n.link) navigate(n.link)
  }

  return (
    <div>
      <PageHeader
        title="Notifications"
        subtitle={
          <span className="flex flex-wrap items-center gap-x-2">
            <span>
              Your demo notification feed — the same §16 categories as the topbar bell
              {unread > 0 && <span className="ml-1 font-semibold text-primary">· {unread} unread</span>}
            </span>
            <AdminPill label="Demo feed — no real alerts" />
          </span>
        }
        actions={
          <>
            {canConfigure && (
              <Button variant="outline" iconLeft={<BellOff className="h-3.5 w-3.5" />} onClick={() => navigate('/app/admin/notification-settings')}>
                Subscription settings
              </Button>
            )}
            <Button
              variant="primary"
              iconLeft={<CheckCheck className="h-3.5 w-3.5" />}
              disabled={unread === 0}
              onClick={() => {
                void markAllRead()
                toast.success('Demo action completed', 'All notifications marked read for this prototype session.')
              }}
            >
              Mark all read
            </Button>
          </>
        }
      />

      {/* Category filter chips */}
      <div className="mb-4 flex flex-wrap items-center gap-2" role="group" aria-label="Filter notifications by category">
        <button
          type="button"
          onClick={() => setFCategory('')}
          aria-pressed={fCategory === ''}
          className={cx(
            'cursor-pointer rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-colors',
            fCategory === '' ? 'border-primary bg-primary text-white' : 'border-line bg-card text-ink-secondary hover:bg-page',
          )}
        >
          All ({notifications.length})
        </button>
        {CATEGORIES.map((c) => {
          const meta = CATEGORY_META[c]
          const count = countsByCategory.get(c) ?? 0
          const Icon = meta.icon
          return (
            <button
              key={c}
              type="button"
              onClick={() => setFCategory(fCategory === c ? '' : c)}
              aria-pressed={fCategory === c}
              className={cx(
                'flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-colors',
                fCategory === c ? 'border-primary bg-primary text-white' : 'border-line bg-card text-ink-secondary hover:bg-page',
              )}
            >
              <Icon className="h-3 w-3" aria-hidden="true" />
              {meta.label}
              {count > 0 && (
                <span className={cx('rounded-full px-1.5 text-[9px]', fCategory === c ? 'bg-white/20 text-white' : 'bg-tint-blue text-primary')}>
                  {count}
                </span>
              )}
            </button>
          )
        })}
        <label className="ml-auto flex cursor-pointer items-center gap-1.5 text-[11px] font-semibold text-ink-secondary">
          <input
            type="checkbox"
            className="h-3.5 w-3.5 cursor-pointer rounded border-gray-300 accent-primary"
            checked={unreadOnly}
            onChange={(e) => setUnreadOnly(e.target.checked)}
          />
          Unread only
        </label>
      </div>

      {!loaded || loading ? (
        <LoadingSkeleton rows={6} className="rounded-xl border border-line bg-card" />
      ) : rows.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            title={unreadOnly || fCategory ? 'No notifications match' : 'No notifications yet'}
            description={
              unreadOnly || fCategory
                ? 'Adjust the filters — demo notifications arrive from module workflows (reports routed, alerts escalated, provisioning events) during the session.'
                : 'Demo notifications arrive from module workflows during the prototype session. Reset demo data restores the seeded feed.'
            }
            action={
              unreadOnly || fCategory
                ? { label: 'Clear filters', onClick: () => { setFCategory(''); setUnreadOnly(false) } }
                : undefined
            }
          />
        </Card>
      ) : (
        <ul className="space-y-3" aria-label="Notifications">
          {rows.map((n) => {
            const meta = CATEGORY_META[n.category]
            const Icon = meta.icon
            return (
              <li key={n.id}>
                <Card
                  className={cx(
                    'border-l-4 p-4 transition-colors',
                    SEVERITY_TONES[n.severity],
                    !n.read && 'bg-tint-blue/30',
                  )}
                >
                  <div className="flex items-start gap-3">
                    <span aria-hidden="true" className={cx('flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px]', meta.tone)}>
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className={cx('text-[13px]', n.read ? 'font-medium text-ink-secondary' : 'font-semibold text-ink')}>
                          {n.title}
                        </p>
                        {!n.read && <span className="h-2 w-2 shrink-0 rounded-full bg-primary" aria-label="Unread" />}
                        <StatusBadge
                          status={n.severity}
                          tone={n.severity === 'critical' ? 'overdue' : n.severity === 'warning' ? 'fieldwork' : 'planning'}
                        />
                        <span className="rounded-full bg-page px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-ink-tertiary">
                          {meta.label}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-ink-secondary">{n.body}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-3">
                        <span className="text-[10px] text-ink-tertiary">{formatRelativeTime(n.createdAt)}</span>
                        {n.link ? (
                          <button
                            type="button"
                            className="flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
                            onClick={() => void open(n)}
                          >
                            Open related record <ArrowRight className="h-3 w-3" aria-hidden="true" />
                          </button>
                        ) : (
                          <span className="flex items-center gap-1 text-[10px] text-ink-tertiary">
                            <ShieldAlert className="h-3 w-3" aria-hidden="true" /> No related record
                          </span>
                        )}
                        <button
                          type="button"
                          className="cursor-pointer text-[11px] font-semibold text-ink-secondary hover:underline"
                          onClick={() => void (n.read ? markUnread(n.id) : markRead(n.id))}
                        >
                          {n.read ? 'Mark unread' : 'Mark read'}
                        </button>
                      </div>
                    </div>
                  </div>
                </Card>
              </li>
            )
          })}
        </ul>
      )}

      <p className="mt-6 flex items-start gap-2 rounded-lg bg-page p-3 text-[10px] leading-relaxed text-ink-tertiary">
        <Bell className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          This feed is a prototype simulation (§16/§17.4): notifications are raised by demo workflow actions in the
          current browser session only — no real alerts, emails or SMS are ever sent. Read state resets via Command
          Centre → Refresh demo data. Personal preferences live on My Profile; authority-wide subscriptions on the
          admin Notification Settings screen.
        </span>
      </p>
    </div>
  )
}

import { useCallback, useState } from 'react'
import { useLoadEffect } from '@/hooks/useLoadEffect'
import { Link } from 'react-router'
import { BellRing, BellOff } from 'lucide-react'
import { LoadingSkeleton } from '@/components/feedback/States'
import { toast } from '@/components/feedback/toastStore'
import { Checkbox, Toggle } from '@/components/forms/FormControls'
import { Button } from '@/components/ui/Button'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { AdminHonestyFooter, AdminPill, PermissionNote } from '@/features/admin/panels'
import { can } from '@/config/roles'
import { useActor } from '@/hooks/useActor'
import { adminService } from '@/services/registry'
import { DemoPermissionError } from '@/services/contracts/errors'
import { isInstitutionRole } from '@/types/auth'
import type { NotificationChannel, NotificationSubscription } from '@/types/admin'

/**
 * Notification Settings (Spec §16 / §14, admin side). Configures which of
 * the eight §16 notification categories demo-subscribe, on which channels,
 * with quiet-hours suppression. Session-only and labelled — the 'email
 * (simulated)' and 'sms (simulated)' channels never send anything real
 * (§17.4). Gated by manage-notification-settings.
 */

const CHANNELS: NotificationChannel[] = ['in-app', 'email (simulated)', 'sms (simulated)']

const CATEGORY_DESCRIPTIONS: Record<string, string> = {
  'task-assigned': 'Work-queue assignments, examination allocations and provisioning tasks.',
  'review-required': 'Findings, returns, reports and evidence awaiting a review-tier decision.',
  'approval-required': 'Items routed to the approval tier (results, reports, enforcement, closure).',
  'return-deadline': 'Regulatory return deadlines and overdue submission chasers.',
  'information-request-deadline': 'Information-request response deadlines raised during fieldwork.',
  'early-warning': 'Early-warning alert escalations from off-site surveillance.',
  'corrective-action-overdue': 'Corrective action plans past their target or escalation dates.',
  system: 'Prototype-session reminders and demo workflow notifications.',
}

export function NotificationSettingsPage() {
  const actor = useActor()
  const canManage = can(actor.actorRole, 'manage-notification-settings')
  const institutionActor = isInstitutionRole(actor.actorRole)

  const [subscriptions, setSubscriptions] = useState<NotificationSubscription[] | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const list = await adminService.listSubscriptions()
    setSubscriptions(list)
  }, [])

  useLoadEffect(load)

  const update = async (
    category: NotificationSubscription['category'],
    patch: Partial<Pick<NotificationSubscription, 'subscribed' | 'channels' | 'quietHours'>>,
  ) => {
    setBusy(true)
    try {
      const next = await adminService.setSubscription(category, patch, actor)
      setSubscriptions(next)
      setBusy(false)
    } catch (err) {
      setBusy(false)
      if (err instanceof DemoPermissionError) toast.error('Demo permission denied', err.message)
      else toast.error('Demo action failed', err instanceof Error ? err.message : 'prototype error')
    }
  }

  const subscribedCount = (subscriptions ?? []).filter((s) => s.subscribed).length

  if (institutionActor) {
    return (
      <div>
        <PageHeader title="Notification Settings" subtitle="Regulator-only administration screen (Spec §16)" />
        <PermissionNote action="manage-notification-settings" />
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        title="Notification Settings"
        subtitle={
          <span className="flex flex-wrap items-center gap-x-2">
            <span>Which §16 categories demo-subscribe — authority-wide prototype configuration</span>
            <AdminPill />
          </span>
        }
        actions={
          <Button variant="outline" onClick={() => toast.info('Demo tip', 'Personal per-user preferences live on My Profile → Notification preferences (§14.11).')}>
            Personal preferences
          </Button>
        }
      />

      {!canManage && (
        <div className="mb-4">
          <PermissionNote
            action="manage-notification-settings"
            hint="Authority-wide subscription configuration is reserved for the System Administrator and Director demo roles. You can review the current subscriptions below."
          />
        </div>
      )}

      {subscriptions === null ? (
        <LoadingSkeleton rows={8} className="rounded-xl border border-line bg-card" />
      ) : (
        <Card>
          <CardHeader
            title="Category subscriptions"
            subtitle={`${subscribedCount} of ${subscriptions.length} categories demo-subscribed`}
            action={<BellRing className="h-4 w-4 text-ink-tertiary" aria-hidden="true" />}
          />
          <CardBody>
            <ul className="divide-y divide-line-light">
              {subscriptions.map((s) => (
                <li key={s.category} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 text-xs font-semibold text-ink">
                        {s.subscribed ? (
                          <BellRing className="h-3.5 w-3.5 shrink-0 text-success" aria-hidden="true" />
                        ) : (
                          <BellOff className="h-3.5 w-3.5 shrink-0 text-ink-tertiary" aria-hidden="true" />
                        )}
                        {s.label}
                        <span className="rounded bg-page px-1.5 py-0.5 font-mono text-[9px] text-ink-tertiary">{s.category}</span>
                      </p>
                      <p className="mt-1 text-[11px] leading-relaxed text-ink-secondary">{CATEGORY_DESCRIPTIONS[s.category]}</p>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-4">
                      <div className="flex gap-3">
                        {CHANNELS.map((ch) => (
                          <Checkbox
                            key={ch}
                            label={<span className="text-[11px]">{ch}</span>}
                            checked={s.channels.includes(ch)}
                            disabled={!canManage || busy}
                            onChange={() => {
                              const channels = s.channels.includes(ch)
                                ? s.channels.filter((c) => c !== ch)
                                : [...s.channels, ch]
                              void update(s.category, { channels })
                            }}
                          />
                        ))}
                      </div>
                      <div className="w-44">
                        <Toggle
                          label={<span className="text-[11px]">Quiet hours</span>}
                          checked={s.quietHours}
                          disabled={!canManage || busy}
                          onCheckedChange={(v) => void update(s.category, { quietHours: v })}
                        />
                      </div>
                      <Toggle
                        label={<span className="text-[11px] font-semibold">{s.subscribed ? 'Subscribed' : 'Muted'}</span>}
                        checked={s.subscribed}
                        disabled={!canManage || busy}
                        onCheckedChange={(v) => void update(s.category, { subscribed: v })}
                      />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <p className="mt-4 rounded-lg bg-page p-3 text-[10px] leading-relaxed text-ink-tertiary">
              Channels marked “(simulated)” never send anything — they only label how a production deployment would
              deliver the category (§17.4). Changes apply to the demo notification feed for this prototype session
              and reset via Command Centre → Refresh demo data. Personal notification preferences live on{' '}
              <Link to="/app/profile" className="font-semibold text-primary hover:underline">My Profile</Link>; the
              live feed is on <Link to="/app/notifications" className="font-semibold text-primary hover:underline">Notifications</Link>.
            </p>
          </CardBody>
        </Card>
      )}

      <AdminHonestyFooter />
    </div>
  )
}

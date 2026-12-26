import { useCallback, useMemo, useState } from 'react'
import { useLoadEffect } from '@/hooks/useLoadEffect'
import { Link } from 'react-router'
import {
  BadgeCheck,
  Building2,
  Fingerprint,
  KeyRound,
  Monitor,
  ShieldCheck,
  Sliders,
  UserCog,
} from 'lucide-react'
import { LoadingSkeleton } from '@/components/feedback/States'
import { toast } from '@/components/feedback/toastStore'
import { Select, Toggle } from '@/components/forms/FormControls'
import { StatusBadge } from '@/components/ui/Badges'
import { Button } from '@/components/ui/Button'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { UserAvatar } from '@/components/ui/UserAvatar'
import { AccountStatusBadge, AdminPill, MfaBadge } from '@/features/admin/panels'
import { can, getRoleProfile } from '@/config/roles'
import { useActor } from '@/hooks/useActor'
import { adminService } from '@/services/registry'
import { DemoPermissionError } from '@/services/contracts/errors'
import { DEMO_ROLE_LABELS } from '@/types/auth'
import type { AdminUser, ProfileAppearance, ProfileNotificationPreference } from '@/types/admin'
import { formatDate } from '@/utils/datetime'

/**
 * My Profile (Spec §14.11) — the signed-in demo identity's own record:
 * personal details, job information, department & team, roles, assigned
 * portfolio, notification preferences, appearance preferences, security
 * information (mock) and recent activity. Read from the SAME admin user
 * record administered on §14.1/§14.2; preference edits are session-only
 * (manage-own-profile, every regulator role). Institution portal identities
 * never reach this route (RegulatorLayout redirects them to the portal).
 */

const CATEGORY_LABELS: Record<string, string> = {
  'task-assigned': 'Tasks assigned',
  'review-required': 'Review required',
  'approval-required': 'Approval required',
  'return-deadline': 'Regulatory return deadlines',
  'information-request-deadline': 'Information request deadlines',
  'early-warning': 'Early warning escalations',
  'corrective-action-overdue': 'Corrective action overdue',
  system: 'System notifications',
}

export function MyProfilePage() {
  const actor = useActor()
  const canEdit = can(actor.actorRole, 'manage-own-profile')

  const [user, setUser] = useState<AdminUser | null | undefined>(undefined)
  const [teams, setTeams] = useState<Array<{ id: string; name: string; department: string }>>([])
  const [prefs, setPrefs] = useState<{ notifications: ProfileNotificationPreference[]; appearance: ProfileAppearance } | null>(null)
  const [effectiveCount, setEffectiveCount] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const [found, teamList, p] = await Promise.all([
      adminService.getUser(actor.actorId),
      adminService.listTeams(),
      adminService.getProfilePrefs(actor.actorId),
    ])
    setUser(found ?? null)
    setTeams(teamList.map((t) => ({ id: t.id, name: t.name, department: t.department })))
    setPrefs(p)
    const eff = await adminService.effectivePermissionsForUser(actor.actorId)
    setEffectiveCount(eff.length)
  }, [actor.actorId])

  useLoadEffect(load)

  const profile = getRoleProfile(actor.actorRole)

  const savePrefs = async (next: { notifications: ProfileNotificationPreference[]; appearance: ProfileAppearance }, label: string) => {
    setPrefs(next)
    setBusy(true)
    try {
      await adminService.saveProfilePrefs(actor.actorId, next, actor)
      setBusy(false)
      toast.success('Saved in prototype session', `${label} updated for this demo identity — session-only (§17.4).`)
    } catch (err) {
      setBusy(false)
      if (err instanceof DemoPermissionError) toast.error('Demo permission denied', err.message)
      else toast.error('Demo action failed', err instanceof Error ? err.message : 'prototype error')
    }
  }

  const toggleCategory = (category: string, key: 'email' | 'inApp') => {
    if (!prefs) return
    void savePrefs(
      {
        ...prefs,
        notifications: prefs.notifications.map((n) => (n.category === category ? { ...n, [key]: !n[key] } : n)),
      },
      'Notification preferences',
    )
  }

  const setAppearance = (patch: Partial<ProfileAppearance>) => {
    if (!prefs) return
    void savePrefs({ ...prefs, appearance: { ...prefs.appearance, ...patch } }, 'Appearance preferences')
  }

  const userTeams = useMemo(
    () => (user ? teams.filter((t) => user.teamIds.includes(t.id)) : []),
    [user, teams],
  )

  if (user === undefined || prefs === null) {
    return (
      <div>
        <PageHeader title="My Profile" subtitle="Your demo identity record (Spec §14.11)" />
        <LoadingSkeleton rows={8} className="rounded-xl border border-line bg-card" />
      </div>
    )
  }

  // The session identity always maps to one of the 17 seeded admin users;
  // if a switched role somehow has no record, fall back to session fields.
  const name = user?.displayName ?? actor.actorName
  const initials = user?.initials ?? actor.actorName.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase()

  return (
    <div>
      <PageHeader
        title={
          <span className="flex items-center gap-3">
            <UserAvatar initials={initials} name={name} size={40} />
            <span>
              {name}
              {user && <span className="ml-2 font-mono text-xs font-normal text-ink-tertiary">{user.staffId}</span>}
            </span>
          </span>
        }
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            <span>{user?.jobTitle ?? actor.actorName}</span>
            {user && <AccountStatusBadge status={user.accountStatus} />}
            <span className="rounded-full bg-tint-blue px-2 py-0.5 text-[10px] font-semibold text-primary">
              {DEMO_ROLE_LABELS[actor.actorRole]}
            </span>
            <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-accent-dark">
              DEMO ROLE — NOT SECURE AUTHENTICATION
            </span>
          </span>
        }
        breadcrumbs={[{ label: 'My Profile' }]}
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {/* Personal details */}
        <Card>
          <CardHeader title="Personal details" subtitle="§14.11 — from your demo identity record" action={<UserCog className="h-4 w-4 text-ink-tertiary" aria-hidden="true" />} />
          <CardBody>
            <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-xs sm:grid-cols-2">
              <Field term="Full name" value={name} />
              <Field term="Work email" value={user?.email ?? '—'} />
              <Field term="Phone" value={user?.phone ?? '—'} />
              <Field term="Staff ID" value={user?.staffId ?? '—'} mono />
              <Field term="User type" value={user?.userType ?? 'regulator-staff'} />
              <Field term="Clearance" value={user?.dataClassificationClearance ?? '—'} />
            </dl>
            {canEdit ? (
              <p className="mt-3 text-[11px] text-ink-secondary">
                Identity fields are administered on{' '}
                {user ? (
                  <Link to={`/app/admin/users/${user.id}`} className="font-semibold text-primary hover:underline">
                    your user detail record →
                  </Link>
                ) : (
                  'the User Management screen'
                )}{' '}
                (manage-users permission).
              </p>
            ) : (
              <p className="mt-3 text-[11px] text-ink-secondary">
                Identity changes are administered by the System Administrator (Spec §14.2).
              </p>
            )}
          </CardBody>
        </Card>

        {/* Job information */}
        <Card>
          <CardHeader title="Job information" subtitle="Role, department & team" action={<Building2 className="h-4 w-4 text-ink-tertiary" aria-hidden="true" />} />
          <CardBody className="space-y-3">
            <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-xs sm:grid-cols-2">
              <Field term="Job title" value={user?.jobTitle ?? '—'} />
              <Field term="Department" value={user?.department ?? '—'} />
              <Field term="Supervisor" value={user?.supervisorName ?? '—'} />
              <Field term="Scope (§19)" value={profile.scope} />
            </dl>
            <div>
              <p className="text-[10px] uppercase tracking-wide text-ink-tertiary">Team membership</p>
              {userTeams.length === 0 ? (
                <p className="mt-1 text-xs text-ink-secondary">Not assigned to a supervisory team.</p>
              ) : (
                <ul className="mt-1 space-y-1">
                  {userTeams.map((t) => (
                    <li key={t.id} className="text-xs text-ink">
                      {t.name} <span className="text-ink-tertiary">· {t.department}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wide text-ink-tertiary">Assigned portfolio</p>
              <p className="mt-1 text-xs text-ink-secondary">{user?.portfolioLabel ?? '—'}</p>
            </div>
          </CardBody>
        </Card>

        {/* Roles */}
        <Card>
          <CardHeader
            title="Roles & effective permissions"
            subtitle="Derived live from the §19 matrix"
            action={<ShieldCheck className="h-4 w-4 text-ink-tertiary" aria-hidden="true" />}
          />
          <CardBody className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-tint-blue px-2.5 py-1 text-[11px] font-semibold text-primary">
                {DEMO_ROLE_LABELS[actor.actorRole]}
              </span>
              <StatusBadge status={profile.canApprove ? 'Approval tier' : 'Never approves'} tone={profile.canApprove ? 'active' : 'draft'} />
              <StatusBadge status={profile.canExport ? 'Can export' : 'No export'} tone={profile.canExport ? 'planning' : 'draft'} />
              {effectiveCount !== null && <AdminPill label={`${effectiveCount} effective permissions`} />}
            </div>
            {profile.restrictedAreas.length > 0 && (
              <div>
                <p className="text-[10px] uppercase tracking-wide text-ink-tertiary">Restricted areas</p>
                <ul className="mt-1 space-y-0.5">
                  {profile.restrictedAreas.map((r) => (
                    <li key={r} className="text-[11px] text-ink-secondary">• {r}</li>
                  ))}
                </ul>
              </div>
            )}
            <Link to="/app/admin/permissions" className="inline-block text-xs font-semibold text-primary hover:underline">
              View the permission matrix →
            </Link>
          </CardBody>
        </Card>

        {/* Security information (mock) */}
        <Card>
          <CardHeader title="Security information (mock)" subtitle="No real credentials exist in the prototype (§17.4)" action={<KeyRound className="h-4 w-4 text-ink-tertiary" aria-hidden="true" />} />
          <CardBody className="space-y-3">
            <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-xs sm:grid-cols-2">
              <div>
                <dt className="text-[10px] uppercase tracking-wide text-ink-tertiary">MFA status</dt>
                <dd className="mt-1">{user ? <MfaBadge status={user.mfaStatus} /> : '—'}</dd>
              </div>
              <Field term="Authentication method" value={user?.authenticationMethod ?? 'Password + MFA (demo)'} />
              <Field term="Session policy" value={user?.sessionPolicy ?? 'Standard (12h idle timeout)'} />
              <Field term="Last login (mock)" value={user?.lastLogin ? formatDate(user.lastLogin) : 'First session'} />
              <Field term="Access review" value={user?.accessReviewDate ? formatDate(user.accessReviewDate) : '—'} />
              <Field term="Account since" value={user ? formatDate(user.createdDate) : '—'} />
            </dl>
            <div>
              <p className="text-[10px] uppercase tracking-wide text-ink-tertiary">Recent sessions (mock)</p>
              {user && user.sessions.length > 0 ? (
                <ul className="mt-1 space-y-1">
                  {user.sessions.slice(0, 3).map((s) => (
                    <li key={s.id} className="flex flex-wrap items-center gap-2 text-[11px] text-ink-secondary">
                      <Monitor className="h-3 w-3 shrink-0" aria-hidden="true" />
                      {s.device} · <span className="font-mono">{s.ip}</span> · {formatDate(s.at)}
                      <StatusBadge status={s.outcome} tone={s.outcome === 'Success' ? 'active' : s.outcome === 'Blocked' ? 'overdue' : 'fieldwork'} />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-[11px] text-ink-secondary">No prior sessions — provisioned this prototype session.</p>
              )}
            </div>
          </CardBody>
        </Card>

        {/* Notification preferences */}
        <Card>
          <CardHeader
            title="Notification preferences"
            subtitle="Personal per-category preferences (§14.11 / §16)"
            action={<BadgeCheck className="h-4 w-4 text-ink-tertiary" aria-hidden="true" />}
          />
          <CardBody>
            <ul className="divide-y divide-line-light">
              {prefs.notifications.map((n) => (
                <li key={n.category} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="text-xs text-ink">{CATEGORY_LABELS[n.category] ?? n.category}</span>
                  <span className="flex shrink-0 items-center gap-3">
                    <label className="flex cursor-pointer items-center gap-1.5 text-[10px] text-ink-secondary">
                      <input
                        type="checkbox"
                        className="h-3.5 w-3.5 cursor-pointer rounded border-gray-300 accent-primary"
                        checked={n.email}
                        disabled={!canEdit || busy}
                        onChange={() => toggleCategory(n.category, 'email')}
                      />
                      Email (simulated)
                    </label>
                    <label className="flex cursor-pointer items-center gap-1.5 text-[10px] text-ink-secondary">
                      <input
                        type="checkbox"
                        className="h-3.5 w-3.5 cursor-pointer rounded border-gray-300 accent-primary"
                        checked={n.inApp}
                        disabled={!canEdit || busy}
                        onChange={() => toggleCategory(n.category, 'inApp')}
                      />
                      In-app
                    </label>
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[10px] leading-relaxed text-ink-tertiary">
              “Email (simulated)” never sends anything (§17.4). Authority-wide category subscriptions are configured
              on the <Link to="/app/admin/notification-settings" className="font-semibold text-primary hover:underline">admin Notification Settings</Link> screen.
            </p>
          </CardBody>
        </Card>

        {/* Appearance preferences */}
        <Card>
          <CardHeader title="Appearance preferences" subtitle="Session-only display preferences (§14.11)" action={<Sliders className="h-4 w-4 text-ink-tertiary" aria-hidden="true" />} />
          <CardBody className="space-y-4">
            <Select
              label="Layout density"
              options={[
                { value: 'Comfortable', label: 'Comfortable' },
                { value: 'Compact', label: 'Compact' },
              ]}
              value={prefs.appearance.density}
              disabled={!canEdit || busy}
              onChange={(e) => setAppearance({ density: e.target.value as ProfileAppearance['density'] })}
            />
            <Toggle
              label="Reduce motion"
              help="Mirrors the design system's reduced-motion support (DS §15)."
              checked={prefs.appearance.reduceMotion}
              disabled={!canEdit || busy}
              onCheckedChange={(v) => setAppearance({ reduceMotion: v })}
            />
            <Toggle
              label="High contrast"
              help="Demo preference — the design system already targets WCAG 2.1 AA contrast."
              checked={prefs.appearance.highContrast}
              disabled={!canEdit || busy}
              onCheckedChange={(v) => setAppearance({ highContrast: v })}
            />
            <p className="rounded-lg bg-page p-3 text-[10px] leading-relaxed text-ink-tertiary">
              <Fingerprint className="mr-1 inline h-3 w-3" aria-hidden="true" />
              Preferences persist only for this prototype session and reset via Command Centre → Refresh demo data.
              Brand colours and typography are locked by the design system (§14.10).
            </p>
          </CardBody>
        </Card>

        {/* Recent activity */}
        <Card className="xl:col-span-2">
          <CardHeader
            title="Recent activity"
            subtitle="Access reviews and account events from your demo record (§14.11)"
            action={
              can(actor.actorRole, 'view-audit-trail') ? (
                <Link to={`/app/admin/audit-trail?user=${encodeURIComponent(name)}`} className="text-xs font-semibold text-primary hover:underline">
                  Open audit trail →
                </Link>
              ) : undefined
            }
          />
          <CardBody>
            {user && user.accessReviews.length + user.sessions.length === 0 ? (
              <p className="text-xs text-ink-secondary">
                No activity recorded — this demo identity was provisioned during the current session.
              </p>
            ) : (
              <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
                {(user?.accessReviews ?? []).map((r) => (
                  <li key={r.id} className="rounded-lg bg-page p-3 text-xs">
                    <div className="flex items-center gap-2">
                      <StatusBadge status={r.outcome} tone={r.outcome === 'Certified' ? 'active' : 'planning'} />
                      <span className="font-semibold text-ink">Access review · {formatDate(r.reviewDate)}</span>
                    </div>
                    <p className="mt-1 text-[11px] text-ink-secondary">Reviewer {r.reviewerName}{r.note ? ` — ${r.note}` : ''}</p>
                  </li>
                ))}
                {(user?.sessions ?? []).slice(0, 2).map((s) => (
                  <li key={s.id} className="rounded-lg bg-page p-3 text-xs">
                    <div className="flex items-center gap-2">
                      <StatusBadge status={s.outcome} tone={s.outcome === 'Success' ? 'active' : s.outcome === 'Blocked' ? 'overdue' : 'fieldwork'} />
                      <span className="font-semibold text-ink">Sign-in · {formatDate(s.at)}</span>
                    </div>
                    <p className="mt-1 text-[11px] text-ink-secondary">{s.device} · <span className="font-mono">{s.ip}</span> · {s.location}</p>
                  </li>
                ))}
              </ul>
            )}
            <Button variant="ghost" size="sm" className="mt-3" onClick={() => toast.info('Demo tip', 'Full supervision history lives on each record — e.g. institution profiles, examination detail and the audit trail (for privileged roles).')}>
              Where is my supervisory history?
            </Button>
          </CardBody>
        </Card>
      </div>

      <p className="mt-6 rounded-lg bg-page p-3 text-[10px] leading-relaxed text-ink-tertiary">
        My Profile reads the same demo identity record that User Management administers (Spec §14.1/§14.2) — one
        story-world, no parallel profile dataset. All data is fictional (§17.5) and preference changes are
        session-only (§17.4).
      </p>
    </div>
  )
}

function Field({ term, value, mono }: { term: string; value: string; mono?: boolean }) {
  return (
    <div>
      <dt className="text-[10px] uppercase tracking-wide text-ink-tertiary">{term}</dt>
      <dd className={mono ? 'mt-0.5 font-mono text-[11px] text-ink' : 'mt-0.5 text-ink'}>{value}</dd>
    </div>
  )
}

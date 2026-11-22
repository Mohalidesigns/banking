import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import {
  ArrowLeft,
  Ban,
  KeyRound,
  Pencil,
  RotateCcw,
  ShieldCheck,
  UserCheck,
} from 'lucide-react'
import { EmptyState, LoadingSkeleton } from '@/components/feedback/States'
import { toast } from '@/components/feedback/toastStore'
import { Checkbox } from '@/components/forms/FormControls'
import { Button } from '@/components/ui/Button'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { PageHeader } from '@/components/ui/PageHeader'
import { StatusBadge } from '@/components/ui/Badges'
import { Tabs, type TabItem } from '@/components/ui/Tabs'
import { UserAvatar } from '@/components/ui/UserAvatar'
import {
  AccountStatusBadge,
  AdminHonestyFooter,
  AdminPill,
  AuditOutcomeBadge,
  MfaBadge,
  PermissionNote,
  SimulatedDispatchNote,
} from '@/features/admin/panels'
import { UserFormWizard, type UserWizardOptionSets } from '@/features/admin/UserFormWizard'
import { can } from '@/config/roles'
import { useActor } from '@/hooks/useActor'
import { adminService } from '@/services/mock/MockAdminService'
import { institutionService } from '@/services/mock/MockInstitutionService'
import { DemoPermissionError } from '@/services/contracts/errors'
import { DEMO_ROLE_LABELS, DEMO_ROLE_ORDER, isInstitutionRole, type DemoRole } from '@/types/auth'
import type { AdminUser, AuditEvent, PermissionEntry } from '@/types/admin'
import { formatDate } from '@/utils/datetime'

/**
 * User detail workspace (Spec §14.2): Profile · Roles & Permissions ·
 * Institution/Portfolio Access · Teams · Security & Sessions · Activity
 * History. Administration actions are gated by `manage-users` (§19
 * delegated administration); simulated access reviews and password resets
 * carry §17.4 honesty labels. `?tab=` deep-links a tab.
 */

const TAB_IDS = ['profile', 'roles', 'access', 'teams', 'security', 'activity'] as const

export function UserDetailPage() {
  const { userId = '' } = useParams()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const actor = useActor()
  const canManage = can(actor.actorRole, 'manage-users')
  const canViewAudit = can(actor.actorRole, 'view-audit-trail')

  const [user, setUser] = useState<AdminUser | null | undefined>(undefined)
  const [catalog, setCatalog] = useState<PermissionEntry[]>([])
  const [effective, setEffective] = useState<string[]>([])
  const [institutions, setInstitutions] = useState<Array<{ id: string; name: string; code: string }>>([])
  const [teams, setTeams] = useState<Array<{ id: string; name: string; department: string; leadName: string }>>([])
  const [auditEvents, setAuditEvents] = useState<AuditEvent[] | null>(null)
  const [tab, setTab] = useState<string>(searchParams.get('tab') ?? 'profile')
  const [busy, setBusy] = useState(false)

  const [editOpen, setEditOpen] = useState(false)
  const [options, setOptions] = useState<UserWizardOptionSets | null>(null)
  const [confirmSuspend, setConfirmSuspend] = useState(false)
  const [dispatch, setDispatch] = useState<{ to: string; subject: string } | null>(null)
  const [roleDraft, setRoleDraft] = useState<DemoRole[] | null>(null)
  const [scopeDraft, setScopeDraft] = useState<string[] | null>(null)
  const [teamDraft, setTeamDraft] = useState<string[] | null>(null)

  const load = useCallback(async () => {
    const found = await adminService.getUser(userId)
    setUser(found ?? null)
    if (!found) return
    const [cat, eff, instPage, teamList] = await Promise.all([
      adminService.listPermissionCatalog(),
      adminService.effectivePermissionsForUser(found.id),
      institutionService.list({ page: 1, pageSize: 200 }),
      adminService.listTeams(),
    ])
    setCatalog(cat)
    setEffective(eff)
    setInstitutions(instPage.items.map((i) => ({ id: i.id, name: i.tradingName, code: i.code })))
    setTeams(teamList.map((t) => ({ id: t.id, name: t.name, department: t.department, leadName: t.leadName })))
    if (canViewAudit) {
      const events = await adminService.listAudit({ user: found.displayName }, actor)
      const byStaff = await adminService.listAudit({ search: found.staffId }, actor)
      const seen = new Set(events.map((e) => e.id))
      setAuditEvents([...events, ...byStaff.filter((e) => !seen.has(e.id))])
    } else {
      setAuditEvents([])
    }
  }, [userId, canViewAudit, actor])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    if (user) setRoleDraft(user.roles)
    if (user) setScopeDraft(user.institutionIds)
    if (user) setTeamDraft(user.teamIds)
  }, [user])

  const setTabAndSync = (id: string) => {
    setTab(id)
    setSearchParams(id === 'profile' ? {} : { tab: id }, { replace: true })
  }

  const runAction = async (label: string, fn: () => Promise<unknown>) => {
    setBusy(true)
    try {
      await fn()
      await load()
      setBusy(false)
      toast.success('Demo action completed', `${label} — saved in prototype session (§17.4). Nothing real changed.`)
    } catch (err) {
      setBusy(false)
      if (err instanceof DemoPermissionError) toast.error('Demo permission denied', err.message)
      else toast.error('Demo action failed', `${label}: ${err instanceof Error ? err.message : 'prototype error'}`)
    }
  }

  const effectiveByModule = useMemo(() => {
    const map = new Map<string, PermissionEntry[]>()
    catalog
      .filter((p) => effective.includes(p.key))
      .forEach((p) => {
        const list = map.get(p.moduleName) ?? []
        list.push(p)
        map.set(p.moduleName, list)
      })
    return [...map.entries()]
  }, [catalog, effective])

  const openEdit = async () => {
    if (!options) {
      const [jurisdictions, departments, allUsers] = await Promise.all([
        adminService.listJurisdictions(),
        adminService.listDepartments(),
        adminService.listUsers({}),
      ])
      setOptions({
        departments: [...new Set([...departments.map((d) => d.name), ...allUsers.map((u) => u.department)])],
        jurisdictions: jurisdictions.map((j) => ({ id: j.id, code: j.code, name: j.regulator })),
        teams,
        institutions,
        supervisors: [...new Set(allUsers.map((u) => u.displayName))],
      })
    }
    setEditOpen(true)
  }

  if (user === undefined) {
    return <LoadingSkeleton rows={8} className="rounded-xl border border-line bg-card" />
  }

  if (user === null) {
    return (
      <div>
        <PageHeader title="User not found" subtitle="No demo identity matches this reference." />
        <EmptyState
          title="Unknown user"
          description={`No demo user with id "${userId}" exists in the prototype session. Provisioned users are session-only and disappear after Reset Demo Data (§17.4).`}
          action={{ label: 'Back to User Management', onClick: () => navigate('/app/admin/users') }}
        />
      </div>
    )
  }

  if (isInstitutionRole(actor.actorRole)) {
    return (
      <div>
        <PageHeader title="User Detail" subtitle="Regulator-only administration screen (Spec §14.2)" />
        <PermissionNote action="manage-users" hint="Institution portal roles are refused regulator user administration in the prototype (§19)." />
      </div>
    )
  }

  const tabs: TabItem[] = [
    {
      id: 'profile',
      label: 'Profile',
      content: (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader title="Identity" />
            <CardBody>
              <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-xs sm:grid-cols-2">
                <Detail term="Full name" value={user.displayName} />
                <Detail term="Staff ID" value={user.staffId} mono />
                <Detail term="Work email" value={user.email} />
                <Detail term="Phone" value={user.phone} />
                <Detail term="Job title" value={user.jobTitle} />
                <Detail term="User type" value={user.userType} />
                <Detail term="Created" value={formatDate(user.createdDate)} />
                <Detail term="Access review due" value={user.accessReviewDate ? formatDate(user.accessReviewDate) : '—'} />
              </dl>
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Department & supervision" />
            <CardBody>
              <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-xs sm:grid-cols-2">
                <Detail term="Department" value={user.department} />
                <Detail term="Supervisor" value={user.supervisorName ?? '—'} />
                <Detail term="Data classification clearance" value={user.dataClassificationClearance} />
                <Detail term="Portfolio" value={user.portfolioLabel ?? '—'} />
              </dl>
              {user.portal && (
                <div className="mt-4 rounded-lg bg-page p-3 text-xs">
                  <p className="font-semibold text-ink">Institution portal context</p>
                  <p className="mt-1 text-ink-secondary">
                    {user.portal.institutionName} ({user.portal.institutionCode}) — portal sign-in enabled (demo).
                  </p>
                  <button
                    type="button"
                    className="mt-2 cursor-pointer font-semibold text-primary hover:underline"
                    onClick={() => navigate(`/app/institutions/${user.portal!.institutionId}`)}
                  >
                    View institution profile →
                  </button>
                </div>
              )}
            </CardBody>
          </Card>
        </div>
      ),
    },
    {
      id: 'roles',
      label: 'Roles & Permissions',
      content: (
        <div className="space-y-4">
          <Card>
            <CardHeader
              title="Assigned roles"
              subtitle="The §19 demo matrix — the same roles the topbar role switcher uses"
              action={<AdminPill label="Session-only edits" />}
            />
            <CardBody className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {user.roles.map((r) => (
                  <span key={r} className="rounded-full bg-tint-blue px-2.5 py-1 text-[11px] font-semibold text-primary">
                    {DEMO_ROLE_LABELS[r]}
                  </span>
                ))}
              </div>
              {canManage ? (
                <div className="rounded-lg border border-line bg-page p-3">
                  <p className="mb-2 text-xs font-semibold text-ink">Assign / remove role (demo)</p>
                  <div className="grid max-h-48 grid-cols-1 gap-1.5 overflow-y-auto md:grid-cols-2">
                    {DEMO_ROLE_ORDER.map((r) => (
                      <Checkbox
                        key={r}
                        label={DEMO_ROLE_LABELS[r]}
                        checked={(roleDraft ?? user.roles).includes(r)}
                        disabled={busy}
                        onChange={() =>
                          setRoleDraft((prev) => {
                            const base = prev ?? user.roles
                            return base.includes(r) ? base.filter((x) => x !== r) : [...base, r]
                          })
                        }
                      />
                    ))}
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={busy || JSON.stringify(roleDraft ?? user.roles) === JSON.stringify(user.roles)}
                      onClick={() =>
                        void runAction(`Roles updated for ${user.staffId}`, () =>
                          adminService.updateUser(user.id, { roles: roleDraft ?? user.roles, permissionProfileId: (roleDraft ?? user.roles)[0] }, actor),
                        )
                      }
                    >
                      Save role assignment
                    </Button>
                    <span className="text-[10px] text-ink-tertiary">Session-only — restored on Reset Demo Data.</span>
                  </div>
                </div>
              ) : (
                <p className="text-[11px] text-ink-secondary">
                  Role assignment requires the manage-users demo permission (delegated administration, §14.4).
                </p>
              )}
            </CardBody>
          </Card>
          <Card>
            <CardHeader
              title="Effective permissions preview"
              subtitle={`${effective.length} permission(s) across ${effectiveByModule.length} module group(s), derived live from the §19 matrix and any session overrides`}
            />
            <CardBody>
              {effectiveByModule.length === 0 ? (
                <p className="text-xs text-ink-secondary">No permissions — this account is read-only in the demo.</p>
              ) : (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {effectiveByModule.map(([moduleName, entries]) => (
                    <div key={moduleName} className="rounded-lg border border-line bg-page p-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">{moduleName}</p>
                      <ul className="mt-1.5 space-y-0.5">
                        {entries.map((e) => (
                          <li key={e.key} className="flex items-baseline justify-between gap-2 text-[11px] text-ink-secondary">
                            <span>{e.label}</span>
                            <span className="shrink-0 rounded bg-card px-1.5 py-0.5 font-mono text-[9px] text-ink-tertiary">{e.action}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </CardBody>
          </Card>
        </div>
      ),
    },
    {
      id: 'access',
      label: 'Institution / Portfolio Access',
      content: (
        <Card>
          <CardHeader
            title="Data scope"
            subtitle={user.portal ? 'Portal user — scoped to the owning institution' : 'Authorised institution / portfolio assignment'}
            action={<AdminPill label="Session-only edits" />}
          />
          <CardBody className="space-y-3">
            {user.institutionIds.length === 0 && !user.portal ? (
              <p className="text-xs text-ink-secondary">
                No institution-specific scope — this account operates {user.portfolioLabel ?? 'authority-wide'} under the
                §19 demo matrix.
              </p>
            ) : null}
            <div className="flex flex-wrap gap-1.5">
              {(user.portal ? [user.portal.institutionId] : user.institutionIds).map((id) => {
                const inst = institutions.find((i) => i.id === id)
                return (
                  <button
                    key={id}
                    type="button"
                    className="cursor-pointer rounded-full bg-tint-blue px-2.5 py-1 text-[11px] font-semibold text-primary hover:underline"
                    onClick={() => navigate(`/app/institutions/${id}`)}
                  >
                    {inst ? `${inst.name} (${inst.code})` : 'Institution'} →
                  </button>
                )
              })}
            </div>
            {canManage && !user.portal && (
              <div className="rounded-lg border border-line bg-page p-3">
                <p className="mb-2 text-xs font-semibold text-ink">Change scope — assign institution/portfolio (demo)</p>
                <div className="grid grid-cols-1 gap-1.5 md:grid-cols-2">
                  {institutions.map((inst) => (
                    <Checkbox
                      key={inst.id}
                      label={`${inst.name} (${inst.code})`}
                      checked={(scopeDraft ?? user.institutionIds).includes(inst.id)}
                      disabled={busy}
                      onChange={() =>
                        setScopeDraft((prev) => {
                          const base = prev ?? user.institutionIds
                          return base.includes(inst.id) ? base.filter((x) => x !== inst.id) : [...base, inst.id]
                        })
                      }
                    />
                  ))}
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <Button
                    variant="primary"
                    size="sm"
                    disabled={busy || JSON.stringify(scopeDraft ?? user.institutionIds) === JSON.stringify(user.institutionIds)}
                    onClick={() =>
                      void runAction(`Scope updated for ${user.staffId}`, () =>
                        adminService.updateUser(user.id, { institutionIds: scopeDraft ?? user.institutionIds }, actor),
                      )
                    }
                  >
                    Save scope
                  </Button>
                  <span className="text-[10px] text-ink-tertiary">Journey D step 4 — portfolio assignment is session-only.</span>
                </div>
              </div>
            )}
            <div className="rounded-lg bg-page p-3 text-xs">
              <p className="font-semibold text-ink">Jurisdictions</p>
              <p className="mt-1 text-ink-secondary">
                {user.jurisdictionIds.length > 0
                  ? `${user.jurisdictionIds.length} jurisdiction authorisation(s) on file (topbar selector).`
                  : user.portal
                    ? 'Portal user — institution context, no regulator jurisdiction.'
                    : 'No jurisdiction restriction recorded.'}
              </p>
            </div>
          </CardBody>
        </Card>
      ),
    },
    {
      id: 'teams',
      label: 'Teams',
      content: (
        <Card>
          <CardHeader title="Team membership" subtitle="Supervisory teams from §14.5" action={<AdminPill label="Session-only edits" />} />
          <CardBody className="space-y-3">
            {user.teamIds.length === 0 ? (
              <p className="text-xs text-ink-secondary">Not a member of any supervisory team.</p>
            ) : (
              <ul className="space-y-2">
                {user.teamIds.map((tid) => {
                  const team = teams.find((t) => t.id === tid)
                  return (
                    <li key={tid} className="rounded-lg border border-line bg-page p-3 text-xs">
                      <p className="font-semibold text-ink">{team?.name ?? 'Team'}</p>
                      <p className="mt-0.5 text-ink-secondary">
                        {team?.department} · lead {team?.leadName}
                      </p>
                      <button
                        type="button"
                        className="mt-1.5 cursor-pointer font-semibold text-primary hover:underline"
                        onClick={() => navigate('/app/admin/teams')}
                      >
                        Open Teams & Departments →
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
            {canManage && (
              <div className="rounded-lg border border-line bg-page p-3">
                <p className="mb-2 text-xs font-semibold text-ink">Assign team (demo)</p>
                <div className="space-y-1.5">
                  {teams.map((t) => (
                    <Checkbox
                      key={t.id}
                      label={t.name}
                      checked={(teamDraft ?? user.teamIds).includes(t.id)}
                      disabled={busy}
                      onChange={() =>
                        setTeamDraft((prev) => {
                          const base = prev ?? user.teamIds
                          return base.includes(t.id) ? base.filter((x) => x !== t.id) : [...base, t.id]
                        })
                      }
                    />
                  ))}
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <Button
                    variant="primary"
                    size="sm"
                    disabled={busy || JSON.stringify(teamDraft ?? user.teamIds) === JSON.stringify(user.teamIds)}
                    onClick={() =>
                      void runAction(`Team membership updated for ${user.staffId}`, () =>
                        adminService.updateUser(user.id, { teamIds: teamDraft ?? user.teamIds }, actor),
                      )
                    }
                  >
                    Save team assignment
                  </Button>
                </div>
              </div>
            )}
          </CardBody>
        </Card>
      ),
    },
    {
      id: 'security',
      label: 'Security & Sessions',
      content: (
        <div className="space-y-4">
          <Card>
            <CardHeader title="Security posture (mock)" subtitle="No real credentials or security state exists in the prototype (§17.4)" />
            <CardBody>
              <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-xs sm:grid-cols-2">
                <Detail term="MFA status" value={<MfaBadge status={user.mfaStatus} />} />
                <Detail term="Authentication method" value={user.authenticationMethod} />
                <Detail term="Session policy" value={user.sessionPolicy} />
                <Detail term="Account window" value={`${formatDate(user.accountStartDate)} → ${user.accountEndDate ? formatDate(user.accountEndDate) : 'open'}`} />
              </dl>
              {canManage && (
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    iconLeft={<KeyRound className="h-3.5 w-3.5" />}
                    disabled={busy}
                    onClick={() =>
                      void runAction(`Password reset simulated for ${user.staffId}`, async () => {
                        const d = await adminService.resetPassword(user.id, actor)
                        if (d) setDispatch({ to: d.to, subject: d.subject })
                      })
                    }
                  >
                    Reset password (demo)
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    iconLeft={<UserCheck className="h-3.5 w-3.5" />}
                    disabled={busy}
                    onClick={() => void runAction('Access review triggered (simulated)', () => adminService.triggerAccessReview(user.id, actor))}
                  >
                    Trigger simulated access review
                  </Button>
                  {user.accountStatus === 'Suspended' ? (
                    <Button variant="success" size="sm" iconLeft={<ShieldCheck className="h-3.5 w-3.5" />} disabled={busy}
                      onClick={() => void runAction(`${user.staffId} reactivated`, () => adminService.setAccountStatus(user.id, 'Active', actor))}>
                      Reactivate account
                    </Button>
                  ) : (
                    <Button variant="danger" size="sm" iconLeft={<Ban className="h-3.5 w-3.5" />} disabled={busy} onClick={() => setConfirmSuspend(true)}>
                      Suspend account
                    </Button>
                  )}
                </div>
              )}
              {dispatch && (
                <div className="mt-4">
                  <SimulatedDispatchNote to={dispatch.to} subject={dispatch.subject} />
                </div>
              )}
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Login / session history (mock)" subtitle="Illustrative demo events — not real authentication records" />
            <CardBody>
              {user.sessions.length === 0 ? (
                <p className="text-xs text-ink-secondary">No sessions recorded — this account was provisioned during the current prototype session and has never “signed in”.</p>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-line text-[10px] uppercase tracking-wide text-ink-tertiary">
                      <th className="py-1.5 pr-2 font-semibold">When</th>
                      <th className="py-1.5 pr-2 font-semibold">Device</th>
                      <th className="py-1.5 pr-2 font-semibold">IP (mock)</th>
                      <th className="py-1.5 pr-2 font-semibold">Location</th>
                      <th className="py-1.5 font-semibold">Outcome</th>
                    </tr>
                  </thead>
                  <tbody>
                    {user.sessions.map((s) => (
                      <tr key={s.id} className="border-b border-line-light">
                        <td className="py-1.5 pr-2 text-ink-secondary">{formatDate(s.at)}</td>
                        <td className="py-1.5 pr-2 text-ink">{s.device}</td>
                        <td className="py-1.5 pr-2 font-mono text-[11px] text-ink-secondary">{s.ip}</td>
                        <td className="py-1.5 pr-2 text-ink-secondary">{s.location}</td>
                        <td className="py-1.5">
                          <StatusBadge
                            status={s.outcome}
                            tone={s.outcome === 'Success' ? 'active' : s.outcome === 'Blocked' ? 'overdue' : 'fieldwork'}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Access reviews" subtitle="Simulated recertification history (§14.2)" />
            <CardBody>
              {user.accessReviews.length === 0 ? (
                <p className="text-xs text-ink-secondary">No access reviews recorded.</p>
              ) : (
                <ul className="space-y-2">
                  {user.accessReviews.map((r) => (
                    <li key={r.id} className="rounded-lg bg-page p-3 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={r.outcome} tone={r.outcome === 'Certified' ? 'active' : 'planning'} />
                        <span className="font-semibold text-ink">{formatDate(r.reviewDate)}</span>
                        <span className="text-ink-secondary">reviewer {r.reviewerName}</span>
                      </div>
                      {r.note && <p className="mt-1 text-[11px] text-ink-secondary">{r.note}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>
        </div>
      ),
    },
    {
      id: 'activity',
      label: 'Activity History',
      count: auditEvents?.length ?? undefined,
      content: canViewAudit ? (
        <Card>
          <CardHeader
            title="Audit events for this user"
            subtitle="Illustrative prototype audit trail (§14.9)"
            action={
              <button
                type="button"
                className="cursor-pointer text-xs font-semibold text-primary hover:underline"
                onClick={() => navigate(`/app/admin/audit-trail?user=${encodeURIComponent(user.displayName)}`)}
              >
                Open full audit trail →
              </button>
            }
          />
          <CardBody>
            {auditEvents === null ? (
              <LoadingSkeleton rows={4} />
            ) : auditEvents.length === 0 ? (
              <p className="text-xs text-ink-secondary">
                No audit events reference this user yet. Admin actions performed during the session appear here and in
                the audit trail.
              </p>
            ) : (
              <ol className="space-y-2">
                {auditEvents.map((e) => (
                  <li key={e.id} className="rounded-lg bg-page p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <AuditOutcomeBadge outcome={e.outcome} />
                      <span className="text-[11px] font-semibold text-ink">{e.action}</span>
                      <span className="font-mono text-[10px] text-ink-tertiary">{e.reference}</span>
                      <span className="text-[10px] text-ink-secondary">{formatDate(e.timestamp)}</span>
                    </div>
                    <p className="mt-1 text-[11px] text-ink-secondary">
                      {e.module} · record {e.recordRef}
                      {e.detail ? ` — ${e.detail}` : ''}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </CardBody>
        </Card>
      ) : (
        <PermissionNote
          action="view-audit-trail"
          hint="The audit trail is restricted to the System Administrator and Director of Supervision demo roles (§14.9)."
        />
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title={
          <span className="flex items-center gap-3">
            <UserAvatar initials={user.initials} name={user.displayName} size={40} />
            <span>
              {user.displayName}
              <span className="ml-2 font-mono text-xs font-normal text-ink-tertiary">{user.staffId}</span>
            </span>
          </span>
        }
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            <span>{user.jobTitle} · {user.department}</span>
            <AccountStatusBadge status={user.accountStatus} />
            {user.roles.map((r) => (
              <span key={r} className="rounded-full bg-tint-blue px-2 py-0.5 text-[10px] font-semibold text-primary">
                {DEMO_ROLE_LABELS[r]}
              </span>
            ))}
            <AdminPill />
          </span>
        }
        breadcrumbs={[{ label: 'Administration' }, { label: 'User Management', path: '/app/admin/users' }, { label: user.displayName }]}
        actions={
          <>
            <Button variant="ghost" iconLeft={<ArrowLeft className="h-3.5 w-3.5" />} onClick={() => navigate('/app/admin/users')}>
              All users
            </Button>
            {canManage ? (
              <Button variant="outline" iconLeft={<Pencil className="h-3.5 w-3.5" />} onClick={() => void openEdit()}>
                Edit profile
              </Button>
            ) : (
              <span className="rounded-lg border border-line bg-page px-3 py-1.5 text-[11px] text-ink-secondary">
                Editing requires the manage-users demo permission
              </span>
            )}
            {canManage && (
              <Button
                variant="outline"
                iconLeft={<RotateCcw className="h-3.5 w-3.5" />}
                onClick={() =>
                  void runAction(`Password reset simulated for ${user.staffId}`, async () => {
                    const d = await adminService.resetPassword(user.id, actor)
                    if (d) {
                      setDispatch({ to: d.to, subject: d.subject })
                      setTabAndSync('security')
                    }
                  })
                }
              >
                Reset password (demo)
              </Button>
            )}
          </>
        }
      />

      {dispatch && tab !== 'security' && (
        <div className="mb-4">
          <SimulatedDispatchNote to={dispatch.to} subject={dispatch.subject} />
        </div>
      )}

      <Tabs items={tabs} activeId={TAB_IDS.includes(tab as (typeof TAB_IDS)[number]) ? tab : 'profile'} onChange={setTabAndSync} />

      <AdminHonestyFooter />

      <ConfirmDialog
        open={confirmSuspend}
        onClose={() => setConfirmSuspend(false)}
        onConfirm={() => {
          setConfirmSuspend(false)
          void runAction(`${user.staffId} suspended`, () => adminService.setAccountStatus(user.id, 'Suspended', actor))
        }}
        title={`Suspend ${user.displayName}?`}
        message="The demo account is marked Suspended for the prototype session only — no real account is disabled, and Reset Demo Data restores it (§17.4)."
        confirmLabel="Suspend (demo)"
        variant="danger"
        loading={busy}
      />

      {options && (
        <UserFormWizard
          open={editOpen}
          onClose={() => setEditOpen(false)}
          editing={user}
          options={options}
          actor={actor}
          onSaved={() => {
            setEditOpen(false)
            void load()
            toast.success('Saved in prototype session', `${user.staffId} updated — session-only demo change (§17.4).`)
          }}
        />
      )}
    </div>
  )
}

function Detail({ term, value, mono }: { term: string; value: ReactNode; mono?: boolean }) {
  return (
    <div className="border-b border-line-light py-1.5">
      <dt className="text-[10px] uppercase tracking-wide text-ink-tertiary">{term}</dt>
      <dd className={mono ? 'mt-0.5 font-mono text-[11px] text-ink' : 'mt-0.5 text-ink'}>{value}</dd>
    </div>
  )
}

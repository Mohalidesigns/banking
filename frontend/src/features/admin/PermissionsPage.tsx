import { useCallback, useMemo, useState } from 'react'
import { useLoadEffect , useSyncEffect } from '@/hooks/useLoadEffect'
import { Check, Minus, RotateCcw, Save, Search } from 'lucide-react'
import { LoadingSkeleton } from '@/components/feedback/States'
import { toast } from '@/components/feedback/toastStore'
import { Select, TextInput } from '@/components/forms/FormControls'
import { Button } from '@/components/ui/Button'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { Tabs, type TabItem } from '@/components/ui/Tabs'
import { AdminHonestyFooter, AdminPill, ConflictWarnings, PermissionNote } from '@/features/admin/panels'
import { can, getRoleProfile } from '@/config/roles'
import { useActor } from '@/hooks/useActor'
import { adminService } from '@/services/registry'
import { DemoPermissionError } from '@/services/contracts/errors'
import { DEMO_ROLE_LABELS, DEMO_ROLE_ORDER, isInstitutionRole, type DemoAction, type DemoRole } from '@/types/auth'
import type { PermissionEntry } from '@/types/admin'
import { cx } from '@/utils/cx'

/**
 * Permissions Management (Spec §14.4). A permission matrix grouped by module
 * over the SAME §19 matrix that gates the whole prototype: role selector,
 * permission search, bulk toggles, an unsaved-change warning, effective
 * permission preview and conflict warnings. Toggles are session-only
 * overrides (manage-permissions, System Administrator) — the §19 baseline is
 * restored on Reset Demo Data. The overview tab renders the illustrative
 * module × role matrix derived live from the effective permissions.
 */

const OVERVIEW_ROLES: DemoRole[] = [
  'examiner',
  'supervisory-team-lead',
  'director-of-supervision',
  'prudential-analyst',
  'legal-enforcement-officer',
  'system-administrator',
]

export function PermissionsPage() {
  const actor = useActor()
  const canManage = can(actor.actorRole, 'manage-permissions')
  const institutionActor = isInstitutionRole(actor.actorRole)

  const [catalog, setCatalog] = useState<PermissionEntry[] | null>(null)
  const [overrides, setOverrides] = useState<Array<{ key: DemoAction; grantedRoles: DemoRole[]; revokedRoles: DemoRole[] }>>([])
  const [role, setRole] = useState<DemoRole>('examiner')
  const [search, setSearch] = useState('')
  const [held, setHeld] = useState<Set<DemoAction>>(new Set())
  const [pending, setPending] = useState<Map<DemoAction, boolean>>(new Map())
  const [appliedConflicts, setAppliedConflicts] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [tab, setTab] = useState('matrix')

  const load = useCallback(async () => {
    const [cat, conflicts, ovr] = await Promise.all([
      adminService.listPermissionCatalog(),
      adminService.overrideConflicts(),
      adminService.listPermissionOverrides(),
    ])
    setCatalog(cat)
    setAppliedConflicts(conflicts)
    setOverrides(ovr)
  }, [])

  useLoadEffect(load)

  const loadRole = useCallback(async (r: DemoRole) => {
    const eff = await adminService.effectivePermissionsForRole(r)
    setHeld(new Set(eff))
    setPending(new Map())
  }, [])

  useSyncEffect(() => {
    void loadRole(role)
  }, [role, loadRole, catalog])

  const modules = useMemo(() => {
    if (!catalog) return []
    const q = search.trim().toLowerCase()
    const filtered = catalog.filter(
      (p) => !q || `${p.label} ${p.key} ${p.moduleName} ${p.action}`.toLowerCase().includes(q),
    )
    const map = new Map<string, PermissionEntry[]>()
    filtered.forEach((p) => {
      const list = map.get(p.moduleName) ?? []
      list.push(p)
      map.set(p.moduleName, list)
    })
    return [...map.entries()]
  }, [catalog, search])

  const isHeld = (key: DemoAction): boolean => {
    const p = pending.get(key)
    return p !== undefined ? p : held.has(key)
  }

  const toggle = (key: DemoAction, value: boolean) => {
    if (!canManage) return
    setPending((prev) => {
      const next = new Map(prev)
      next.set(key, value)
      return next
    })
  }

  const bulkModule = (entries: PermissionEntry[], value: boolean) => {
    if (!canManage) return
    setPending((prev) => {
      const next = new Map(prev)
      entries.forEach((e) => next.set(e.key, value))
      return next
    })
  }

  const pendingConflicts = useMemo(() => {
    const profile = getRoleProfile(role)
    const warnings: string[] = []
    pending.forEach((granted, key) => {
      if (granted && !profile.canApprove && key.startsWith('approve-'))
        warnings.push(`"${key}" would be granted to ${profile.label}, a review-tier role that must never approve (§19).`)
      if (granted && role === 'system-administrator' && ['approve-enforcement', 'approve-reports', 'approve-finding', 'approve-results'].includes(key))
        warnings.push(`"${key}" would give the System Administrator supervisory approval authority — separation-of-duties violation (§14.3).`)
      if (!granted && role === 'read-only-supervisor' && key === 'view')
        warnings.push('Revoking "view" from the Read-Only Supervisor would leave the persona with no access at all.')
    })
    return warnings
  }, [pending, role])

  const apply = async () => {
    setBusy(true)
    try {
      for (const [key, granted] of pending) {
        await adminService.setPermissionOverride(key, role, granted, actor)
      }
      const count = pending.size
      await loadRole(role)
      const [conflicts, ovr] = await Promise.all([adminService.overrideConflicts(), adminService.listPermissionOverrides()])
      setAppliedConflicts(conflicts)
      setOverrides(ovr)
      setBusy(false)
      toast.success('Saved in prototype session', `${count} permission override(s) applied for ${DEMO_ROLE_LABELS[role]} — session-only (§17.4); the §19 baseline returns on Reset Demo Data.`)
    } catch (err) {
      setBusy(false)
      if (err instanceof DemoPermissionError) toast.error('Demo permission denied', err.message)
      else toast.error('Demo action failed', err instanceof Error ? err.message : 'prototype error')
    }
  }

  // Overview matrix cells derived live from the effective permissions
  // (baseline §19 profile + any session overrides).
  const effectiveHolds = useCallback(
    (r: DemoRole, key: DemoAction): boolean => {
      const o = overrides.find((x) => x.key === key)
      if (o?.revokedRoles.includes(r)) return false
      if (o?.grantedRoles.includes(r)) return true
      return getRoleProfile(r).allowedActions.includes(key)
    },
    [overrides],
  )

  const overview = useMemo(() => {
    if (!catalog) return []
    const moduleNames = [...new Set(catalog.map((p) => p.moduleName))].filter((m) => m !== 'General' && m !== 'System')
    return moduleNames.map((moduleName) => {
      const entries = catalog.filter((p) => p.moduleName === moduleName)
      const cells = OVERVIEW_ROLES.map((r) => {
        const verbs = [...new Set(entries.filter((e) => effectiveHolds(r, e.key)).map((e) => e.action))]
        return verbs.length > 0 ? verbs.join(', ') : '—'
      })
      return { moduleName, cells }
    })
  }, [catalog, effectiveHolds])

  if (institutionActor) {
    return (
      <div>
        <PageHeader title="Permissions Management" subtitle="Regulator-only administration screen (Spec §14.4)" />
        <PermissionNote action="manage-permissions" hint="Institution portal roles are refused regulator permission administration in the prototype (§19)." />
      </div>
    )
  }

  const tabs: TabItem[] = [
    {
      id: 'matrix',
      label: 'Role matrix editor',
      content: (
        <div className="space-y-4">
          <Card>
            <CardHeader
              title="Permission matrix"
              subtitle="Grouped by module over the live §19 demo matrix"
              action={<AdminPill label="Session-only overrides" />}
            />
            <CardBody className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Select
                  aria-label="Role selector"
                  label="Role"
                  options={DEMO_ROLE_ORDER.map((r) => ({ value: r, label: DEMO_ROLE_LABELS[r] }))}
                  value={role}
                  onChange={(e) => setRole(e.target.value as DemoRole)}
                />
                <div className="flex items-end">
                  <TextInput
                    aria-label="Search permissions"
                    placeholder="Search permissions…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
              </div>

              {/* Effective permission preview */}
              <div className="flex flex-wrap items-center gap-3 rounded-lg bg-page p-3 text-xs">
                <Search className="h-3.5 w-3.5 text-ink-tertiary" aria-hidden="true" />
                <span className="font-semibold text-ink">Effective permission preview — {DEMO_ROLE_LABELS[role]}:</span>
                <span className="text-ink-secondary">
                  {[...held].length} baseline permission(s)
                  {pending.size > 0 && (
                    <>
                      {' '}· <span className="font-semibold text-warning">{pending.size} unsaved change(s)</span>
                    </>
                  )}
                </span>
                <span className="text-ink-tertiary">
                  scope {getRoleProfile(role).scope} · {getRoleProfile(role).canApprove ? 'approval tier' : 'never approves (§19)'}
                </span>
              </div>

              {/* Unsaved change warning */}
              {pending.size > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-warning/50 bg-tint-yellow p-3" role="status">
                  <p className="text-xs font-semibold text-warning">
                    Unsaved changes — {pending.size} permission toggle(s) not yet applied.
                  </p>
                  <div className="flex gap-2">
                    <Button variant="ghost" size="sm" iconLeft={<RotateCcw className="h-3.5 w-3.5" />} disabled={busy} onClick={() => setPending(new Map())}>
                      Discard
                    </Button>
                    <Button variant="primary" size="sm" iconLeft={<Save className="h-3.5 w-3.5" />} loading={busy} onClick={() => void apply()}>
                      Apply overrides (demo)
                    </Button>
                  </div>
                </div>
              )}

              <ConflictWarnings warnings={[...pendingConflicts, ...appliedConflicts]} />

              {!canManage && (
                <p className="rounded-lg bg-page p-3 text-[11px] text-ink-secondary">
                  Read-only view — editing the matrix requires the manage-permissions demo permission (System
                  Administrator, §14.3 separation of duties).
                </p>
              )}

              {catalog === null ? (
                <LoadingSkeleton rows={8} />
              ) : (
                <div className="space-y-4">
                  {modules.map(([moduleName, entries]) => (
                    <div key={moduleName} className="rounded-lg border border-line">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-page px-4 py-2.5">
                        <h4 className="text-xs font-semibold uppercase tracking-wide text-primary">{moduleName}</h4>
                        {canManage && (
                          <div className="flex gap-1.5">
                            <Button variant="ghost" size="sm" disabled={busy} onClick={() => bulkModule(entries, true)}>
                              Grant all
                            </Button>
                            <Button variant="ghost" size="sm" disabled={busy} onClick={() => bulkModule(entries, false)}>
                              Revoke all
                            </Button>
                          </div>
                        )}
                      </div>
                      <ul className="divide-y divide-line-light">
                        {entries.map((p) => {
                          const checked = isHeld(p.key)
                          const dirty = pending.has(p.key) && pending.get(p.key) !== held.has(p.key)
                          return (
                            <li key={p.key} className="flex items-center justify-between gap-3 px-4 py-2">
                              <label className={cx('flex cursor-pointer items-center gap-2.5 text-xs', !canManage && 'cursor-default')}>
                                <input
                                  type="checkbox"
                                  className="h-4 w-4 cursor-pointer rounded border-gray-300 accent-primary disabled:cursor-not-allowed"
                                  checked={checked}
                                  disabled={!canManage || busy}
                                  onChange={(e) => toggle(p.key, e.target.checked)}
                                />
                                <span className="font-medium text-ink">{p.label}</span>
                                <span className="rounded bg-page px-1.5 py-0.5 font-mono text-[9px] text-ink-tertiary">{p.key}</span>
                                <span className="rounded-full bg-tint-blue px-2 py-0.5 text-[9px] font-semibold text-primary">{p.action}</span>
                                {dirty && <span className="rounded-full bg-tint-yellow px-2 py-0.5 text-[9px] font-semibold text-warning">unsaved</span>}
                              </label>
                            </li>
                          )
                        })}
                      </ul>
                    </div>
                  ))}
                  {modules.length === 0 && (
                    <p className="rounded-lg bg-page p-4 text-xs text-ink-secondary">No permissions match “{search}”.</p>
                  )}
                </div>
              )}
            </CardBody>
          </Card>
        </div>
      ),
    },
    {
      id: 'overview',
      label: 'Module × role overview',
      content: (
        <Card>
          <CardHeader
            title="Illustrative module × role matrix"
            subtitle="Derived live from the effective §19 permissions — the spec's example table, computed not hardcoded (§14.4)"
          />
          <CardBody>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-left text-xs">
                <thead>
                  <tr className="border-b border-line text-[10px] uppercase tracking-wide text-ink-tertiary">
                    <th className="py-2 pr-3 font-semibold">Module</th>
                    {OVERVIEW_ROLES.map((r) => (
                      <th key={r} className="py-2 pr-3 font-semibold">{DEMO_ROLE_LABELS[r]}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {overview.map((row) => (
                    <tr key={row.moduleName} className="border-b border-line-light">
                      <td className="py-2 pr-3 font-semibold text-ink">{row.moduleName}</td>
                      {row.cells.map((cell, i) => (
                        <td key={i} className={cx('py-2 pr-3', cell === '—' ? 'text-ink-tertiary' : 'text-ink-secondary')}>
                          {cell === '—' ? <Minus className="h-3 w-3" aria-hidden="true" /> : cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 flex items-center gap-1.5 text-[10px] text-ink-tertiary">
              <Check className="h-3 w-3" aria-hidden="true" />
              Cells list the permission verbs the role effectively holds in that module. User Management shows
              “None” for every supervisory role — delegated administration belongs to the System Administrator and
              Director (§14.4 example). The final matrix is configurable per regulator; this demo is illustrative.
            </p>
          </CardBody>
        </Card>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Permissions Management"
        subtitle={
          <span className="flex flex-wrap items-center gap-x-2">
            <span>Module-grouped permission matrix over the SAME §19 role profiles that gate every demo screen</span>
            <AdminPill />
          </span>
        }
      />
      <Tabs items={tabs} activeId={tab} onChange={setTab} />
      <AdminHonestyFooter>
        Permission overrides are a prototype-session visualisation of a configurable matrix (Spec §14.4) — they
        adjust what the demo screens show and gate, are never enforced by a real backend (§18.6), and reset via
        Command Centre → Refresh demo data.
      </AdminHonestyFooter>
    </div>
  )
}

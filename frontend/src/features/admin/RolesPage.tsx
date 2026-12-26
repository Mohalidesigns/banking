import { useCallback, useMemo, useState } from 'react'
import { useLoadEffect } from '@/hooks/useLoadEffect'
import { useNavigate } from 'react-router'
import type { ColumnDef } from '@tanstack/react-table'
import { Shield, ShieldCheck, Users } from 'lucide-react'
import { DataTable } from '@/components/data-display/DataTable'
import { LoadingSkeleton } from '@/components/feedback/States'
import { StatusBadge } from '@/components/ui/Badges'
import { Button } from '@/components/ui/Button'
import { Drawer } from '@/components/ui/Drawer'
import { PageHeader } from '@/components/ui/PageHeader'
import { StatCard } from '@/components/ui/StatCard'
import { TextInput } from '@/components/forms/FormControls'
import { AdminHonestyFooter, AdminPill, PermissionNote } from '@/features/admin/panels'
import { can } from '@/config/roles'
import { useActor } from '@/hooks/useActor'
import { adminService } from '@/services/registry'
import { isInstitutionRole } from '@/types/auth'
import type { AdminUser, PermissionEntry, RoleRecord } from '@/types/admin'
import { formatDate } from '@/utils/datetime'

/**
 * Roles Management (Spec §14.3). Visualises the SAME 17 §19 role templates
 * that drive the role switcher and page gating — role list, detail with
 * permissions, data scope, assigned users, separation-of-duties restrictions
 * and version history. No parallel role dataset; edits are not offered
 * because the demo matrix is the single source of truth (§17.5).
 */
export function RolesPage() {
  const navigate = useNavigate()
  const actor = useActor()
  const canManage = can(actor.actorRole, 'manage-roles')
  const institutionActor = isInstitutionRole(actor.actorRole)

  const [roles, setRoles] = useState<RoleRecord[] | null>(null)
  const [users, setUsers] = useState<AdminUser[]>([])
  const [catalog, setCatalog] = useState<PermissionEntry[]>([])
  const [search, setSearch] = useState('')
  const [fCategory, setFCategory] = useState('')
  const [activeId, setActiveId] = useState<string | null>(null)

  const load = useCallback(async () => {
    const [roleList, userList, cat] = await Promise.all([
      adminService.listRoles(),
      adminService.listUsers({}),
      adminService.listPermissionCatalog(),
    ])
    setRoles(roleList)
    setUsers(userList)
    setCatalog(cat)
  }, [])

  useLoadEffect(load)

  const active = useMemo(() => roles?.find((r) => r.id === activeId) ?? null, [roles, activeId])
  const activeUsers = useMemo(
    () => (active ? users.filter((u) => u.roles.includes(active.role)) : []),
    [active, users],
  )

  const rows = useMemo(() => {
    if (!roles) return []
    const q = search.trim().toLowerCase()
    return roles
      .filter((r) => !fCategory || r.category === fCategory)
      .filter((r) => !q || `${r.name} ${r.code} ${r.description}`.toLowerCase().includes(q))
  }, [roles, search, fCategory])

  const stats = useMemo(() => {
    const all = roles ?? []
    return {
      total: all.length,
      regulator: all.filter((r) => r.category === 'Regulator').length,
      institution: all.filter((r) => r.category === 'Institution').length,
      approving: all.filter((r) => r.canApprove).length,
    }
  }, [roles])

  const columns = useMemo<Array<ColumnDef<RoleRecord, unknown>>>(
    () => [
      {
        accessorKey: 'name',
        header: 'Role name',
        cell: ({ row }) => (
          <span className="text-[13px] font-semibold text-ink">{row.original.name}</span>
        ),
      },
      {
        accessorKey: 'code',
        header: 'Role code',
        cell: ({ row }) => <span className="font-mono text-[11px] text-primary">{row.original.code}</span>,
      },
      {
        accessorKey: 'category',
        header: 'Category',
        cell: ({ row }) => (
          <StatusBadge
            status={row.original.category}
            tone={row.original.category === 'System' ? 'reporting' : row.original.category === 'Institution' ? 'fieldwork' : 'planning'}
          />
        ),
      },
      {
        accessorKey: 'assignedUserCount',
        header: 'Assigned users',
        cell: ({ row }) => <span className="text-xs text-ink">{row.original.assignedUserCount}</span>,
      },
      {
        id: 'permissionCount',
        accessorFn: (r) => r.permissions.length,
        header: 'Permissions',
        cell: ({ row }) => <span className="text-xs text-ink">{row.original.permissions.length}</span>,
      },
      {
        accessorKey: 'kind',
        header: 'System / custom',
        cell: ({ row }) => (
          <span className="text-xs text-ink-secondary">{row.original.kind === 'system' ? 'System (§19)' : 'Custom'}</span>
        ),
      },
      {
        id: 'approval',
        accessorFn: (r) => (r.canApprove ? 'Yes' : 'No'),
        header: 'Can approve',
        cell: ({ row }) =>
          row.original.canApprove ? (
            <StatusBadge status="Approval tier" tone="active" />
          ) : (
            <span className="text-[11px] text-ink-secondary">Never approves (§19)</span>
          ),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.status} tone={row.original.status === 'Active' ? 'active' : 'draft'} />,
      },
    ],
    [],
  )

  if (institutionActor) {
    return (
      <div>
        <PageHeader title="Roles & Permissions" subtitle="Regulator-only administration screen (Spec §14.3)" />
        <PermissionNote action="manage-roles" hint="Institution portal roles are refused regulator role administration in the prototype (§19)." />
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        title="Roles & Permissions"
        subtitle={
          <span className="flex flex-wrap items-center gap-x-2">
            <span>The 17 Spec §19 role templates that drive the demo role switcher, navigation and page gating</span>
            <AdminPill label="Live §19 matrix" />
          </span>
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Role templates" value={stats.total} icon={Shield} tone="blue" footer="System roles — the §19 matrix" />
        <StatCard label="Regulator roles" value={stats.regulator} icon={ShieldCheck} tone="green" footer="Supervisory authority side" />
        <StatCard label="Institution roles" value={stats.institution} icon={Users} tone="orange" footer="Portal side (Phase 6B screens)" />
        <StatCard label="Approval-tier roles" value={stats.approving} icon={ShieldCheck} tone="purple" footer="canApprove = true (§19)" />
      </div>

      {roles === null ? (
        <LoadingSkeleton rows={8} className="rounded-xl border border-line bg-card" />
      ) : (
        <DataTable<RoleRecord>
          columns={columns}
          data={rows}
          title="Role register"
          headerAction={<span className="text-xs text-ink-secondary">{rows.length} roles · derived from config/roles.ts</span>}
          getRowId={(row) => row.id}
          onRowClick={(row) => setActiveId(row.id)}
          onRetry={() => void load()}
          initialPageSize={20}
          emptyTitle="No roles match"
          emptyDescription="Adjust the search or category filter."
          toolbar={
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <TextInput
                aria-label="Search roles"
                placeholder="Search role name, code or description…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <select
                aria-label="Filter by category"
                className="cursor-pointer rounded-lg border border-gray-300 bg-card px-3 py-2.5 text-sm text-ink shadow-sm outline-none focus:border-primary"
                value={fCategory}
                onChange={(e) => setFCategory(e.target.value)}
              >
                <option value="">All categories</option>
                <option value="System">System</option>
                <option value="Regulator">Regulator</option>
                <option value="Institution">Institution</option>
              </select>
            </div>
          }
        />
      )}

      <AdminHonestyFooter>
        Role templates are the live §19 demo matrix (config/roles.ts) — the same profiles the role switcher and every
        gated action use. Session-only permission edits made on the Permissions screen are reflected in the counts
        here and reset via Command Centre → Refresh demo data (§17.4).
      </AdminHonestyFooter>

      <Drawer
        open={Boolean(active)}
        onClose={() => setActiveId(null)}
        title={active ? `${active.name} — role detail` : ''}
        width="560px"
      >
        {active && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={active.category} tone={active.category === 'Institution' ? 'fieldwork' : 'planning'} />
              <StatusBadge status={active.status} tone="active" />
              <span className="font-mono text-[11px] text-primary">{active.code}</span>
              <span className="rounded-full bg-page px-2 py-0.5 text-[10px] font-semibold text-ink-secondary">
                scope: {active.dataScope}
              </span>
            </div>

            <p className="rounded-lg bg-page p-3 text-xs leading-relaxed text-ink-secondary">{active.description}</p>

            <section>
              <h4 className="mb-1.5 text-xs font-semibold text-ink">Permissions ({active.permissions.length})</h4>
              <div className="flex max-h-56 flex-wrap gap-1.5 overflow-y-auto">
                {active.permissions.map((key) => {
                  const entry = catalog.find((c) => c.key === key)
                  return (
                    <span
                      key={key}
                      title={entry ? `${entry.moduleName} · ${entry.action}` : key}
                      className="rounded-full bg-tint-blue px-2 py-0.5 font-mono text-[10px] font-semibold text-primary"
                    >
                      {key}
                    </span>
                  )
                })}
              </div>
            </section>

            <section>
              <h4 className="mb-1.5 text-xs font-semibold text-ink">Separation-of-duties restrictions</h4>
              {active.sodRestrictions.length === 0 ? (
                <p className="text-xs text-ink-secondary">None — this role has unrestricted demo access.</p>
              ) : (
                <ul className="space-y-1">
                  {active.sodRestrictions.map((r) => (
                    <li key={r} className="flex items-start gap-1.5 text-xs text-ink-secondary">
                      <span aria-hidden="true" className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-error" />
                      {r}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section>
              <h4 className="mb-1.5 text-xs font-semibold text-ink">Assigned users ({activeUsers.length})</h4>
              {activeUsers.length === 0 ? (
                <p className="text-xs text-ink-secondary">No demo identity currently holds this role.</p>
              ) : (
                <ul className="space-y-1.5">
                  {activeUsers.map((u) => (
                    <li key={u.id}>
                      <button
                        type="button"
                        className="cursor-pointer text-xs font-medium text-primary hover:underline"
                        onClick={() => navigate(`/app/admin/users/${u.id}`)}
                      >
                        {u.displayName} ({u.staffId}) →
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section>
              <h4 className="mb-1.5 text-xs font-semibold text-ink">Version / history</h4>
              <ol className="space-y-2">
                {[...active.history].reverse().map((h) => (
                  <li key={h.id} className="rounded-lg bg-page p-3">
                    <p className="text-[11px] font-semibold text-ink">
                      v{h.version} <span className="font-normal text-ink-secondary">· {formatDate(h.at)} · {h.actorName}</span>
                    </p>
                    <p className="mt-0.5 text-[11px] text-ink-secondary">{h.change}</p>
                  </li>
                ))}
              </ol>
            </section>

            {!canManage && (
              <p className="rounded-lg bg-page p-3 text-[11px] text-ink-secondary">
                Your demo role can view role templates but not administer them (manage-roles is reserved for the
                System Administrator, §14.3).
              </p>
            )}
            {canManage && (
              <div className="rounded-lg bg-page p-3">
                <p className="text-[11px] text-ink-secondary">
                  Role templates mirror the live §19 matrix; permission changes are made on the Permissions screen
                  (session-only overrides) so the demo never forks into a second source of truth.
                </p>
                <Button variant="outline" size="sm" className="mt-2" onClick={() => { setActiveId(null); navigate('/app/admin/permissions') }}>
                  Open Permissions Management →
                </Button>
              </div>
            )}
            <p className="text-[10px] text-ink-tertiary">
              Illustrative demo data — role data is mocked until the Spring Boot security backend exists (Spec §14).
            </p>
          </div>
        )}
      </Drawer>
    </div>
  )
}

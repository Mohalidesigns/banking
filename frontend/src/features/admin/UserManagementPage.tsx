import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import type { ColumnDef } from '@tanstack/react-table'
import { KeyRound, ShieldCheck, UserCog, UserPlus, Users } from 'lucide-react'
import { DataTable } from '@/components/data-display/DataTable'
import { LoadingSkeleton } from '@/components/feedback/States'
import { toast } from '@/components/feedback/toastStore'
import { Select, TextInput } from '@/components/forms/FormControls'
import { Button } from '@/components/ui/Button'
import { PageHeader } from '@/components/ui/PageHeader'
import { StatCard } from '@/components/ui/StatCard'
import { UserAvatar } from '@/components/ui/UserAvatar'
import { AccountStatusBadge, AdminHonestyFooter, AdminPill, MfaBadge, PermissionNote } from '@/features/admin/panels'
import { UserFormWizard, type UserWizardOptionSets } from '@/features/admin/UserFormWizard'
import { can } from '@/config/roles'
import { useActor } from '@/hooks/useActor'
import { adminService } from '@/services/mock/MockAdminService'
import { institutionService } from '@/services/mock/MockInstitutionService'
import { isInstitutionRole } from '@/types/auth'
import { DEMO_ROLE_LABELS, DEMO_ROLE_ORDER, type DemoRole } from '@/types/auth'
import type { AdminUser } from '@/types/admin'
import { formatDate, formatRelativeTime } from '@/utils/datetime'

/**
 * User Management (Spec §14.1). Administers the SAME 17 §19 demo identities
 * — no parallel user dataset. Provisioning, suspension and password resets
 * are prototype-session actions with §17.4 honesty labels ('Sent (demo)').
 * Row click opens the §14.2 user detail workspace.
 */
export function UserManagementPage() {
  const navigate = useNavigate()
  const actor = useActor()
  const canManage = can(actor.actorRole, 'manage-users')
  const institutionActor = isInstitutionRole(actor.actorRole)

  const [users, setUsers] = useState<AdminUser[] | null>(null)
  const [institutions, setInstitutions] = useState<Array<{ id: string; name: string; code: string }>>([])
  const [search, setSearch] = useState('')
  const [fDepartment, setFDepartment] = useState('')
  const [fRole, setFRole] = useState('')
  const [fStatus, setFStatus] = useState('')
  const [fMfa, setFMfa] = useState('')
  const [fInstitution, setFInstitution] = useState('')
  const [wizardOpen, setWizardOpen] = useState(false)
  const [options, setOptions] = useState<UserWizardOptionSets | null>(null)

  const load = useCallback(async () => {
    const [list, instPage] = await Promise.all([
      adminService.listUsers({}),
      institutionService.list({ page: 1, pageSize: 200 }),
    ])
    setUsers(list)
    setInstitutions(instPage.items.map((i) => ({ id: i.id, name: i.tradingName, code: i.code })))
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  // Option sets for the wizard are lazy-loaded the first time it opens.
  const openWizard = async () => {
    if (!options) {
      const [teams, jurisdictions, departments] = await Promise.all([
        adminService.listTeams(),
        adminService.listJurisdictions(),
        adminService.listDepartments(),
      ])
      const list = users ?? (await adminService.listUsers({}))
      setOptions({
        departments: [...new Set([...departments.map((d) => d.name), ...list.map((u) => u.department)])],
        jurisdictions: jurisdictions.map((j) => ({ id: j.id, code: j.code, name: j.regulator })),
        teams: teams.map((t) => ({ id: t.id, name: t.name })),
        institutions,
        supervisors: [...new Set(list.map((u) => u.displayName))],
      })
    }
    setWizardOpen(true)
  }

  const departments = useMemo(() => [...new Set((users ?? []).map((u) => u.department))].sort(), [users])

  const rows = useMemo(() => {
    if (!users) return []
    const q = search.trim().toLowerCase()
    return users
      .filter((u) => !fDepartment || u.department === fDepartment)
      .filter((u) => !fRole || u.roles.includes(fRole as DemoRole))
      .filter((u) => !fStatus || u.accountStatus === fStatus)
      .filter((u) => !fMfa || u.mfaStatus === fMfa)
      .filter(
        (u) =>
          !fInstitution ||
          u.institutionIds.includes(fInstitution) ||
          u.portal?.institutionId === fInstitution,
      )
      .filter(
        (u) =>
          !q ||
          `${u.displayName} ${u.email} ${u.staffId} ${u.jobTitle} ${u.department}`.toLowerCase().includes(q),
      )
  }, [users, search, fDepartment, fRole, fStatus, fMfa, fInstitution])

  const stats = useMemo(() => {
    const all = users ?? []
    return {
      total: all.length,
      active: all.filter((u) => u.accountStatus === 'Active').length,
      attention: all.filter((u) => u.accountStatus === 'Suspended' || u.accountStatus === 'Pending').length,
      mfa: all.filter((u) => u.mfaStatus === 'Enabled').length,
    }
  }, [users])

  const columns = useMemo<Array<ColumnDef<AdminUser, unknown>>>(
    () => [
      {
        id: 'user',
        accessorFn: (u) => u.displayName,
        header: 'User',
        cell: ({ row }) => (
          <span className="flex items-center gap-2.5">
            <UserAvatar initials={row.original.initials} name={row.original.displayName} size={30} />
            <span className="min-w-0">
              <span className="block truncate text-[13px] font-semibold text-ink">{row.original.displayName}</span>
              <span className="block font-mono text-[10px] text-ink-tertiary">{row.original.staffId}</span>
            </span>
          </span>
        ),
      },
      {
        accessorKey: 'email',
        header: 'Email',
        cell: ({ row }) => <span className="text-xs text-ink-secondary">{row.original.email}</span>,
      },
      {
        accessorKey: 'department',
        header: 'Department / title',
        cell: ({ row }) => (
          <span className="block max-w-[220px]">
            <span className="block truncate text-xs text-ink">{row.original.department}</span>
            <span className="block truncate text-[11px] text-ink-secondary">{row.original.jobTitle}</span>
          </span>
        ),
      },
      {
        id: 'roles',
        accessorFn: (u) => u.roles.map((r) => DEMO_ROLE_LABELS[r]).join(', '),
        header: 'Role(s)',
        cell: ({ row }) => (
          <span className="flex flex-wrap gap-1">
            {row.original.roles.map((r) => (
              <span key={r} className="rounded-full bg-tint-blue px-2 py-0.5 text-[10px] font-semibold text-primary">
                {DEMO_ROLE_LABELS[r]}
              </span>
            ))}
          </span>
        ),
      },
      {
        id: 'portfolio',
        accessorFn: (u) => u.portfolioLabel ?? '',
        header: 'Portfolio',
        cell: ({ row }) => (
          <span className="text-xs text-ink-secondary">
            {row.original.portfolioLabel ?? '—'}
            {row.original.provisional && (
              <span className="ml-1.5 rounded-full bg-accent/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-accent-dark">
                New (demo)
              </span>
            )}
          </span>
        ),
      },
      {
        accessorKey: 'accountStatus',
        header: 'Status',
        cell: ({ row }) => <AccountStatusBadge status={row.original.accountStatus} />,
      },
      {
        accessorKey: 'mfaStatus',
        header: 'MFA (demo)',
        cell: ({ row }) => <MfaBadge status={row.original.mfaStatus} />,
      },
      {
        id: 'lastLogin',
        accessorFn: (u) => u.lastLogin ?? '',
        header: 'Last login (mock)',
        cell: ({ row }) => (
          <span className="text-xs text-ink-secondary">
            {row.original.lastLogin ? formatRelativeTime(row.original.lastLogin) : 'Never'}
          </span>
        ),
      },
      {
        accessorKey: 'createdDate',
        header: 'Created',
        cell: ({ row }) => <span className="text-xs text-ink-secondary">{formatDate(row.original.createdDate)}</span>,
      },
    ],
    [],
  )

  if (institutionActor) {
    return (
      <div>
        <PageHeader title="User Management" subtitle="Regulator-only administration screen (Spec §14.1)" />
        <PermissionNote
          action="manage-users"
          hint="Institution portal roles manage their organisation users in the portal (Phase 6B); regulator user administration is refused in the prototype (§19)."
        />
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        title="User Management"
        subtitle={
          <span className="flex flex-wrap items-center gap-x-2">
            <span>
              Regulator staff, portal users and observers — the SAME 17 §19 demo identities, administered for the
              prototype session
            </span>
            <AdminPill />
          </span>
        }
        actions={
          canManage ? (
            <Button variant="primary" iconLeft={<UserPlus className="h-3.5 w-3.5" />} onClick={() => void openWizard()}>
              Add user
            </Button>
          ) : (
            <span className="rounded-lg border border-line bg-page px-3 py-1.5 text-[11px] text-ink-secondary">
              Provisioning users requires the manage-users demo permission
            </span>
          )
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Demo user accounts" value={stats.total} icon={Users} tone="blue" footer="The 17 §19 identities + session provisioning" />
        <StatCard label="Active accounts" value={stats.active} icon={ShieldCheck} tone="green" footer="Signed-in capable (demo)" />
        <StatCard label="Pending / suspended" value={stats.attention} icon={UserCog} tone="orange" footer="Needs administrator attention" />
        <StatCard label="MFA enrolled" value={stats.mfa} icon={KeyRound} tone="purple" footer="Mock MFA status (demo)" />
      </div>

      {users === null ? (
        <LoadingSkeleton rows={8} className="rounded-xl border border-line bg-card" />
      ) : (
        <DataTable<AdminUser>
          columns={columns}
          data={rows}
          title="User register"
          headerAction={<span className="text-xs text-ink-secondary">{rows.length} users · demo data</span>}
          getRowId={(row) => row.id}
          onRowClick={(row) => navigate(`/app/admin/users/${row.id}`)}
          onRetry={() => void load()}
          initialPageSize={10}
          emptyTitle="No users match"
          emptyDescription="Adjust the filters — the demo dataset seeds one identity for each of the 17 §19 roles."
          emptyAction={canManage ? { label: 'Add user', onClick: () => void openWizard() } : undefined}
          toolbar={
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <TextInput
                aria-label="Search users"
                placeholder="Search name, email, staff ID or title…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <Select
                aria-label="Filter by department"
                placeholder="All departments"
                options={departments.map((d) => ({ value: d, label: d }))}
                value={fDepartment}
                onChange={(e) => setFDepartment(e.target.value)}
              />
              <Select
                aria-label="Filter by role"
                placeholder="All roles"
                options={DEMO_ROLE_ORDER.map((r) => ({ value: r, label: DEMO_ROLE_LABELS[r] }))}
                value={fRole}
                onChange={(e) => setFRole(e.target.value)}
              />
              <Select
                aria-label="Filter by status"
                placeholder="All statuses"
                options={['Active', 'Pending', 'Suspended', 'Deactivated'].map((s) => ({ value: s, label: s }))}
                value={fStatus}
                onChange={(e) => setFStatus(e.target.value)}
              />
              <Select
                aria-label="Filter by MFA status"
                placeholder="All MFA statuses"
                options={['Enabled', 'Required', 'Not enrolled'].map((s) => ({ value: s, label: s }))}
                value={fMfa}
                onChange={(e) => setFMfa(e.target.value)}
              />
              <Select
                aria-label="Filter by institution or portfolio assignment"
                placeholder="All institutions / portfolios"
                options={institutions.map((i) => ({ value: i.id, label: `${i.name} (${i.code})` }))}
                value={fInstitution}
                onChange={(e) => setFInstitution(e.target.value)}
              />
            </div>
          }
        />
      )}

      <AdminHonestyFooter />

      {options && (
        <UserFormWizard
          open={wizardOpen}
          onClose={() => setWizardOpen(false)}
          options={options}
          actor={actor}
          onSaved={(result) => {
            void load()
            toast.success(
              'Saved in prototype session',
              result.edited
                ? `${result.user.displayName} updated — session-only demo change (§17.4).`
                : `${result.user.displayName} provisioned — provisioning email Sent (demo); nothing real was created or sent.`,
            )
          }}
        />
      )}
    </div>
  )
}

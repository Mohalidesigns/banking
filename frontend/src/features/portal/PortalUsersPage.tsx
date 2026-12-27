import { useCallback, useState } from 'react'
import { useLoadEffect , useSyncEffect } from '@/hooks/useLoadEffect'
import { type ColumnDef } from '@tanstack/react-table'
import { UserPlus, Users } from 'lucide-react'
import { toast } from '@/components/feedback/toastStore'
import { Select, TextInput } from '@/components/forms/FormControls'
import { DataTable } from '@/components/data-display/DataTable'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { UserAvatar } from '@/components/ui/UserAvatar'
import {
  DemoActionPill,
  PortalHonestyFooter,
  PortalPermissionNote,
  PortalPill,
  PortalSignInRequired,
} from '@/features/portal/panels'
import { usePortalSession } from '@/features/portal/usePortalSession'
import { can } from '@/config/roles'
import { portalService } from '@/services/registry'
import { USE_LIVE_API } from '@/services/api/apiClient'
import type { PortalActorContext, PortalOrganisationUser, PortalUserRole } from '@/types/portal'
import { formatDate } from '@/utils/datetime'

/**
 * Organisation Users (Spec §15) — the institution administers its OWN portal
 * users (seeded from the three §19 demo identities plus fictional
 * colleagues). Administrator-only management per §19: add users (labelled
 * 'Created (demo)'), reactivate/deactivate — never your own signed-in
 * identity. Submitter and viewer personas get a designed read-only register.
 * All changes are session-only (§17.4); a real backend would provision and
 * enforce access server-side (Spec §18.6).
 */

const ROLE_TONES: Record<PortalUserRole, string> = {
  Administrator: 'bg-tint-purple text-purple',
  Submitter: 'bg-tint-blue text-primary',
  Viewer: 'bg-gray-100 text-gray-700',
}

export function PortalUsersPage() {
  const session = usePortalSession()
  const [users, setUsers] = useState<PortalOrganisationUser[] | null>(null)
  const [addOpen, setAddOpen] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)

  const canManage = session ? can(session.actorRole, 'manage-organisation-users') : false

  const load = useCallback(async () => {
    if (!session) return
    setUsers(await portalService.listOrganisationUsers(session))
  }, [session])

  useLoadEffect(load)

  if (!session) return <PortalSignInRequired />

  const toggleActive = async (u: PortalOrganisationUser) => {
    setBusyId(u.id)
    try {
      const updated = await portalService.setOrganisationUserActive(session, u.id, !u.active)
      if (!updated) {
        toast.error('Not allowed (demo)', u.id === session.actorId
          ? 'You cannot deactivate your own signed-in demo identity.'
          : 'This user could not be changed in the demo session.')
        return
      }
      await load()
      toast.success(
        USE_LIVE_API ? 'Status updated' : 'Saved in prototype session',
        USE_LIVE_API
          ? `${updated.fullName} is now ${updated.active ? 'active' : 'deactivated'}.`
          : `${updated.fullName} is now ${updated.active ? 'active' : 'deactivated'}. No real account was changed.`,
      )
    } finally {
      setBusyId(null)
    }
  }

  const columns: Array<ColumnDef<PortalOrganisationUser, unknown>> = [
    {
      id: 'user',
      header: 'User',
      cell: ({ row }) => (
        <div className="flex min-w-0 items-center gap-3">
          <UserAvatar
            initials={row.original.fullName.split(' ').map((p) => p[0]).slice(0, 2).join('')}
            name={row.original.fullName}
            size={32}
          />
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 truncate text-xs font-semibold text-ink">
              {row.original.fullName}
              {row.original.id === session.actorId && (
                <span className="rounded-full bg-tint-blue px-1.5 py-0.5 text-[9px] font-semibold uppercase text-primary">You</span>
              )}
            </p>
            <p className="truncate text-[11px] text-ink-secondary">{row.original.email}</p>
          </div>
        </div>
      ),
    },
    {
      accessorKey: 'jobTitle',
      header: 'Job title',
      cell: ({ row }) => <span className="text-xs text-ink-secondary">{row.original.jobTitle}</span>,
    },
    {
      accessorKey: 'role',
      header: 'Portal role',
      cell: ({ row }) => (
        <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[9px] font-semibold uppercase ${ROLE_TONES[row.original.role]}`}>
          {row.original.role}
        </span>
      ),
    },
    {
      accessorKey: 'lastSignIn',
      header: 'Last sign-in',
      cell: ({ row }) => (
        <span className="text-xs text-ink-secondary">
          {row.original.lastSignIn ? formatDate(row.original.lastSignIn) : 'Never (demo)'}
        </span>
      ),
    },
    {
      accessorKey: 'active',
      header: 'Status',
      cell: ({ row }) => (
        <span className="flex items-center gap-1.5">
          {row.original.active ? (
            <DemoActionPill label="Active" />
          ) : (
            <span className="inline-flex items-center rounded-full bg-gray-100 px-2 py-0.5 text-[9px] font-semibold uppercase text-gray-700">
              Deactivated
            </span>
          )}
          {row.original.originLabel && <DemoActionPill label={row.original.originLabel} />}
        </span>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Organisation Users"
        subtitle={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>Portal access for your institution — managed by your institution administrator</span>
            <PortalPill label="Session-only demo data" />
          </span>
        }
        actions={
          canManage ? (
            <Button variant="primary" size="sm" iconLeft={<UserPlus className="h-3.5 w-3.5" aria-hidden="true" />} onClick={() => setAddOpen(true)}>
              {USE_LIVE_API ? 'Add user' : 'Add user (demo)'}
            </Button>
          ) : undefined
        }
      />

      {!canManage && (
        <div className="mb-4">
          <PortalPermissionNote
            action="manage-organisation-users"
            hint="Only the Institution Administrator demo role manages portal users (Spec §19). Your persona can review the register read-only."
          />
        </div>
      )}

      <DataTable
        columns={columns}
        data={users ?? []}
        state={users === null ? 'loading' : users.length === 0 ? 'empty' : 'ready'}
        title="Portal users"
        rowActions={
          canManage
            ? (row) => (
                <Button
                  variant={row.active ? 'outline' : 'success'}
                  size="sm"
                  onClick={() => void toggleActive(row)}
                  disabled={busyId === row.id}
                  loading={busyId === row.id}
                >
                  {row.active ? 'Deactivate' : 'Reactivate'}
                </Button>
              )
            : undefined
        }
        emptyTitle="No portal users"
        emptyDescription="No organisation users are seeded for this institution (demo data)."
      />

      <PortalHonestyFooter>
        Organisation users are fictional demo records (Spec §17.5). Adds and status changes persist only for this
        prototype session, are labelled "Created (demo)", and no real account, invitation or notification is ever
        created (§17.4). Real provisioning and access enforcement would live in the backend (Spec §18.6).
      </PortalHonestyFooter>

      <AddUserModal open={addOpen} session={session} onClose={() => setAddOpen(false)} onAdded={load} />
    </div>
  )
}

function AddUserModal({
  open,
  session,
  onClose,
  onAdded,
}: {
  open: boolean
  session: PortalActorContext
  onClose: () => void
  onAdded: () => Promise<void>
}) {
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [jobTitle, setJobTitle] = useState('')
  const [role, setRole] = useState<PortalUserRole>('Viewer')
  const [err, setErr] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useSyncEffect(() => {
    if (open) {
      setFullName('')
      setEmail('')
      setJobTitle('')
      setRole('Viewer')
      setErr(null)
    }
  }, [open])

  const save = async () => {
    if (!fullName.trim() || !email.trim() || !jobTitle.trim()) {
      setErr('Name, email and job title are required.')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErr('Enter a valid (fictional) email address.')
      return
    }
    setSaving(true)
    try {
      const created = await portalService.addOrganisationUser(session, {
        fullName: fullName.trim(),
        email: email.trim(),
        jobTitle: jobTitle.trim(),
        role,
      })
      onClose()
      await onAdded()
      toast.success(
        USE_LIVE_API ? 'User created' : 'Created (demo)',
        USE_LIVE_API
          ? `${created.fullName} added and welcome email sent with temporary credentials.`
          : `${created.fullName} added to your organisation's portal users. Saved in prototype session — no real invitation was sent.`,
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={USE_LIVE_API ? 'Add organisation user' : 'Add organisation user (demo)'}
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-[10px] text-ink-tertiary">
            <Users className="h-3 w-3" aria-hidden="true" />
            Session-only record
          </span>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" onClick={() => void save()} disabled={saving} loading={saving}>
              Add user
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        <TextInput label="Full name" required value={fullName} onChange={(e) => setFullName(e.target.value)} error={err ?? undefined} placeholder="Fictional person (Spec §17.5)" />
        <TextInput label="Email" required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@yourbank.demo" />
        <TextInput label="Job title" required value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} placeholder="e.g. Regulatory Reporting Analyst" />
        <Select
          label="Portal role"
          value={role}
          onChange={(e) => setRole(e.target.value as PortalUserRole)}
          options={[
            { value: 'Administrator', label: 'Administrator — full portal access incl. users & profile' },
            { value: 'Submitter', label: 'Submitter — returns, requests, remediation, messaging' },
            { value: 'Viewer', label: 'Viewer — read-only access' },
          ]}
          help="Demo role mapping per Spec §19; a real deployment would enforce permissions server-side."
        />
      </div>
    </Modal>
  )
}

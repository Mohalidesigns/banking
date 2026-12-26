import { useCallback, useMemo, useState } from 'react'
import { useLoadEffect } from '@/hooks/useLoadEffect'
import { useNavigate } from 'react-router'
import type { ColumnDef } from '@tanstack/react-table'
import { Building2, Plus, Tags } from 'lucide-react'
import { DataTable } from '@/components/data-display/DataTable'
import { LoadingSkeleton } from '@/components/feedback/States'
import { toast } from '@/components/feedback/toastStore'
import { Select, TextArea, TextInput } from '@/components/forms/FormControls'
import { StatusBadge } from '@/components/ui/Badges'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { StatCard } from '@/components/ui/StatCard'
import { AdminHonestyFooter, AdminPill, PermissionNote } from '@/features/admin/panels'
import { can } from '@/config/roles'
import { useActor } from '@/hooks/useActor'
import { adminService } from '@/services/registry'
import { DemoPermissionError } from '@/services/contracts/errors'
import { isInstitutionRole } from '@/types/auth'
import type { InstitutionCategoryConfig } from '@/types/admin'

/**
 * Institution Categories (Spec §14.8). The configurable licence-category
 * list over the SAME categories the institution registry uses — counts are
 * derived live from the demo institutions. The examples (Deposit Money
 * Bank, Merchant Bank, Non-Interest Bank, Payment Service Bank, …) are not
 * a claim that all categories belong to one department's supervisory remit.
 * Add/edit is session-only (configure-institution-categories).
 */
export function InstitutionCategoriesPage() {
  const navigate = useNavigate()
  const actor = useActor()
  const canConfigure = can(actor.actorRole, 'configure-institution-categories')
  const institutionActor = isInstitutionRole(actor.actorRole)

  const [categories, setCategories] = useState<InstitutionCategoryConfig[] | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<InstitutionCategoryConfig | null>(null)
  const [draft, setDraft] = useState({ name: '', code: '', description: '', status: 'Active' as InstitutionCategoryConfig['status'] })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const list = await adminService.listInstitutionCategories()
    setCategories(list)
  }, [])

  useLoadEffect(load)

  const stats = useMemo(() => {
    const all = categories ?? []
    return {
      total: all.length,
      active: all.filter((c) => c.status === 'Active').length,
      institutions: all.reduce((sum, c) => sum + c.institutionCount, 0),
      custom: all.filter((c) => c.provisional).length,
    }
  }, [categories])

  const openCreate = () => {
    setEditing(null)
    setDraft({ name: '', code: '', description: '', status: 'Active' })
    setErrors({})
    setModalOpen(true)
  }

  const openEdit = (c: InstitutionCategoryConfig) => {
    setEditing(c)
    setDraft({ name: c.name, code: c.code, description: c.description, status: c.status })
    setErrors({})
    setModalOpen(true)
  }

  const save = async () => {
    const next: Record<string, string> = {}
    if (!draft.name.trim()) next.name = 'Category name is required.'
    if (!draft.code.trim()) next.code = 'Short code is required.'
    setErrors(next)
    if (Object.keys(next).length > 0) return
    setBusy(true)
    try {
      await adminService.saveInstitutionCategory(editing?.id ?? null, draft, actor)
      await load()
      setBusy(false)
      setModalOpen(false)
      toast.success('Saved in prototype session', `Category ${editing ? 'updated' : 'added'} — session-only (§17.4). New categories are not applied to existing demo institutions.`)
    } catch (err) {
      setBusy(false)
      if (err instanceof DemoPermissionError) toast.error('Demo permission denied', err.message)
      else toast.error('Demo action failed', err instanceof Error ? err.message : 'prototype error')
    }
  }

  const columns = useMemo<Array<ColumnDef<InstitutionCategoryConfig, unknown>>>(
    () => [
      {
        accessorKey: 'name',
        header: 'Category',
        cell: ({ row }) => (
          <span className="flex items-center gap-2 text-[13px] font-semibold text-ink">
            {row.original.name}
            {row.original.provisional && <AdminPill label="Custom (demo)" />}
          </span>
        ),
      },
      {
        accessorKey: 'code',
        header: 'Code',
        cell: ({ row }) => <span className="font-mono text-[11px] text-primary">{row.original.code}</span>,
      },
      {
        accessorKey: 'description',
        header: 'Description',
        cell: ({ row }) => <span className="text-xs text-ink-secondary">{row.original.description}</span>,
      },
      {
        accessorKey: 'institutionCount',
        header: 'Demo institutions',
        cell: ({ row }) =>
          row.original.institutionCount > 0 ? (
            <button
              type="button"
              className="cursor-pointer text-xs font-semibold text-primary hover:underline"
              onClick={(e) => {
                e.stopPropagation()
                navigate(`/app/institutions?category=${encodeURIComponent(row.original.name)}`)
              }}
            >
              {row.original.institutionCount} →
            </button>
          ) : (
            <span className="text-xs text-ink-secondary">0</span>
          ),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.status} tone={row.original.status === 'Active' ? 'active' : 'draft'} />,
      },
    ],
    [navigate],
  )

  if (institutionActor) {
    return (
      <div>
        <PageHeader title="Institution Categories" subtitle="Regulator-only administration screen (Spec §14.8)" />
        <PermissionNote action="configure-institution-categories" />
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        title="Institution Categories"
        subtitle={
          <span className="flex flex-wrap items-center gap-x-2">
            <span>Configurable licence categories — counts derived live from the demo institution registry</span>
            <AdminPill />
          </span>
        }
        actions={
          canConfigure ? (
            <Button variant="primary" iconLeft={<Plus className="h-3.5 w-3.5" />} onClick={openCreate}>
              Add category
            </Button>
          ) : (
            <span className="rounded-lg border border-line bg-page px-3 py-1.5 text-[11px] text-ink-secondary">
              Adding categories requires the configure-institution-categories demo permission
            </span>
          )
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Categories" value={stats.total} icon={Tags} tone="blue" footer="Registry licence categories" />
        <StatCard label="Active" value={stats.active} icon={Tags} tone="green" footer="Available on the create-institution form" />
        <StatCard label="Institutions categorised" value={stats.institutions} icon={Building2} tone="purple" footer="The 8 demo institutions (§17.5)" />
        <StatCard label="Custom (session)" value={stats.custom} icon={Plus} tone="orange" footer="Added during this prototype session" />
      </div>

      {categories === null ? (
        <LoadingSkeleton rows={6} className="rounded-xl border border-line bg-card" />
      ) : (
        <DataTable<InstitutionCategoryConfig>
          columns={columns}
          data={categories}
          title="Category register"
          headerAction={<span className="text-xs text-ink-secondary">{categories.length} categories</span>}
          getRowId={(row) => row.id}
          onRowClick={canConfigure ? (row) => openEdit(row) : undefined}
          onRetry={() => void load()}
          initialPageSize={20}
          emptyTitle="No categories"
          emptyDescription="The demo dataset seeds the eight registry categories."
        />
      )}

      <AdminHonestyFooter>
        The category examples (Deposit Money Bank, Merchant Bank, Non-Interest Bank, Payment Service Bank, …) are not
        a claim that all categories belong to one department&apos;s supervisory remit (Spec §14.8). The list is
        configurable; session additions reset via Command Centre → Refresh demo data.
      </AdminHonestyFooter>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit category — ${editing.name}` : 'Add institution category'}
        description="Session-only demo configuration (§17.4)."
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button variant="primary" loading={busy} onClick={() => void save()}>
              {editing ? 'Save changes' : 'Add category'} (demo)
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <TextInput label="Category name" required value={draft.name} error={errors.name} onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))} />
          <TextInput label="Short code" required help="e.g. DMB, MB, PSB" value={draft.code} error={errors.code} onChange={(e) => setDraft((d) => ({ ...d, code: e.target.value }))} />
          <TextArea label="Description" rows={3} value={draft.description} onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))} />
          <Select
            label="Status"
            options={['Active', 'Retired'].map((s) => ({ value: s, label: s }))}
            value={draft.status}
            onChange={(e) => setDraft((d) => ({ ...d, status: e.target.value as InstitutionCategoryConfig['status'] }))}
          />
        </div>
      </Modal>
    </div>
  )
}

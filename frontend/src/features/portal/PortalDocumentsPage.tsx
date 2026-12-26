import { useCallback, useMemo, useState } from 'react'
import { useLoadEffect , useSyncEffect } from '@/hooks/useLoadEffect'
import { type ColumnDef } from '@tanstack/react-table'
import { EyeOff, FolderOpen, Upload } from 'lucide-react'
import { toast } from '@/components/feedback/toastStore'
import { Select, TextInput } from '@/components/forms/FormControls'
import { DataTable } from '@/components/data-display/DataTable'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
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
import type { PortalActorContext, PortalDocument, PortalDocumentPage as PortalDocumentPageData } from '@/types/portal'
import type { InstitutionDocument } from '@/types/institution'
import { formatDate } from '@/utils/datetime'

/**
 * Documents (Spec §15) — the institution's own document register, projected
 * from the shared institution repository. Confidentiality-suppressed content
 * stays suppressed: Restricted-class regulator documents are never shown,
 * and the withheld count is reported honestly instead of silently dropped
 * (Spec §11.4). Uploads are simulated (§17.4).
 */

const CATEGORY_OPTIONS: Array<{ value: InstitutionDocument['category']; label: string }> = [
  { value: 'Financial Statements', label: 'Financial Statements' },
  { value: 'Governance', label: 'Governance' },
  { value: 'Correspondence', label: 'Correspondence' },
  { value: 'Remediation Plan', label: 'Remediation Plan' },
  { value: 'Other', label: 'Other' },
]

const CONF_TONE: Record<string, string> = {
  Public: 'bg-tint-green text-success',
  Internal: 'bg-tint-blue text-primary',
  Confidential: 'bg-tint-orange text-warning',
}

export function PortalDocumentsPage() {
  const session = usePortalSession()
  const [page, setPage] = useState<PortalDocumentPageData | null>(null)
  const [category, setCategory] = useState<string>('all')
  const [uploadOpen, setUploadOpen] = useState(false)

  const canUpload = session ? can(session.actorRole, 'upload-evidence') : false

  const load = useCallback(async () => {
    if (!session) return
    setPage(await portalService.listDocuments(session))
  }, [session])

  useLoadEffect(load)

  const filtered = useMemo(() => {
    if (!page) return []
    return category === 'all' ? page.documents : page.documents.filter((d) => d.category === category)
  }, [page, category])

  const columns = useMemo<Array<ColumnDef<PortalDocument, unknown>>>(
    () => [
      {
        accessorKey: 'title',
        header: 'Document',
        cell: ({ row }) => (
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-ink">{row.original.title}</p>
            <p className="text-[11px] text-ink-secondary">
              {row.original.category} · v{row.original.version}
            </p>
          </div>
        ),
      },
      {
        accessorKey: 'uploadedDate',
        header: 'Uploaded',
        cell: ({ row }) => <span className="text-xs text-ink-secondary">{formatDate(row.original.uploadedDate)}</span>,
      },
      {
        accessorKey: 'uploader',
        header: 'By',
        cell: ({ row }) => <span className="text-xs text-ink-secondary">{row.original.uploader}</span>,
      },
      {
        accessorKey: 'confidentiality',
        header: 'Handling',
        cell: ({ row }) => (
          <span
            className={`inline-flex items-center rounded-full px-2 py-0.5 text-[9px] font-semibold uppercase ${CONF_TONE[row.original.confidentiality] ?? 'bg-gray-100 text-gray-700'}`}
          >
            {row.original.confidentiality}
          </span>
        ),
      },
    ],
    [],
  )

  if (!session) return <PortalSignInRequired />

  return (
    <div>
      <PageHeader
        title="Documents"
        subtitle={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>Your institution's document register shared with the Authority</span>
            <PortalPill label="Illustrative demo data" />
          </span>
        }
        actions={
          canUpload ? (
            <Button variant="primary" size="sm" iconLeft={<Upload className="h-3.5 w-3.5" aria-hidden="true" />} onClick={() => setUploadOpen(true)}>
              Upload document
            </Button>
          ) : undefined
        }
      />

      {!canUpload && (
        <div className="mb-4">
          <PortalPermissionNote
            action="upload-evidence"
            hint="Your demo role can browse the register read-only. The Institution Administrator or Submitter identities can upload documents."
          />
        </div>
      )}

      {page && page.suppressedRestrictedCount > 0 && (
        <div className="mb-4 flex items-start gap-3 rounded-xl border border-warning/40 bg-tint-yellow p-3">
          <EyeOff className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
          <p className="text-xs leading-relaxed text-ink-secondary">
            <span className="font-semibold text-ink">
              {page.suppressedRestrictedCount} Restricted-class document{page.suppressedRestrictedCount === 1 ? '' : 's'} withheld
            </span>{' '}
            — content classified Restricted by the Authority is not visible in the institution portal (Spec §11.4).
          </p>
        </div>
      )}

      <DataTable
        columns={columns}
        data={filtered}
        state={page === null ? 'loading' : filtered.length === 0 ? 'empty' : 'ready'}
        title="Document register"
        toolbar={
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-ink-tertiary">Category</span>
            <div className="w-52">
              <Select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                options={[{ value: 'all', label: 'All categories' }, ...CATEGORY_OPTIONS]}
                aria-label="Filter by category"
              />
            </div>
          </div>
        }
        emptyTitle="No documents"
        emptyDescription="No documents match the current filter for your institution (demo data)."
      />

      <PortalHonestyFooter>
        Documents are projected from the shared institution register for your institution only. Uploads are simulated
        — metadata is recorded and labelled "Simulated upload (demo)", but no real file is stored (§17.4).
      </PortalHonestyFooter>

      <UploadDocumentModal
        open={uploadOpen}
        session={session}
        onClose={() => setUploadOpen(false)}
        onUploaded={async () => {
          await load()
        }}
      />
    </div>
  )
}

function UploadDocumentModal({
  open,
  session,
  onClose,
  onUploaded,
}: {
  open: boolean
  session: PortalActorContext
  onClose: () => void
  onUploaded: () => Promise<void>
}) {
  const [fileName, setFileName] = useState('')
  const [category, setCategory] = useState<InstitutionDocument['category']>('Financial Statements')
  const [err, setErr] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useSyncEffect(() => {
    if (open) {
      setFileName('')
      setCategory('Financial Statements')
      setErr(null)
    }
  }, [open])

  const upload = async () => {
    if (!fileName.trim()) {
      setErr('Enter the simulated file name.')
      return
    }
    setSaving(true)
    try {
      await portalService.uploadDocument(session, { fileName: fileName.trim(), category, sizeKb: 256 })
      onClose()
      await onUploaded()
      toast.success('Simulated upload (demo)', `${fileName.trim()} added to your institution's document register. No real file is stored.`)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Upload document (demo)"
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <DemoActionPill label="Simulated upload (demo)" />
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" onClick={() => void upload()} disabled={saving} loading={saving}>
              Upload
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-lg border border-line bg-page p-3">
          <FolderOpen className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <p className="text-[11px] leading-relaxed text-ink-secondary">
            No real file is transmitted or stored. The document metadata is recorded in the prototype session and
            appears in both the portal and the Authority's institution profile (Spec §17.4).
          </p>
        </div>
        <TextInput label="File name" required value={fileName} onChange={(e) => setFileName(e.target.value)} error={err ?? undefined} placeholder="e.g. Q3-2026-financial-statements.pdf" />
        <Select
          label="Category"
          value={category}
          onChange={(e) => setCategory(e.target.value as InstitutionDocument['category'])}
          options={CATEGORY_OPTIONS}
        />
      </div>
    </Modal>
  )
}

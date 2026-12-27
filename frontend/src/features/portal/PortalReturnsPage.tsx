import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLoadEffect } from '@/hooks/useLoadEffect'
import { useSearchParams } from 'react-router'
import { type ColumnDef } from '@tanstack/react-table'
import { CalendarCheck, FileSpreadsheet, ShieldCheck, Upload } from 'lucide-react'
import { EmptyState } from '@/components/feedback/States'
import { toast } from '@/components/feedback/toastStore'
import { Checkbox, TextArea, TextInput } from '@/components/forms/FormControls'
import { DataTable } from '@/components/data-display/DataTable'
import { Button } from '@/components/ui/Button'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { Drawer } from '@/components/ui/Drawer'
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import {
  DemoActionPill,
  PortalHonestyFooter,
  PortalPermissionNote,
  PortalPill,
  PortalSignInRequired,
  PortalStatusBadge,
} from '@/features/portal/panels'
import { usePortalSession } from '@/features/portal/usePortalSession'
import { can } from '@/config/roles'
import { portalService } from '@/services/registry'
import { USE_LIVE_API } from '@/services/api/apiClient'
import type { PortalReturnDetail, PortalReturnRow } from '@/types/portal'
import { formatDate } from '@/utils/datetime'
import { cx } from '@/utils/cx'

/**
 * Regulatory Returns — institution side (Spec §11.4 + §15). The institution
 * sees ONLY its own submissions and their review state, projected from the
 * SAME returns repository the regulator screens read. Functions: submission
 * list/calendar state, prepare → validate draft → submit for certification
 * (simulated upload, §17.4), view submission status and data, and
 * correct/resubmit after a rejection. Internal validation tooling and
 * review workflow controls stay on the regulator side.
 */

type FilterKey = 'all' | 'due' | 'submitted'

export function PortalReturnsPage() {
  const session = usePortalSession()
  const [searchParams, setSearchParams] = useSearchParams()
  const [rows, setRows] = useState<PortalReturnRow[] | null>(null)
  const [detail, setDetail] = useState<PortalReturnDetail | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)
  const [submitOpen, setSubmitOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  const filter = (searchParams.get('filter') ?? 'all') as FilterKey
  const openRef = searchParams.get('ref')
  const canSubmit = session ? can(session.actorRole, 'submit-return') : false

  const load = useCallback(async () => {
    if (!session) return
    setRows(await portalService.listReturns(session))
  }, [session])

  useLoadEffect(load)

  // ?ref=SUB-… deep link opens the submission detail.
  useEffect(() => {
    if (!session || !openRef || !rows) return
    const row = rows.find((r) => r.reference === openRef)
    if (!row) return
    let cancelled = false
    void portalService.getReturn(session, row.id).then((d) => {
      if (!cancelled && d) {
        setDetail(d)
        setDetailOpen(true)
      }
    })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, openRef, rows])

  const filtered = useMemo(() => {
    if (!rows) return []
    if (filter === 'due') return rows.filter((r) => !r.submittedAt || r.actionable)
    if (filter === 'submitted') return rows.filter((r) => Boolean(r.submittedAt))
    return rows
  }, [rows, filter])

  const columns = useMemo<Array<ColumnDef<PortalReturnRow, unknown>>>(
    () => [
      {
        accessorKey: 'reference',
        header: 'Reference',
        cell: ({ row }) => <span className="font-mono text-xs font-semibold text-primary">{row.original.reference}</span>,
      },
      {
        id: 'return',
        header: 'Return',
        cell: ({ row }) => (
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-ink">
              {row.original.returnCode} — {row.original.returnName}
            </p>
            <p className="text-[11px] text-ink-secondary">{row.original.period}</p>
          </div>
        ),
      },
      {
        accessorKey: 'dueDate',
        header: 'Due date',
        cell: ({ row }) => (
          <span className={cx('text-xs', row.original.status === 'Overdue' && !row.original.submittedAt ? 'font-semibold text-error' : 'text-ink-secondary')}>
            {formatDate(row.original.dueDate)}
          </span>
        ),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <PortalStatusBadge status={row.original.status} />,
      },
      {
        accessorKey: 'reviewStatus',
        header: 'Review',
        cell: ({ row }) => <PortalStatusBadge status={row.original.reviewStatus} />,
      },
      {
        accessorKey: 'version',
        header: 'Ver.',
        cell: ({ row }) => <span className="text-xs text-ink-secondary">v{row.original.version}</span>,
      },
    ],
    [],
  )

  if (!session) return <PortalSignInRequired />

  const openDetail = async (row: PortalReturnRow) => {
    const d = await portalService.getReturn(session, row.id)
    if (!d) {
      toast.error('Not available', 'This submission is not visible to your institution (demo scope).')
      return
    }
    setDetail(d)
    setDetailOpen(true)
    setSearchParams((p) => {
      const next = new URLSearchParams(p)
      next.set('ref', row.reference)
      return next
    })
  }

  const closeDetail = () => {
    setDetailOpen(false)
    setSearchParams((p) => {
      const next = new URLSearchParams(p)
      next.delete('ref')
      return next
    })
  }

  return (
    <div>
      <PageHeader
        title="Regulatory Returns"
        subtitle={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>Your institution's submissions and their review status — only your own records are visible</span>
            <PortalPill label="Illustrative demo data" />
          </span>
        }
      />

      {!canSubmit && (
        <div className="mb-4">
          <PortalPermissionNote
            action="submit-return"
            hint="Your demo role can review submission status read-only. The Institution Administrator or Submitter identities can prepare and lodge returns."
          />
        </div>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-2" role="group" aria-label="Filter returns">
        {(['all', 'due', 'submitted'] as FilterKey[]).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() =>
              setSearchParams((p) => {
                const next = new URLSearchParams(p)
                if (key === 'all') next.delete('filter')
                else next.set('filter', key)
                return next
              })
            }
            className={cx(
              'cursor-pointer rounded-full px-3 py-1.5 text-xs font-semibold transition-colors',
              filter === key ? 'bg-primary text-white' : 'border border-line bg-card text-ink-secondary hover:bg-page',
            )}
          >
            {key === 'all' ? 'All returns' : key === 'due' ? 'Due / actionable' : 'Submitted'}
          </button>
        ))}
      </div>

      <DataTable
        columns={columns}
        data={filtered}
        state={rows === null ? 'loading' : filtered.length === 0 ? 'empty' : 'ready'}
        title="Submission register"
        onRowClick={(row) => void openDetail(row)}
        getRowId={(row) => row.id}
        emptyTitle="No returns in this view"
        emptyDescription="No submissions match the current filter for your institution (demo data)."
        rowActions={(row) =>
          row.actionable && canSubmit ? (
            <Button
              variant="primary"
              size="sm"
              iconLeft={<Upload className="h-3.5 w-3.5" aria-hidden="true" />}
              onClick={() => {
                setDetail(null)
                void portalService.getReturn(session, row.id).then((d) => {
                  if (!d) return
                  setDetail(d)
                  setSubmitOpen(true)
                })
              }}
            >
              {row.submittedAt ? 'Correct & resubmit' : 'Prepare & submit'}
            </Button>
          ) : row.actionable ? (
            <span className="text-[10px] text-ink-tertiary">Submitter action required</span>
          ) : null
        }
      />

      <PortalHonestyFooter>
        Return figures, validation results and review states are illustrative demo data projected from the shared
        prototype dataset (Spec §11.4/§17.5). Uploads are simulated — no real file leaves the browser, and
        submissions persist only for this session (§17.4).
      </PortalHonestyFooter>

      {/* Submission detail drawer */}
      <Drawer open={detailOpen && !submitOpen} onClose={closeDetail} title={detail ? `${detail.returnCode} — ${detail.period}` : ''} width="560px">
        {detail && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <PortalStatusBadge status={detail.status} />
              <PortalStatusBadge status={detail.reviewStatus} />
              <DemoActionPill label={`Version ${detail.version}`} />
              {detail.submittedAt && <DemoActionPill label={PORTAL_SUBMITTED_LABEL} />}
            </div>
            <dl className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <dt className="text-ink-tertiary">Reference</dt>
                <dd className="font-mono font-semibold text-ink">{detail.reference}</dd>
              </div>
              <div>
                <dt className="text-ink-tertiary">Due date</dt>
                <dd className="text-ink">{formatDate(detail.dueDate)}</dd>
              </div>
              <div>
                <dt className="text-ink-tertiary">Frequency</dt>
                <dd className="text-ink">{detail.frequency}</dd>
              </div>
              <div>
                <dt className="text-ink-tertiary">Format</dt>
                <dd className="text-ink">{detail.submissionFormat}</dd>
              </div>
              {detail.submittedAt && (
                <div>
                  <dt className="text-ink-tertiary">Submitted</dt>
                  <dd className="text-ink">{formatDate(detail.submittedAt)}</dd>
                </div>
              )}
              {detail.certifiedByName && (
                <div>
                  <dt className="text-ink-tertiary">Certified by</dt>
                  <dd className="text-ink">{detail.certifiedByName} (demo)</dd>
                </div>
              )}
            </dl>

            {detail.fileMetadata && (
              <div className="rounded-lg border border-line bg-page p-3">
                <p className="flex items-center gap-2 text-xs font-semibold text-ink">
                  <FileSpreadsheet className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  {detail.fileMetadata.fileName}
                  <DemoActionPill label="Simulated upload (demo)" />
                </p>
                <p className="mt-1 text-[11px] text-ink-secondary">
                  {detail.fileMetadata.sizeKb} KB · uploaded {formatDate(detail.fileMetadata.uploadedAt)} by{' '}
                  {detail.fileMetadata.uploadedByName}. No real file is stored (§17.4).
                </p>
              </div>
            )}

            {detail.validationIssues.length > 0 && (
              <Card>
                <CardHeader title="Demo validation results" subtitle="Illustrative rule engine — not a real validation service" />
                <CardBody>
                  <ul className="space-y-2">
                    {detail.validationIssues.map((v) => (
                      <li key={v.id} className="flex items-start gap-2 text-xs">
                        <span
                          className={cx(
                            'mt-0.5 rounded-full px-2 py-0.5 text-[9px] font-semibold uppercase',
                            v.severity === 'Error' ? 'bg-tint-red text-error' : 'bg-tint-yellow text-warning',
                          )}
                        >
                          {v.severity}
                        </span>
                        <span className="text-ink-secondary">
                          <span className="font-semibold text-ink">{v.fieldLabel}</span> — {v.message}
                        </span>
                      </li>
                    ))}
                  </ul>
                </CardBody>
              </Card>
            )}

            <Card>
              <CardHeader title="Reported data" subtitle="Data points as lodged (demo figures)" />
              <CardBody>
                <div className="max-h-56 overflow-y-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-line text-[10px] uppercase tracking-wide text-ink-tertiary">
                        <th className="py-1.5 pr-2">Field</th>
                        <th className="py-1.5 pr-2">Section</th>
                        <th className="py-1.5 text-right">Value</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.data.map((d) => (
                        <tr key={d.fieldCode} className="border-b border-line/60">
                          <td className="py-1.5 pr-2 text-ink">{d.label}</td>
                          <td className="py-1.5 pr-2 text-ink-secondary">{d.section}</td>
                          <td className="py-1.5 text-right font-mono text-ink">
                            {d.value}
                            {d.unit && <span className="ml-1 text-[10px] text-ink-tertiary">{d.unit}</span>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardBody>
            </Card>

            {detail.reviewNotes.length > 0 && (
              <Card>
                <CardHeader title="Supervisory review outcomes" subtitle="Decisions and notes shared with your institution" />
                <CardBody>
                  <ul className="space-y-3">
                    {detail.reviewNotes.map((n) => (
                      <li key={n.id} className="text-xs">
                        <p className="font-semibold text-ink">
                          {n.decision ?? 'Note'} · {n.authorName}
                        </p>
                        <p className="mt-0.5 text-ink-secondary">{n.text}</p>
                        <p className="mt-0.5 text-[10px] text-ink-tertiary">{formatDate(n.at)}</p>
                      </li>
                    ))}
                  </ul>
                </CardBody>
              </Card>
            )}

            <Card>
              <CardHeader title="Submission history" subtitle="Institution-facing events only" />
              <CardBody>
                {detail.activity.length === 0 ? (
                  <EmptyState title="No events yet" description="Submission events will appear here once you lodge this return (demo)." />
                ) : (
                  <ul className="space-y-3">
                    {detail.activity.map((a) => (
                      <li key={a.id} className="flex gap-3 text-xs">
                        <CalendarCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                        <div>
                          <p className="font-semibold text-ink">{a.action}</p>
                          <p className="mt-0.5 text-ink-secondary">{a.detail}</p>
                          <p className="mt-0.5 text-[10px] text-ink-tertiary">{formatDate(a.at)}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </CardBody>
            </Card>

            {detail.actionable && canSubmit && (
              <Button
                variant="primary"
                className="w-full"
                iconLeft={<Upload className="h-4 w-4" aria-hidden="true" />}
                onClick={() => setSubmitOpen(true)}
              >
                {detail.submittedAt
                  ? USE_LIVE_API ? 'Correct & resubmit' : 'Correct & resubmit (demo)'
                  : USE_LIVE_API ? 'Prepare & submit' : 'Prepare & submit (demo)'}
              </Button>
            )}
          </div>
        )}
      </Drawer>

      {/* Prepare & submit modal — simulated upload + certification (§11.4) */}
      <SubmitReturnModal
        open={submitOpen}
        detail={detail}
        busy={busy}
        onClose={() => setSubmitOpen(false)}
        onSubmit={async (input) => {
          if (!session || !detail) return
          setBusy(true)
          try {
            const updated = await portalService.submitReturn(session, detail.id, input)
            if (!updated) {
              toast.error('Submission failed', 'This return could not be submitted in the demo session.')
              return
            }
            setSubmitOpen(false)
            setDetail(updated)
            setDetailOpen(true)
            await load()
            toast.success(
              USE_LIVE_API ? 'Return submitted' : 'Submitted (demo)',
              USE_LIVE_API
                ? `${updated.reference} v${updated.version} lodged for supervisory review.`
                : `${updated.reference} v${updated.version} lodged for supervisory review. Saved in prototype session — no real filing occurred.`,
            )
          } finally {
            setBusy(false)
          }
        }}
        onValidate={async () => {
          if (!session || !detail) return
          setBusy(true)
          try {
            const validated = await portalService.validateReturn(session, detail.id)
            if (validated) {
              setDetail(validated)
              toast.info('Demo validation complete', `Illustrative rule engine: ${validated.validationIssues.length} issue(s) — ${validated.validation}.`)
            }
          } finally {
            setBusy(false)
          }
        }}
      />
    </div>
  )
}

const PORTAL_SUBMITTED_LABEL = 'Submitted (demo)'

function SubmitReturnModal({
  open,
  detail,
  busy,
  onClose,
  onSubmit,
  onValidate,
}: {
  open: boolean
  detail: PortalReturnDetail | null
  busy: boolean
  onClose: () => void
  onSubmit: (input: { fileName: string; sizeKb: number; certificationNote: string }) => Promise<void>
  onValidate: () => Promise<void>
}) {
  const [fileName, setFileName] = useState('')
  const [sizeKb, setSizeKb] = useState('480')
  const [note, setNote] = useState('')
  const [certified, setCertified] = useState(false)
  const [errors, setErrors] = useState<{ fileName?: string; certification?: string }>({})

  useEffect(() => {
    if (open) {
      setFileName(detail ? `${detail.returnCode}-${detail.period.replace(/\s+/g, '-')}.xlsx` : '')
      setSizeKb('480')
      setNote('')
      setCertified(false)
      setErrors({})
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  if (!detail) return null

  const submit = async () => {
    const next: typeof errors = {}
    if (!fileName.trim()) next.fileName = 'Enter the simulated file name for this submission.'
    if (!certified) next.certification = 'Certification is required before submitting (§11.4).'
    setErrors(next)
    if (Object.keys(next).length > 0) return
    await onSubmit({ fileName: fileName.trim(), sizeKb: Number(sizeKb) || 0, certificationNote: note.trim() || 'Certified for submission (demo).' })
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={USE_LIVE_API ? `Submit ${detail.reference}` : `Submit ${detail.reference} (demo)`}
      size="lg"
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <Button variant="outline" size="sm" onClick={() => void onValidate()} disabled={busy}>
            Validate draft
          </Button>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={onClose} disabled={busy}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" onClick={() => void submit()} disabled={busy} loading={busy}>
              Submit for certification
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="rounded-lg border border-accent/40 bg-accent/10 p-3">
          <p className="flex items-center gap-2 text-xs font-semibold text-ink">
            <ShieldCheck className="h-4 w-4 text-accent-dark" aria-hidden="true" />
            Simulated upload (demo)
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-ink-secondary">
            No real file is uploaded or stored. The submission is recorded in the prototype session and marked
            "Submitted (demo)"; the Authority's review queue receives a demo notification.
          </p>
        </div>

        <TextInput
          label="Return file name"
          required
          value={fileName}
          onChange={(e) => setFileName(e.target.value)}
          error={errors.fileName}
          help="Simulated — the file name is recorded with the submission metadata."
        />
        <TextInput
          label="File size (KB)"
          type="number"
          min={1}
          value={sizeKb}
          onChange={(e) => setSizeKb(e.target.value)}
          help="Demo metadata only."
        />

        {detail.certificationStatement && (
          <div className="rounded-lg border border-line bg-page p-3">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-tertiary">Certification statement</p>
            <p className="mt-1 text-xs leading-relaxed text-ink-secondary">{detail.certificationStatement}</p>
          </div>
        )}

        <TextArea
          label="Certification note (optional)"
          rows={3}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="e.g. Figures reconciled to the demo general ledger; late-submission reason if applicable."
        />

        <Checkbox
          label="I certify this return on behalf of the institution (demo certification)"
          checked={certified}
          onChange={(e) => setCertified(e.target.checked)}
          error={errors.certification}
        />
      </div>
    </Modal>
  )
}

import { useCallback, useMemo, useState } from 'react'
import { useLoadEffect , useSyncEffect } from '@/hooks/useLoadEffect'
import { useSearchParams } from 'react-router'
import { CalendarPlus, FileCheck, Paperclip, Repeat, Send, Target } from 'lucide-react'
import { EmptyState } from '@/components/feedback/States'
import { toast } from '@/components/feedback/toastStore'
import { TextArea, TextInput } from '@/components/forms/FormControls'
import { Button } from '@/components/ui/Button'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { Drawer } from '@/components/ui/Drawer'
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { ProgressBar } from '@/components/ui/Progress'
import {
  DemoActionPill,
  PortalHonestyFooter,
  PortalPermissionNote,
  PortalPill,
  PortalSignInRequired,
  PortalStatusBadge,
  RefChip,
} from '@/features/portal/panels'
import { usePortalSession } from '@/features/portal/usePortalSession'
import { can } from '@/config/roles'
import { portalService } from '@/services/registry'
import type { PortalActorContext, PortalRemediationItem } from '@/types/portal'
import { formatDate } from '@/utils/datetime'
import { cx } from '@/utils/cx'

/**
 * Remediation & Findings response — institution side (Spec §15). Reads the
 * SAME corrective-action records as the regulator's Follow-Up & Remediation
 * screen, scoped to the signed-in institution, and shows each finding ONLY
 * through its approved institution-facing description (never the five-Cs,
 * severity rationale or supervisory approval trail — §11.4). The
 * institution submits progress updates, simulated evidence and extension
 * requests; validation and closure remain regulator-only (§7.8 hard rule).
 */
export function PortalRemediationPage() {
  const session = usePortalSession()
  const [searchParams, setSearchParams] = useSearchParams()
  const [items, setItems] = useState<PortalRemediationItem[] | null>(null)
  const [selected, setSelected] = useState<PortalRemediationItem | null>(null)
  const [busy, setBusy] = useState(false)
  const [updateText, setUpdateText] = useState('')
  const [progressInput, setProgressInput] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [evidenceOpen, setEvidenceOpen] = useState(false)
  const [extensionOpen, setExtensionOpen] = useState(false)

  const openRef = searchParams.get('ref')
  const canUpdate = session ? can(session.actorRole, 'submit-remediation-update') : false
  const canUpload = session ? can(session.actorRole, 'upload-evidence') : false

  const load = useCallback(async () => {
    if (!session) return
    setItems(await portalService.listRemediation(session))
  }, [session])

  useLoadEffect(load)

  useSyncEffect(() => {
    if (!items) return
    const target = openRef ? items.find((c) => c.reference === openRef) : undefined
    setSelected(target ?? null)
    setUpdateText('')
    setProgressInput(target ? String(target.progressPct) : '')
    setFormError(null)
  }, [items, openRef])

  const openCount = useMemo(() => (items ?? []).filter((c) => c.status !== 'Closed').length, [items])

  if (!session) return <PortalSignInRequired />

  const open = (c: PortalRemediationItem) => {
    setSearchParams((p) => {
      const next = new URLSearchParams(p)
      next.set('ref', c.reference)
      return next
    })
  }

  const close = () => {
    setSearchParams((p) => {
      const next = new URLSearchParams(p)
      next.delete('ref')
      return next
    })
  }

  const submitUpdate = async () => {
    if (!selected) return
    if (!updateText.trim()) {
      setFormError('Describe the progress before submitting the update (§15).')
      return
    }
    const pct = progressInput.trim() === '' ? undefined : Number(progressInput)
    if (pct !== undefined && (Number.isNaN(pct) || pct < 0 || pct > 100)) {
      setFormError('Progress must be a whole percentage between 0 and 100.')
      return
    }
    setBusy(true)
    try {
      const updated = await portalService.submitRemediationUpdate(session, selected.id, {
        text: updateText.trim(),
        progressPct: pct,
      })
      if (!updated) {
        toast.error('Update failed', 'This action could not be updated in the demo session.')
        return
      }
      setUpdateText('')
      setFormError(null)
      await load()
      toast.success('Submitted (demo)', `Progress update on ${updated.reference} sent to the Authority. Saved in prototype session.`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <PageHeader
        title="Remediation & Findings"
        subtitle={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>
              {openCount} open corrective action{openCount === 1 ? '' : 's'} — findings appear through their approved
              institution-facing descriptions only
            </span>
            <PortalPill label="Illustrative demo data" />
          </span>
        }
      />

      {items === null ? (
        <div className="space-y-3" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-xl border border-line bg-card" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <Card>
          <CardBody>
            <EmptyState
              icon={<Repeat className="h-7 w-7" aria-hidden="true" />}
              title="No corrective actions"
              description="Your institution has no corrective actions in the demo dataset."
            />
          </CardBody>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {items.map((c) => (
            <Card
              key={c.id}
              hoverable
              className={cx('cursor-pointer', openRef === c.reference && 'ring-2 ring-primary')}
              onClick={() => open(c)}
            >
              <CardBody>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-1.5 font-mono text-[11px] font-semibold text-primary">
                      {c.reference}
                      {c.findingRef && <RefChip reference={c.findingRef} />}
                    </p>
                    <h3 className="mt-1 text-sm leading-snug font-semibold text-ink">{c.title}</h3>
                    <p className="mt-1 text-[11px] text-ink-secondary">
                      Owner {c.ownerName} · target {formatDate(c.targetDate)}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1.5">
                    <PortalStatusBadge status={c.status} />
                    {c.overdue && (
                      <span className="rounded-full bg-tint-red px-2 py-0.5 text-[9px] font-semibold uppercase text-error">
                        Overdue
                      </span>
                    )}
                  </div>
                </div>
                <div className="mt-3">
                  <ProgressBar
                    value={c.progressPct}
                    showValue
                    tone={c.overdue ? 'error' : c.progressPct >= 100 ? 'success' : 'primary'}
                    label="Progress"
                  />
                </div>
              </CardBody>
            </Card>
          ))}
        </div>
      )}

      <PortalHonestyFooter>
        Corrective actions and progress are the SAME records the Authority tracks (Spec §7.8/§15) — updates,
        evidence and extension requests are simulated, labelled, and persist only for this prototype session.
        Validation and closure decisions are reserved to the Authority and can never be performed from the portal.
      </PortalHonestyFooter>

      {/* CAP detail drawer */}
      <Drawer
        open={Boolean(selected)}
        onClose={close}
        title={selected ? `${selected.reference} — Remediation` : ''}
        width="620px"
      >
        {selected && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <PortalStatusBadge status={selected.status} />
              <DemoActionPill label={`Validation: ${selected.validationStatus}`} />
              {selected.overdue && (
                <span className="rounded-full bg-tint-red px-2 py-0.5 text-[9px] font-semibold uppercase text-error">
                  Overdue
                </span>
              )}
            </div>

            {/* §15: finding reference + approved institution-facing description */}
            {selected.findingRef && (
              <Card>
                <CardHeader
                  title="Finding"
                  subtitle="Approved institution-facing description (internal supervisory analysis is not shared)"
                  action={<FileCheck className="h-4 w-4 text-ink-tertiary" aria-hidden="true" />}
                />
                <CardBody>
                  <p className="flex flex-wrap items-center gap-2 text-xs">
                    <RefChip reference={selected.findingRef} />
                    <span className="font-semibold text-ink">{selected.findingTitle}</span>
                    {selected.findingStatus && <PortalStatusBadge status={selected.findingStatus} />}
                  </p>
                  {selected.findingDescription && (
                    <p className="mt-2 text-xs leading-relaxed whitespace-pre-line text-ink-secondary">
                      {selected.findingDescription}
                    </p>
                  )}
                </CardBody>
              </Card>
            )}

            {/* §15: agreed action, owner, target date, progress */}
            <dl className="grid grid-cols-1 gap-3 rounded-xl border border-line bg-page p-4 text-xs sm:grid-cols-2">
              <div className="sm:col-span-2">
                <dt className="text-[10px] font-semibold uppercase tracking-wide text-ink-tertiary">Agreed action</dt>
                <dd className="mt-0.5 leading-relaxed text-ink">{selected.agreedAction}</dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-wide text-ink-tertiary">Owner</dt>
                <dd className="mt-0.5 text-ink">{selected.ownerName}</dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-wide text-ink-tertiary">Target date</dt>
                <dd className="mt-0.5 text-ink">{formatDate(selected.targetDate)}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-[10px] font-semibold uppercase tracking-wide text-ink-tertiary">Progress</dt>
                <dd className="mt-1">
                  <ProgressBar
                    value={selected.progressPct}
                    showValue
                    tone={selected.overdue ? 'error' : selected.progressPct >= 100 ? 'success' : 'primary'}
                  />
                </dd>
              </div>
            </dl>

            {selected.closureNote && (
              <div className="rounded-lg border border-line bg-page p-3 text-xs text-ink-secondary">
                <span className="font-semibold text-ink">Closure decision (Authority):</span> {selected.closureNote}
              </div>
            )}

            {/* Milestones (read-only for the institution) */}
            {selected.milestones.length > 0 && (
              <Card>
                <CardHeader title="Milestones" subtitle="Agreed milestone plan — maintained with the Authority" />
                <CardBody>
                  <ul className="space-y-2">
                    {selected.milestones.map((m) => (
                      <li key={m.id} className="flex items-center justify-between gap-3 text-xs">
                        <span className={cx('flex items-center gap-2', m.done ? 'text-ink-secondary line-through' : 'text-ink')}>
                          <Target className={cx('h-3.5 w-3.5', m.done ? 'text-success' : 'text-ink-tertiary')} aria-hidden="true" />
                          {m.label}
                        </span>
                        <span className="shrink-0 text-[11px] text-ink-secondary">
                          {m.done && m.doneAt ? `done ${formatDate(m.doneAt)}` : `target ${formatDate(m.targetDate)}`}
                        </span>
                      </li>
                    ))}
                  </ul>
                </CardBody>
              </Card>
            )}

            {/* §15: evidence upload (simulated) */}
            <Card>
              <CardHeader
                title="Evidence"
                subtitle="Remediation evidence shared with the Authority"
                action={
                  canUpload && selected.status !== 'Closed' ? (
                    <Button variant="outline" size="sm" iconLeft={<Paperclip className="h-3.5 w-3.5" aria-hidden="true" />} onClick={() => setEvidenceOpen(true)}>
                      Upload evidence
                    </Button>
                  ) : undefined
                }
              />
              <CardBody>
                {selected.evidence.length === 0 ? (
                  <EmptyState title="No evidence yet" description="Upload the evidence pack demonstrating completion (simulated — demo)." />
                ) : (
                  <ul className="space-y-2">
                    {selected.evidence.map((e) => (
                      <li key={e.id} className="flex items-center justify-between gap-2 text-xs">
                        <span className="flex min-w-0 items-center gap-2">
                          <Paperclip className="h-3 w-3 shrink-0 text-ink-tertiary" aria-hidden="true" />
                          <span className="truncate font-mono text-ink">{e.fileName}</span>
                        </span>
                        <span className="shrink-0 text-[10px] text-ink-tertiary">
                          {formatDate(e.uploadedAt)} · {e.uploadedByName} · <DemoActionPill label={e.storageNote} />
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </CardBody>
            </Card>

            {/* §15: extension requests */}
            <Card>
              <CardHeader
                title="Extension requests"
                subtitle="Target-date extensions are decided by the Authority"
                action={
                  canUpdate && selected.status !== 'Closed' ? (
                    <Button variant="outline" size="sm" iconLeft={<CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />} onClick={() => setExtensionOpen(true)}>
                      Request extension
                    </Button>
                  ) : undefined
                }
              />
              <CardBody>
                {selected.extensionRequests.length === 0 ? (
                  <p className="text-xs text-ink-secondary">No extension requests recorded for this action.</p>
                ) : (
                  <ul className="space-y-3">
                    {selected.extensionRequests.map((x) => (
                      <li key={x.id} className="text-xs">
                        <p className="flex flex-wrap items-center gap-2 font-semibold text-ink">
                          New target {formatDate(x.newDueDate)}
                          <PortalStatusBadge status={x.status === 'Pending' ? 'Awaiting Review' : x.status} />
                        </p>
                        <p className="mt-0.5 text-ink-secondary">{x.reason}</p>
                        <p className="mt-0.5 text-[10px] text-ink-tertiary">
                          Requested {formatDate(x.requestedAt)} by {x.requestedByName}
                          {x.decidedByName && ` · decided by ${x.decidedByName}${x.decisionNote ? ` — ${x.decisionNote}` : ''}`}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </CardBody>
            </Card>

            {/* §15: submit update */}
            {selected.status === 'Closed' ? (
              <div className="rounded-lg border border-line bg-page p-3 text-xs text-ink-secondary">
                This corrective action is closed. The update history below remains available for reference.
              </div>
            ) : canUpdate ? (
              <Card>
                <CardHeader title="Submit progress update" subtitle="Shared with the Authority's remediation register (§15)" />
                <CardBody>
                  <div className="space-y-3">
                    <TextArea
                      label="Progress update"
                      required
                      rows={4}
                      value={updateText}
                      onChange={(e) => setUpdateText(e.target.value)}
                      error={formError ?? undefined}
                      placeholder="Describe completed work, remaining steps and any blockers…"
                    />
                    <TextInput
                      label="Progress (%)"
                      type="number"
                      min={0}
                      max={100}
                      value={progressInput}
                      onChange={(e) => setProgressInput(e.target.value)}
                      help="Optional — leave blank to keep the current progress value."
                    />
                    <Button
                      variant="primary"
                      iconLeft={<Send className="h-4 w-4" aria-hidden="true" />}
                      onClick={() => void submitUpdate()}
                      disabled={busy}
                      loading={busy}
                    >
                      Submit update (demo)
                    </Button>
                  </div>
                </CardBody>
              </Card>
            ) : (
              <PortalPermissionNote
                action="submit-remediation-update"
                hint="Your demo role can review remediation status read-only. The Institution Administrator or Submitter identities can submit updates and evidence."
              />
            )}

            {/* Update history */}
            <Card>
              <CardHeader title="Update history" subtitle="Progress updates filed by your institution" />
              <CardBody>
                {selected.updates.length === 0 ? (
                  <EmptyState title="No updates yet" description="Progress updates you submit will appear here, labelled 'Submitted (demo)'." />
                ) : (
                  <ul className="space-y-4">
                    {[...selected.updates].reverse().map((u) => (
                      <li key={u.id} className="border-l-2 border-accent pl-3">
                        <p className="flex flex-wrap items-center gap-2 text-xs font-semibold text-ink">
                          {u.authorName}
                          {u.progressPct !== undefined && <DemoActionPill label={`${u.progressPct}%`} />}
                          <DemoActionPill label="Submitted (demo)" />
                        </p>
                        <p className="mt-1 text-xs leading-relaxed whitespace-pre-line text-ink-secondary">{u.text}</p>
                        <p className="mt-1 text-[10px] text-ink-tertiary">{formatDate(u.at)}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </CardBody>
            </Card>
          </div>
        )}
      </Drawer>

      <EvidenceModal
        open={evidenceOpen}
        cap={selected}
        session={session}
        onClose={() => setEvidenceOpen(false)}
        onUploaded={async () => {
          await load()
        }}
      />
      <ExtensionModal
        open={extensionOpen}
        cap={selected}
        session={session}
        onClose={() => setExtensionOpen(false)}
        onRequested={async () => {
          await load()
        }}
      />
    </div>
  )
}

function EvidenceModal({
  open,
  cap,
  session,
  onClose,
  onUploaded,
}: {
  open: boolean
  cap: PortalRemediationItem | null
  session: PortalActorContext
  onClose: () => void
  onUploaded: () => Promise<void>
}) {
    const [fileName, setFileName] = useState('')
    const [note, setNote] = useState('')
    const [err, setErr] = useState<string | null>(null)
    const [saving, setSaving] = useState(false)

    useSyncEffect(() => {
      if (open) {
        setFileName('')
        setNote('')
        setErr(null)
      }
    }, [open])

    if (!cap || !session) return null

    const upload = async () => {
      if (!fileName.trim()) {
        setErr('Enter the simulated evidence file name.')
        return
      }
      setSaving(true)
      try {
        const updated = await portalService.uploadRemediationEvidence(session, cap.id, {
          fileName: fileName.trim(),
          sizeKb: 320,
          note: note.trim() || undefined,
        })
        if (!updated) {
          toast.error('Upload failed', 'Evidence could not be attached in the demo session.')
          return
        }
        onClose()
        await onUploaded()
        toast.success('Simulated upload (demo)', `Evidence attached to ${updated.reference} and shared with the Authority's evidence repository.`)
      } finally {
        setSaving(false)
      }
    }

    return (
      <Modal
        open={open}
        onClose={onClose}
        title={`Upload evidence — ${cap.reference}`}
        footer={
          <div className="flex w-full justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" onClick={() => void upload()} disabled={saving} loading={saving}>
              Attach evidence
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="rounded-lg border border-accent/40 bg-accent/10 p-3 text-[11px] leading-relaxed text-ink-secondary">
            <span className="font-semibold text-ink">Simulated upload (demo).</span> No real file is transmitted or
            stored; the item is recorded in the prototype session and appears in the Authority's evidence repository
            as pending review (§17.4).
          </div>
          <TextInput
            label="Evidence file name"
            required
            value={fileName}
            onChange={(e) => setFileName(e.target.value)}
            error={err ?? undefined}
            placeholder="e.g. rule-pack-validation-report.pdf"
          />
          <TextArea
            label="Description (optional)"
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="What does this evidence demonstrate?"
          />
        </div>
      </Modal>
    )
  }

function ExtensionModal({
  open,
  cap,
  session,
  onClose,
  onRequested,
}: {
  open: boolean
  cap: PortalRemediationItem | null
  session: PortalActorContext
  onClose: () => void
  onRequested: () => Promise<void>
}) {
    const [newDate, setNewDate] = useState('')
    const [reason, setReason] = useState('')
    const [err, setErr] = useState<string | null>(null)
    const [saving, setSaving] = useState(false)

    useSyncEffect(() => {
      if (open) {
        setNewDate('')
        setReason('')
        setErr(null)
      }
    }, [open])

    if (!cap || !session) return null

    const request = async () => {
      if (!newDate.trim() || !reason.trim()) {
        setErr('Both the new target date and the reason are required.')
        return
      }
      if (newDate <= cap.targetDate) {
        setErr(`The new target date must be after the current target (${formatDate(cap.targetDate)}).`)
        return
      }
      setSaving(true)
      try {
        const updated = await portalService.requestRemediationExtension(session, cap.id, {
          newDueDate: newDate,
          reason: reason.trim(),
        })
        if (!updated) {
          toast.error('Request failed', 'The extension request could not be recorded in the demo session.')
          return
        }
        onClose()
        await onRequested()
        toast.success('Submitted (demo)', `Extension request for ${updated.reference} sent to the Authority for decision.`)
      } finally {
        setSaving(false)
      }
    }

    return (
      <Modal
        open={open}
        onClose={onClose}
        title={`Request extension — ${cap.reference}`}
        footer={
          <div className="flex w-full justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" onClick={() => void request()} disabled={saving} loading={saving}>
              Submit request (demo)
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <p className="text-xs text-ink-secondary">
            Current target date: <span className="font-semibold text-ink">{formatDate(cap.targetDate)}</span>. The
            Authority decides every extension request; pending requests are visible to both sides.
          </p>
          <TextInput label="New target date" type="date" required value={newDate} onChange={(e) => setNewDate(e.target.value)} error={err ?? undefined} />
          <TextArea label="Reason" required rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Explain the delay and the recovery plan…" />
        </div>
      </Modal>
    )
}

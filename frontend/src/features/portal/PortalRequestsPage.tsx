import { useCallback, useState } from 'react'
import { useLoadEffect , useSyncEffect } from '@/hooks/useLoadEffect'
import { useSearchParams } from 'react-router'
import { CalendarClock, FileText, Landmark, Paperclip, Send, ShieldCheck } from 'lucide-react'
import { EmptyState } from '@/components/feedback/States'
import { toast } from '@/components/feedback/toastStore'
import { TextArea, TextInput } from '@/components/forms/FormControls'
import { Button } from '@/components/ui/Button'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { Drawer } from '@/components/ui/Drawer'
import { PageHeader } from '@/components/ui/PageHeader'
import {
  DemoActionPill,
  PortalHonestyFooter,
  PortalPermissionNote,
  PortalPill,
  PortalSignInRequired,
  PortalStatusBadge,
  StoryRefChip,
} from '@/features/portal/panels'
import { usePortalSession } from '@/features/portal/usePortalSession'
import { can } from '@/config/roles'
import { portalService } from '@/services/registry'
import { USE_LIVE_API } from '@/services/api/apiClient'
import type { PortalInformationRequest } from '@/types/portal'
import { formatDate } from '@/utils/datetime'
import { cx } from '@/utils/cx'

/**
 * Information Requests — institution side (Spec §15 "Information request
 * response"). Projects the Authority's issued Information Request letters
 * for the signed-in institution ONLY (drafts and in-review letters are
 * regulator-internal and never appear). Every §15 field is rendered:
 * request reference, regulator, related examination, description, required
 * documents, due date, confidentiality instruction, response field,
 * simulated file upload, submit response, and the full response history.
 */
export function PortalRequestsPage() {
  const session = usePortalSession()
  const [searchParams, setSearchParams] = useSearchParams()
  const [requests, setRequests] = useState<PortalInformationRequest[] | null>(null)
  const [selected, setSelected] = useState<PortalInformationRequest | null>(null)
  const [busy, setBusy] = useState(false)
  const [responseText, setResponseText] = useState('')
  const [fileName, setFileName] = useState('')
  const [formError, setFormError] = useState<string | null>(null)

  const openRef = searchParams.get('ref')
  const canRespond = session ? can(session.actorRole, 'respond-information-request') : false

  const load = useCallback(async () => {
    if (!session) return
    setRequests(await portalService.listInformationRequests(session))
  }, [session])

  useLoadEffect(load)

  useSyncEffect(() => {
    if (!requests) return
    const target = openRef ? requests.find((r) => r.reference === openRef) : undefined
    setSelected(target ?? null)
    setResponseText('')
    setFileName('')
    setFormError(null)
  }, [requests, openRef])

  if (!session) return <PortalSignInRequired />

  const open = (r: PortalInformationRequest) => {
    setSearchParams((p) => {
      const next = new URLSearchParams(p)
      next.set('ref', r.reference)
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

  const submitResponse = async () => {
    if (!selected) return
    if (!responseText.trim()) {
      setFormError('The response field is required before submitting (§15).')
      return
    }
    setBusy(true)
    try {
      const updated = await portalService.respondToInformationRequest(session, selected.id, {
        text: responseText.trim(),
        fileName: fileName.trim() || undefined,
        sizeKb: fileName.trim() ? 240 : undefined,
      })
      if (!updated) {
        toast.error('Response failed', 'This request can no longer be answered in the demo session.')
        return
      }
      setResponseText('')
      setFileName('')
      setFormError(null)
      await load()
      toast.success('Response submitted', `Response to ${updated.reference} has been delivered to the Authority and recorded.`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <PageHeader
        title="Information Requests"
        subtitle={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>Requests issued by the Authority to your institution — respond with documents and commentary</span>
            <PortalPill label="Illustrative demo data" />
          </span>
        }
      />

      {requests === null ? (
        <div className="space-y-3" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-xl border border-line bg-card" />
          ))}
        </div>
      ) : requests.length === 0 ? (
        <Card>
          <CardBody>
            <EmptyState
              icon={<FileText className="h-7 w-7" aria-hidden="true" />}
              title="No information requests"
              description="The Authority has not issued any information requests to your institution in the demo dataset."
            />
          </CardBody>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {requests.map((r) => (
            <Card
              key={r.id}
              hoverable
              className={cx('cursor-pointer', openRef === r.reference && 'ring-2 ring-primary')}
              onClick={() => open(r)}
            >
              <CardBody>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-mono text-[11px] font-semibold text-primary">{r.reference}</p>
                    <h3 className="mt-1 text-sm leading-snug font-semibold text-ink">{r.subject}</h3>
                    <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-ink-secondary">
                      <span className="inline-flex items-center gap-1">
                        <Landmark className="h-3 w-3" aria-hidden="true" />
                        {r.regulatorContact}
                      </span>
                      {r.relatedExaminationRef && (
                        <span className="inline-flex items-center gap-1 font-mono">
                          <FileText className="h-3 w-3" aria-hidden="true" />
                          {r.relatedExaminationRef}
                        </span>
                      )}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1.5">
                    <PortalStatusBadge status={r.status} />
                    {r.dueDate && (
                      <span className={cx('inline-flex items-center gap-1 text-[11px]', r.overdue ? 'font-semibold text-error' : 'text-ink-secondary')}>
                        <CalendarClock className="h-3 w-3" aria-hidden="true" />
                        {r.overdue ? 'Overdue · ' : 'Due '}
                        {formatDate(r.dueDate)}
                      </span>
                    )}
                  </div>
                </div>
              </CardBody>
            </Card>
          ))}
        </div>
      )}

      <PortalHonestyFooter>
        Information requests are projected from the Authority's issued correspondence for your institution only —
        drafts and internal review states are never visible here (Spec §11.4). Responses are simulated: labelled
        "Submitted (demo)", stored only in this prototype session, and mirrored into the shared correspondence
        thread so both sides tell one story (§17.4).
      </PortalHonestyFooter>

      {/* Request detail + response drawer */}
      <Drawer
        open={Boolean(selected)}
        onClose={close}
        title={selected ? `${selected.reference} — Information request` : ''}
        width="620px"
      >
        {selected && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <PortalStatusBadge status={selected.status} />
              {selected.overdue && (
                <span className="rounded-full bg-tint-red px-2 py-0.5 text-[9px] font-semibold uppercase text-error">
                  Overdue
                </span>
              )}
              {selected.dueDate && (
                <span className="inline-flex items-center gap-1 text-[11px] text-ink-secondary">
                  <CalendarClock className="h-3 w-3" aria-hidden="true" />
                  Due {formatDate(selected.dueDate)}
                </span>
              )}
            </div>

            {/* §15 field grid */}
            <dl className="grid grid-cols-1 gap-3 rounded-xl border border-line bg-page p-4 text-xs sm:grid-cols-2">
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-wide text-ink-tertiary">Request reference</dt>
                <dd className="mt-0.5 font-mono font-semibold text-ink">{selected.reference}</dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-wide text-ink-tertiary">Regulator</dt>
                <dd className="mt-0.5 text-ink">
                  {selected.regulator}
                  <span className="block text-[11px] text-ink-secondary">{selected.regulatorContact}</span>
                </dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-wide text-ink-tertiary">Related examination</dt>
                <dd className="mt-0.5 text-ink">
                  {selected.relatedExaminationRef ? (
                    <StoryRefChip reference={selected.relatedExaminationRef} label={selected.relatedExaminationLabel} />
                  ) : (
                    <span className="text-ink-secondary">Not examination-linked</span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-wide text-ink-tertiary">Due date</dt>
                <dd className="mt-0.5 text-ink">{selected.dueDate ? formatDate(selected.dueDate) : '—'}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-[10px] font-semibold uppercase tracking-wide text-ink-tertiary">Story anchors</dt>
                <dd className="mt-1 flex flex-wrap gap-1.5">
                  {selected.relatedRefs.map((rel) => (
                    <StoryRefChip key={rel.ref} reference={rel.ref} label={rel.label} />
                  ))}
                </dd>
              </div>
            </dl>

            {/* Description (the request letter) */}
            <Card>
              <CardHeader title="Description" subtitle="The request letter as issued by the Authority" />
              <CardBody>
                <p className="text-xs leading-relaxed whitespace-pre-line text-ink-secondary">{selected.description}</p>
              </CardBody>
            </Card>

            {/* Required documents */}
            <Card>
              <CardHeader
                title="Required documents"
                subtitle="Items the Authority has asked your institution to provide"
                action={<FileText className="h-4 w-4 text-ink-tertiary" aria-hidden="true" />}
              />
              <CardBody>
                {selected.requiredDocuments.length === 0 ? (
                  <p className="text-xs text-ink-secondary">No itemised documents — see the request description.</p>
                ) : (
                  <ol className="space-y-2">
                    {selected.requiredDocuments.map((doc, i) => (
                      <li key={i} className="flex gap-2 text-xs text-ink-secondary">
                        <span className="font-mono font-semibold text-primary">{i + 1}.</span>
                        <span className="leading-relaxed">{doc}</span>
                      </li>
                    ))}
                  </ol>
                )}
                {selected.attachments.length > 0 && (
                  <div className="mt-3 border-t border-line pt-3">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-tertiary">Attachments to the request</p>
                    <ul className="mt-1.5 space-y-1.5">
                      {selected.attachments.map((a) => (
                        <li key={a.id} className="flex items-center gap-2 text-xs text-ink-secondary">
                          <Paperclip className="h-3 w-3 shrink-0 text-ink-tertiary" aria-hidden="true" />
                          <span className="font-mono">{a.fileName}</span>
                          <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[9px] font-semibold uppercase text-gray-700">
                            {a.confidentiality}
                          </span>
                          <span className="text-[10px] text-ink-tertiary">{a.sizeKb} KB · simulated</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </CardBody>
            </Card>

            {/* Confidentiality instruction (§15) */}
            <div className="rounded-lg border border-warning/40 bg-tint-yellow p-3">
              <p className="flex items-center gap-2 text-xs font-semibold text-warning">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                Confidentiality instruction
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-ink-secondary">{selected.confidentialityInstruction}</p>
            </div>

            {/* Response form / read-only note */}
            {selected.status === 'Closed' ? (
              <div className="rounded-lg border border-line bg-page p-3 text-xs text-ink-secondary">
                This request was closed by the Authority. The response history below remains available for reference.
              </div>
            ) : canRespond ? (
              <Card>
                <CardHeader title="Your response" subtitle="Response field + simulated file upload (§15)" />
                <CardBody>
                  <div className="space-y-3">
                    <TextArea
                      label="Response"
                      required
                      rows={5}
                      value={responseText}
                      onChange={(e) => setResponseText(e.target.value)}
                      error={formError ?? undefined}
                      placeholder="Describe the documents and information provided, or reference where they are filed…"
                    />
                    <TextInput
                      label="File upload (simulated)"
                      value={fileName}
                      onChange={(e) => setFileName(e.target.value)}
                      placeholder="e.g. rule-inventory-Q4-2026.xlsx"
                      help={USE_LIVE_API ? 'Attach a supporting document filename reference.' : 'Simulated upload (demo) — no real file is transmitted or stored (§17.4).'}
                    />
                    <Button
                      variant="primary"
                      iconLeft={<Send className="h-4 w-4" aria-hidden="true" />}
                      onClick={() => void submitResponse()}
                      disabled={busy}
                      loading={busy}
                    >
                      {USE_LIVE_API ? 'Submit response' : 'Submit response (demo)'}
                    </Button>
                  </div>
                </CardBody>
              </Card>
            ) : (
              <PortalPermissionNote
                action="respond-information-request"
                hint="Your demo role can read requests but not respond. The Institution Administrator or Submitter identities can submit responses."
              />
            )}

            {/* Response history (§15) */}
            <Card>
              <CardHeader title="Response history" subtitle="Every response filed against this request" />
              <CardBody>
                {selected.responses.length === 0 ? (
                  <EmptyState title="No responses yet" description="Responses you submit will appear here, labelled 'Submitted (demo)'." />
                ) : (
                  <ul className="space-y-4">
                    {selected.responses.map((resp) => (
                      <li key={resp.id} className="border-l-2 border-accent pl-3">
                        <p className="flex flex-wrap items-center gap-2 text-xs font-semibold text-ink">
                          {resp.byName}
                          <DemoActionPill label={resp.submissionLabel} />
                        </p>
                        <p className="mt-1 text-xs leading-relaxed whitespace-pre-line text-ink-secondary">{resp.text}</p>
                        {resp.attachments.map((a) => (
                          <p key={a.id} className="mt-1 flex items-center gap-1.5 text-[11px] text-ink-secondary">
                            <Paperclip className="h-3 w-3 text-ink-tertiary" aria-hidden="true" />
                            <span className="font-mono">{a.fileName}</span>
                            <span className="text-[10px] text-ink-tertiary">· {a.storageNote}</span>
                          </p>
                        ))}
                        <p className="mt-1 text-[10px] text-ink-tertiary">{formatDate(resp.at)}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </CardBody>
            </Card>
          </div>
        )}
      </Drawer>
    </div>
  )
}

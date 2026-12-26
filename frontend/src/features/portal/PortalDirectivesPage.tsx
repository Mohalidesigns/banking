import { useCallback, useEffect, useState } from 'react'
import { useLoadEffect } from '@/hooks/useLoadEffect'
import { useSearchParams } from 'react-router'
import { CalendarClock, Inbox, Paperclip, ScrollText, Send, Target } from 'lucide-react'
import { EmptyState } from '@/components/feedback/States'
import { toast } from '@/components/feedback/toastStore'
import { Select, TextArea } from '@/components/forms/FormControls'
import { Button } from '@/components/ui/Button'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { Drawer } from '@/components/ui/Drawer'
import { PageHeader } from '@/components/ui/PageHeader'
import { Tabs } from '@/components/ui/Tabs'
import {
  DemoActionPill,
  PortalHonestyFooter,
  PortalPermissionNote,
  PortalPill,
  PortalSignInRequired,
  PortalStatusBadge,
  RefChip,
  StoryRefChip,
} from '@/features/portal/panels'
import { usePortalSession } from '@/features/portal/usePortalSession'
import { can } from '@/config/roles'
import { portalService } from '@/services/registry'
import type { PortalCorrespondenceItem, PortalDirective } from '@/types/portal'
import { formatDate } from '@/utils/datetime'

/**
 * Directives & Correspondence — institution side (Spec §11.4/§15). Shows the
 * regulator-issued directives at Issued-and-later states only (drafts and
 * internal approval deliberations are never projected) with required actions,
 * deadlines, citations and the institution's own responses, plus the
 * permitted correspondence exchanged with the Authority. Acknowledgement and
 * formal responses are simulated, role-gated and mirrored into the shared
 * enforcement/correspondence records so both sides tell one story.
 */
export function PortalDirectivesPage() {
  const session = usePortalSession()
  const [searchParams] = useSearchParams()
  const [tab, setTab] = useState<'directives' | 'correspondence'>('directives')
  const [directives, setDirectives] = useState<PortalDirective[] | null>(null)
  const [correspondence, setCorrespondence] = useState<PortalCorrespondenceItem[] | null>(null)
  const [openDirective, setOpenDirective] = useState<PortalDirective | null>(null)
  const [openLetter, setOpenLetter] = useState<PortalCorrespondenceItem | null>(null)
  const [busy, setBusy] = useState(false)
  const [position, setPosition] = useState<'Accepted' | 'Partially Accepted' | 'Disputed'>('Accepted')
  const [responseText, setResponseText] = useState('')
  const [formError, setFormError] = useState<string | null>(null)

  const openRef = searchParams.get('ref')
  const canRespond = session ? can(session.actorRole, 'respond-enforcement') : false
  const canAcknowledge = session ? can(session.actorRole, 'acknowledge-communication') : false

  const load = useCallback(async () => {
    if (!session) return
    const [dirs, cors] = await Promise.all([
      portalService.listDirectives(session),
      portalService.listCorrespondence(session),
    ])
    setDirectives(dirs)
    setCorrespondence(cors)
  }, [session])

  useLoadEffect(load)

  useEffect(() => {
    if (!directives || !openRef) return
    const target = directives.find((d) => d.reference === openRef)
    if (target) {
      setOpenDirective(target)
      setTab('directives')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [directives, openRef])

  if (!session) return <PortalSignInRequired />

  const submitResponse = async () => {
    if (!openDirective) return
    if (!responseText.trim()) {
      setFormError('A response statement is required (§12.2 institution response).')
      return
    }
    setBusy(true)
    try {
      const updated = await portalService.respondToDirective(session, openDirective.id, {
        position,
        text: responseText.trim(),
      })
      if (!updated) {
        toast.error('Response failed', 'This directive can no longer be answered in the demo session.')
        return
      }
      setOpenDirective(updated)
      setResponseText('')
      setFormError(null)
      await load()
      toast.success('Submitted (demo)', `Formal response (${position}) recorded on ${updated.reference}. Saved in prototype session.`)
    } finally {
      setBusy(false)
    }
  }

  const acknowledge = async (d: PortalDirective) => {
    setBusy(true)
    try {
      const updated = await portalService.acknowledgeDirective(session, d.id)
      if (!updated) {
        toast.error('Acknowledgement failed', 'This directive could not be acknowledged in the demo session.')
        return
      }
      setOpenDirective(updated)
      await load()
      toast.success('Acknowledged (demo)', `${updated.reference} acknowledged on behalf of your institution.`)
    } finally {
      setBusy(false)
    }
  }

  const directivesContent =
    directives === null ? (
      <div className="space-y-3" aria-hidden="true">
        {[0, 1].map((i) => (
          <div key={i} className="h-32 animate-pulse rounded-xl border border-line bg-card" />
        ))}
      </div>
    ) : directives.length === 0 ? (
      <Card>
        <CardBody>
          <EmptyState
            icon={<ScrollText className="h-7 w-7" aria-hidden="true" />}
            title="No directives issued"
            description="Your institution has no supervisory directives in the demo dataset. Directives appear here once issued by the Authority."
          />
        </CardBody>
      </Card>
    ) : (
      <div className="space-y-4">
        {directives.map((d) => (
          <Card key={d.id} hoverable className="cursor-pointer" onClick={() => setOpenDirective(d)}>
            <CardBody>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 font-mono text-[11px] font-semibold text-primary">
                    {d.reference}
                    <span className="font-sans font-normal text-ink-secondary">{d.type}</span>
                  </p>
                  <h3 className="mt-1 text-sm leading-snug font-semibold text-ink">{d.title}</h3>
                  <p className="mt-1 text-[11px] text-ink-secondary">
                    Issued by {d.issuedByName}
                    {d.issuedDate && ` · ${formatDate(d.issuedDate)}`}
                    {d.responseDeadline && ` · respond by ${formatDate(d.responseDeadline)}`}
                  </p>
                  {d.requiredActions.length > 0 && (
                    <p className="mt-1.5 text-[11px] text-ink-secondary">
                      <Target className="mr-1 inline h-3 w-3" aria-hidden="true" />
                      {d.requiredActions.filter((a) => a.done).length}/{d.requiredActions.length} required actions
                      completed
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  <PortalStatusBadge status={d.status} />
                  {d.acknowledgement && <DemoActionPill label={d.acknowledgement.label} />}
                </div>
              </div>
            </CardBody>
          </Card>
        ))}
      </div>
    )

  const correspondenceContent =
    correspondence === null ? (
      <div className="space-y-3" aria-hidden="true">
        {[0, 1].map((i) => (
          <div key={i} className="h-24 animate-pulse rounded-xl border border-line bg-card" />
        ))}
      </div>
    ) : correspondence.length === 0 ? (
      <Card>
        <CardBody>
          <EmptyState
            icon={<Inbox className="h-7 w-7" aria-hidden="true" />}
            title="No correspondence"
            description="No letters or notices are on file for your institution in the demo dataset. Information requests and examination notices have dedicated portal pages."
          />
        </CardBody>
      </Card>
    ) : (
      <div className="space-y-3">
        {correspondence.map((c) => (
          <Card key={c.id} hoverable className="cursor-pointer" onClick={() => setOpenLetter(c)}>
            <CardBody>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-mono text-[11px] font-semibold text-primary">{c.reference}</p>
                  <h3 className="mt-1 truncate text-sm font-semibold text-ink">{c.subject}</h3>
                  <p className="mt-1 text-[11px] text-ink-secondary">
                    {c.type} · {c.direction} · {formatDate(c.date)}
                    {c.responseDueDate && c.direction === 'From the Authority' && ` · respond by ${formatDate(c.responseDueDate)}`}
                  </p>
                </div>
                <PortalStatusBadge status={c.status} />
              </div>
            </CardBody>
          </Card>
        ))}
      </div>
    )

  return (
    <div>
      <PageHeader
        title="Directives & Correspondence"
        subtitle={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>Supervisory directives issued to your institution and permitted correspondence with the Authority</span>
            <PortalPill label="Illustrative demo data" />
          </span>
        }
      />

      <Tabs
        items={[
          { id: 'directives', label: 'Directives', count: directives?.length, content: directivesContent },
          { id: 'correspondence', label: 'Correspondence', count: correspondence?.length, content: correspondenceContent },
        ]}
        activeId={tab}
        onChange={(id) => setTab(id as 'directives' | 'correspondence')}
        className="mb-2"
      />

      <PortalHonestyFooter>
        Only issued directives and permitted correspondence are visible here — internal enforcement deliberations,
        drafts and supervisory review states are never exposed to the portal (Spec §11.4). Acknowledgements and
        responses are simulated, labelled, mirrored into the shared records and stored only for this prototype
        session (§17.4).
      </PortalHonestyFooter>

      {/* Directive detail drawer */}
      <Drawer
        open={Boolean(openDirective)}
        onClose={() => {
          setOpenDirective(null)
          setResponseText('')
          setFormError(null)
        }}
        title={openDirective ? `${openDirective.reference} — ${openDirective.type}` : ''}
        width="620px"
      >
        {openDirective && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <PortalStatusBadge status={openDirective.status} />
              {openDirective.responseDeadline && (
                <span className="inline-flex items-center gap-1 text-[11px] text-ink-secondary">
                  <CalendarClock className="h-3 w-3" aria-hidden="true" />
                  Respond by {formatDate(openDirective.responseDeadline)}
                </span>
              )}
              {openDirective.acknowledgement && <DemoActionPill label={openDirective.acknowledgement.label} />}
            </div>

            <div>
              <h3 className="text-sm font-semibold text-ink">{openDirective.title}</h3>
              <p className="mt-0.5 text-[11px] text-ink-secondary">
                Issued by {openDirective.issuedByName}
                {openDirective.issuedDate && ` · ${formatDate(openDirective.issuedDate)}`}
              </p>
            </div>

            <Card>
              <CardHeader title="Directive text" subtitle="As issued to your institution" />
              <CardBody>
                <p className="text-xs leading-relaxed whitespace-pre-line text-ink-secondary">{openDirective.directiveText}</p>
                {openDirective.citations.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5 border-t border-line pt-3">
                    {openDirective.citations.map((c) => (
                      <span key={c} className="rounded-full bg-page px-2 py-0.5 font-mono text-[10px] text-ink-secondary">
                        {c}
                      </span>
                    ))}
                  </div>
                )}
              </CardBody>
            </Card>

            {(openDirective.findingRefs.length > 0 || openDirective.capRefs.length > 0) && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-semibold uppercase tracking-wide text-ink-tertiary">Related records</span>
                {openDirective.findingRefs.map((r) => (
                  <RefChip key={r} reference={r} label="finding" />
                ))}
                {openDirective.capRefs.map((r) => (
                  <RefChip key={r} reference={r} label="corrective action" to={`/portal/remediation?ref=${r}`} />
                ))}
              </div>
            )}

            {openDirective.requiredActions.length > 0 && (
              <Card>
                <CardHeader title="Required actions" subtitle="Deadlines as mandated by the Authority" />
                <CardBody>
                  <ul className="space-y-2">
                    {openDirective.requiredActions.map((a) => (
                      <li key={a.id} className="flex items-center justify-between gap-3 text-xs">
                        <span className={a.done ? 'text-ink-secondary line-through' : 'text-ink'}>
                          <Target className={a.done ? 'mr-1.5 inline h-3.5 w-3.5 text-success' : 'mr-1.5 inline h-3.5 w-3.5 text-ink-tertiary'} aria-hidden="true" />
                          {a.label}
                        </span>
                        <span className="shrink-0 text-[11px] text-ink-secondary">{formatDate(a.deadline)}</span>
                      </li>
                    ))}
                  </ul>
                </CardBody>
              </Card>
            )}

            {/* Acknowledgement */}
            {!openDirective.acknowledgement && openDirective.status === 'Issued' && (
              <div className="rounded-lg border border-line bg-page p-3">
                <p className="text-xs text-ink-secondary">
                  Acknowledge receipt on behalf of the institution — recorded as your formal acceptance-of-receipt
                  response and mirrored into the Authority's directive file (demo).
                </p>
                {canAcknowledge || canRespond ? (
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-2"
                    onClick={() => void acknowledge(openDirective)}
                    disabled={busy}
                    loading={busy}
                  >
                    Acknowledge directive (demo)
                  </Button>
                ) : (
                  <p className="mt-2 text-[11px] font-semibold text-warning">
                    Your demo role cannot acknowledge directives (read-only persona).
                  </p>
                )}
              </div>
            )}

            {/* Formal response (§12.2 institution response, portal-side) */}
            {openDirective.status !== 'Closed' && canRespond ? (
              <Card>
                <CardHeader title="Formal response" subtitle="Position and statement shared with the Authority" />
                <CardBody>
                  <div className="space-y-3">
                    <Select
                      label="Position"
                      value={position}
                      onChange={(e) => setPosition(e.target.value as typeof position)}
                      options={[
                        { value: 'Accepted', label: 'Accepted' },
                        { value: 'Partially Accepted', label: 'Partially Accepted' },
                        { value: 'Disputed', label: 'Disputed' },
                      ]}
                    />
                    <TextArea
                      label="Response statement"
                      required
                      rows={4}
                      value={responseText}
                      onChange={(e) => setResponseText(e.target.value)}
                      error={formError ?? undefined}
                      placeholder="State the institution's position and the steps being taken…"
                    />
                    <Button
                      variant="primary"
                      size="sm"
                      iconLeft={<Send className="h-3.5 w-3.5" aria-hidden="true" />}
                      onClick={() => void submitResponse()}
                      disabled={busy}
                      loading={busy}
                    >
                      Submit response (demo)
                    </Button>
                  </div>
                </CardBody>
              </Card>
            ) : (
              !canRespond &&
              openDirective.status !== 'Closed' && (
                <PortalPermissionNote
                  action="respond-enforcement"
                  hint="Your demo role can read directives but not file formal responses. The Institution Administrator or Submitter identities can respond."
                />
              )
            )}

            {/* Response history */}
            <Card>
              <CardHeader title="Your responses" subtitle="Formal responses filed by your institution" />
              <CardBody>
                {openDirective.responses.length === 0 ? (
                  <EmptyState title="No responses yet" description="Responses you file will appear here, labelled 'Submitted (demo)'." />
                ) : (
                  <ul className="space-y-4">
                    {[...openDirective.responses].reverse().map((r) => (
                      <li key={r.id} className="border-l-2 border-accent pl-3">
                        <p className="flex flex-wrap items-center gap-2 text-xs font-semibold text-ink">
                          {r.byName}
                          <DemoActionPill label="Submitted (demo)" />
                        </p>
                        <p className="mt-1 text-xs leading-relaxed whitespace-pre-line text-ink-secondary">{r.text}</p>
                        <p className="mt-1 text-[10px] text-ink-tertiary">{formatDate(r.at)}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </CardBody>
            </Card>
          </div>
        )}
      </Drawer>

      {/* Correspondence letter drawer */}
      <Drawer
        open={Boolean(openLetter)}
        onClose={() => setOpenLetter(null)}
        title={openLetter ? `${openLetter.reference} — ${openLetter.type}` : ''}
        width="560px"
      >
        {openLetter && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <PortalStatusBadge status={openLetter.status} />
              <DemoActionPill label={openLetter.direction} />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-ink">{openLetter.subject}</h3>
              <p className="mt-0.5 text-[11px] text-ink-secondary">
                {openLetter.senderName}, {openLetter.senderRole} · {formatDate(openLetter.date)}
                {openLetter.responseDueDate && ` · respond by ${formatDate(openLetter.responseDueDate)}`}
              </p>
            </div>
            <div className="rounded-xl border border-line bg-page p-4">
              <p className="text-xs leading-relaxed whitespace-pre-line text-ink-secondary">{openLetter.body}</p>
            </div>
            {openLetter.attachments.length > 0 && (
              <ul className="space-y-1.5">
                {openLetter.attachments.map((a) => (
                  <li key={a.id} className="flex items-center gap-2 text-[11px] text-ink-secondary">
                    <Paperclip className="h-3 w-3 text-ink-tertiary" aria-hidden="true" />
                    <span className="font-mono">{a.fileName}</span>
                    <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[9px] font-semibold uppercase text-gray-700">
                      {a.confidentiality}
                    </span>
                    <span className="text-[10px] text-ink-tertiary">{a.sizeKb} KB · simulated</span>
                  </li>
                ))}
              </ul>
            )}
            {openLetter.relatedRefs.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-semibold uppercase tracking-wide text-ink-tertiary">Related records</span>
                {openLetter.relatedRefs.map((r) => (
                  <StoryRefChip key={r.ref} reference={r.ref} label={r.label} />
                ))}
              </div>
            )}
          </div>
        )}
      </Drawer>
    </div>
  )
}

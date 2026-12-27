import { useCallback, useEffect, useState } from 'react'
import { useLoadEffect } from '@/hooks/useLoadEffect'
import { CornerDownLeft, Inbox, MessageSquare, Send } from 'lucide-react'
import { EmptyState } from '@/components/feedback/States'
import { toast } from '@/components/feedback/toastStore'
import { Select, TextArea, TextInput } from '@/components/forms/FormControls'
import { Button } from '@/components/ui/Button'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { Tabs } from '@/components/ui/Tabs'
import {
  DemoActionPill,
  PortalHonestyFooter,
  PortalPermissionNote,
  PortalPill,
  PortalSignInRequired,
  StoryRefChip,
} from '@/features/portal/panels'
import { usePortalSession } from '@/features/portal/usePortalSession'
import { can } from '@/config/roles'
import { portalService } from '@/services/registry'
import { USE_LIVE_API } from '@/services/api/apiClient'
import type { PortalActorContext, PortalMessage } from '@/types/portal'
import { formatDate, formatRelativeTime } from '@/utils/datetime'
import { cx } from '@/utils/cx'

/**
 * Messages (Spec §15) — a simulated secure message centre between the
 * institution and the Authority's supervisory units. Seeded messages anchor
 * the existing story (DIR-2026-004 milestone reminders, EXM-2026-024
 * scheduling, MPR submissions). Composing is a demo transmission: every
 * outgoing message is permanently labelled "Sent (demo)" and nothing real
 * is ever sent (§17.4).
 */

const TOPIC_OPTIONS = [
  { value: 'Banking Supervision Team A', label: 'Banking Supervision Team A (relationship team)' },
  { value: 'Off-Site Surveillance', label: 'Off-Site Surveillance' },
  { value: 'Financial Crime Compliance Unit', label: 'Financial Crime Compliance Unit' },
  { value: 'Office of the Deputy Director', label: 'Office of the Deputy Director' },
  { value: 'Quality & Standards', label: 'Quality & Standards' },
]

export function PortalMessagesPage() {
  const session = usePortalSession()
  const [messages, setMessages] = useState<PortalMessage[] | null>(null)
  const [tab, setTab] = useState<'inbox' | 'sent'>('inbox')
  const [selected, setSelected] = useState<PortalMessage | null>(null)
  const [composeOpen, setComposeOpen] = useState(false)

  const canCompose = session ? can(session.actorRole, 'respond-information-request') : false

  const load = useCallback(async () => {
    if (!session) return
    setMessages(await portalService.listMessages(session))
  }, [session])

  useLoadEffect(load)

  if (!session) return <PortalSignInRequired />

  const inbox = (messages ?? []).filter((m) => m.direction === 'incoming')
  const sent = (messages ?? []).filter((m) => m.direction === 'outgoing')
  const unread = inbox.filter((m) => !m.read).length

  const openMessage = async (m: PortalMessage) => {
    setSelected(m)
    if (!m.read) {
      await portalService.markMessageRead(session, m.id)
      await load()
      setSelected((prev) => (prev ? { ...prev, read: true } : prev))
    }
  }

  const messageList = (list: PortalMessage[], emptyTitle: string, emptyDescription: string) =>
    list.length === 0 ? (
      <Card>
        <CardBody>
          <EmptyState icon={<MessageSquare className="h-7 w-7" aria-hidden="true" />} title={emptyTitle} description={emptyDescription} />
        </CardBody>
      </Card>
    ) : (
      <div className="space-y-2">
        {list.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => void openMessage(m)}
            className={cx(
              'w-full cursor-pointer rounded-xl border bg-card p-4 text-left shadow-card transition-all hover:border-primary/40',
              selected?.id === m.id ? 'border-primary ring-1 ring-primary' : 'border-line',
              !m.read && m.direction === 'incoming' && 'border-l-[3px] border-l-accent',
            )}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink">
                  {!m.read && m.direction === 'incoming' && (
                    <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-accent align-middle" aria-label="Unread" />
                  )}
                  {m.subject}
                </p>
                <p className="mt-0.5 truncate text-[11px] text-ink-secondary">
                  {m.direction === 'incoming' ? 'From' : 'To'} {m.counterpart}
                  {m.byName && ` · ${m.byName}`}
                </p>
              </div>
              <span className="shrink-0 text-[10px] text-ink-tertiary">{formatRelativeTime(m.at)}</span>
            </div>
          </button>
        ))}
      </div>
    )

  return (
    <div>
      <PageHeader
        title="Messages"
        subtitle={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>{USE_LIVE_API ? 'Secure messaging with the Authority\'s supervisory units' : 'Simulated secure messaging with the Authority\'s supervisory units'}</span>
            <PortalPill label="Demo transmissions only" />
          </span>
        }
        actions={
          <div className="flex gap-2">
            {unread > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={async () => {
                  await portalService.markAllMessagesRead(session)
                  await load()
                  toast.info('Demo action completed', 'All messages marked as read in this prototype session.')
                }}
              >
                Mark all read ({unread})
              </Button>
            )}
            {canCompose && (
              <Button
                variant="primary"
                size="sm"
                iconLeft={<Send className="h-3.5 w-3.5" aria-hidden="true" />}
                onClick={() => setComposeOpen(true)}
              >
                {USE_LIVE_API ? 'Compose' : 'Compose (demo)'}
              </Button>
            )}
          </div>
        }
      />

      {!canCompose && (
        <div className="mb-4">
          <PortalPermissionNote
            action="respond-information-request"
            hint="Your demo role can read messages but not compose them. The Institution Administrator or Submitter identities can send demo messages."
          />
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <Tabs
            items={[
              {
                id: 'inbox',
                label: 'Inbox',
                count: inbox.length,
                content: messages === null ? <LoadingRows /> : messageList(inbox, 'Inbox zero', 'No messages from the Authority in the demo dataset.'),
              },
              {
                id: 'sent',
                label: 'Sent',
                count: sent.length,
                content: messages === null ? <LoadingRows /> : messageList(sent, 'Nothing sent yet', 'Messages you compose will appear here, labelled "Sent (demo)".'),
              },
            ]}
            activeId={tab}
            onChange={(id) => setTab(id as 'inbox' | 'sent')}
          />
        </div>

        <div className="lg:col-span-3">
          {selected ? (
            <Card>
              <CardHeader
                title={selected.subject}
                subtitle={`${selected.direction === 'incoming' ? 'From' : 'To'} ${selected.counterpart} · ${formatDate(selected.at)}`}
                action={
                  selected.transmissionLabel ? <DemoActionPill label={selected.transmissionLabel} /> : <Inbox className="h-4 w-4 text-ink-tertiary" aria-hidden="true" />
                }
              />
              <CardBody>
                <p className="text-xs leading-relaxed whitespace-pre-line text-ink-secondary">{selected.body}</p>
                {selected.relatedRefs.length > 0 && (
                  <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-line pt-3">
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-ink-tertiary">Related records</span>
                    {selected.relatedRefs.map((r) => (
                      <StoryRefChip key={r} reference={r} />
                    ))}
                  </div>
                )}
                {selected.direction === 'incoming' && canCompose && (
                  <div className="mt-4 border-t border-line pt-3">
                    <Button
                      variant="outline"
                      size="sm"
                      iconLeft={<CornerDownLeft className="h-3.5 w-3.5" aria-hidden="true" />}
                      onClick={() => setComposeOpen(true)}
                    >
                      Reply (demo)
                    </Button>
                  </div>
                )}
              </CardBody>
            </Card>
          ) : (
            <Card>
              <CardBody>
                <EmptyState
                  icon={<MessageSquare className="h-7 w-7" aria-hidden="true" />}
                  title="Select a message"
                  description="Choose a conversation from the inbox or sent list to read it here."
                />
              </CardBody>
            </Card>
          )}
        </div>
      </div>

      <PortalHonestyFooter>
        Messages are simulated demo content anchored to the shared story (Spec §15/§17.4) — no real message is
        transmitted, delivered or stored beyond this prototype session. Outgoing messages are permanently labelled
        "Sent (demo)".
      </PortalHonestyFooter>

      <ComposeModal
        open={composeOpen}
        session={session}
        replyTo={selected?.direction === 'incoming' ? selected : null}
        onClose={() => setComposeOpen(false)}
        onSent={async (created) => {
          await load()
          setTab('sent')
          setSelected(created)
        }}
      />
    </div>
  )
}

function LoadingRows() {
  return (
    <div className="space-y-2" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-16 animate-pulse rounded-xl border border-line bg-card" />
      ))}
    </div>
  )
}

function ComposeModal({
  open,
  session,
  replyTo,
  onClose,
  onSent,
}: {
  open: boolean
  session: PortalActorContext
  replyTo: PortalMessage | null
  onClose: () => void
  onSent: (created: PortalMessage) => Promise<void>
}) {
  const [topic, setTopic] = useState(TOPIC_OPTIONS[0].value)
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open) {
      setTopic(replyTo ? replyTo.counterpart : TOPIC_OPTIONS[0].value)
      setSubject(replyTo ? `RE: ${replyTo.subject.replace(/^RE:\s*/, '')}` : '')
      setBody('')
      setErr(null)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const send = async () => {
    if (!subject.trim() || !body.trim()) {
      setErr('Both a subject and a message body are required.')
      return
    }
    setSaving(true)
    try {
      const created = await portalService.sendMessage(session, {
        subject: subject.trim(),
        body: body.trim(),
        topic: TOPIC_OPTIONS.find((t) => t.value === topic)?.label ?? topic,
        relatedRefs: replyTo ? replyTo.relatedRefs : [],
      })
      onClose()
      await onSent(created)
      toast.success(
        USE_LIVE_API ? 'Message sent' : 'Sent (demo)',
        USE_LIVE_API
          ? `Message delivered to ${created.counterpart}.`
          : `Message to ${created.counterpart} recorded in the prototype session — no real transmission occurred.`,
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={USE_LIVE_API ? 'Compose message' : 'Compose message (demo)'}
      size="lg"
      footer={
        <div className="flex w-full justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button variant="primary" size="sm" onClick={() => void send()} disabled={saving} loading={saving} iconLeft={<Send className="h-3.5 w-3.5" aria-hidden="true" />}>
            {USE_LIVE_API ? 'Send message' : 'Send (demo)'}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {!USE_LIVE_API && (
          <div className="rounded-lg border border-accent/40 bg-accent/10 p-3 text-[11px] leading-relaxed text-ink-secondary">
            <span className="font-semibold text-ink">Simulated transmission.</span> The message is labelled "Sent
            (demo)" and stored only in this prototype session — no real email or notification is delivered (§17.4).
          </div>
        )}
        <Select label="To (supervisory unit)" value={topic} onChange={(e) => setTopic(e.target.value)} options={TOPIC_OPTIONS} />
        <TextInput label="Subject" required value={subject} onChange={(e) => setSubject(e.target.value)} error={err ?? undefined} />
        <TextArea label="Message" required rows={6} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write your message to the Authority…" />
      </div>
    </Modal>
  )
}

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import type { ColumnDef } from '@tanstack/react-table'
import {
  ArrowLeft,
  Bot,
  Copy,
  Download,
  FileText,
  History,
  Plus,
  Send,
  Sparkles,
} from 'lucide-react'
import { DataTable } from '@/components/data-display/DataTable'
import { LoadingSkeleton } from '@/components/feedback/States'
import { toast } from '@/components/feedback/toastStore'
import { Select, TextArea, TextInput } from '@/components/forms/FormControls'
import { Button } from '@/components/ui/Button'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { can } from '@/config/roles'
import { useActor } from '@/hooks/useActor'
import { intelligenceService } from '@/services/mock/MockIntelligenceService'
import { institutionService } from '@/services/mock/MockInstitutionService'
import { DemoPermissionError } from '@/services/contracts/errors'
import type { Institution } from '@/types/institution'
import type { AiCapability, AiConversation, AiSuggestedPrompt } from '@/types/intelligence'
import { formatDate } from '@/utils/datetime'
import { exportCsv } from '@/utils/exportCsv'
import { cx } from '@/utils/cx'

/**
 * AI Supervisory Assistant (Spec §13.4, Phase 5B) — /app/ai-assistant.
 * Conversation panel, suggested supervisory prompts, institution/period
 * context selector, source-documents panel with retrieved references, draft
 * analysis panel and copy/export actions, plus the conversation history
 * view (title, date, user, linked institution/examination).
 *
 * HARD HONESTY RULES (§13.4, §17.4): there is NO real AI here — responses
 * are SCRIPTED demo content, every assistant message permanently carries
 * the "Demo AI response" label and disclaimer, retrieval is simulated
 * (refs point at real demo records), and conversations live only in the
 * prototype session. Nothing is ever presented as verified legal
 * interpretation or actual institution analysis.
 */

const CAPABILITY_OPTIONS: Array<{ value: AiCapability; label: string }> = [
  { value: 'summarise-framework', label: 'Summarise a regulatory framework' },
  { value: 'draft-examination-programme', label: 'Draft an examination programme' },
  { value: 'analyse-prudential-trends', label: 'Analyse sample prudential trends' },
  { value: 'explain-alert', label: 'Explain an early warning alert' },
  { value: 'draft-finding', label: 'Draft a finding from supplied evidence' },
  { value: 'summarise-examination', label: 'Summarise examination results' },
  { value: 'review-remediation-evidence', label: 'Review remediation evidence' },
]

const DISCLAIMER_BANNER =
  'Simulated assistant — there is NO real AI model in this prototype. Every response is scripted demo text, permanently labelled “Demo AI response”, with simulated source references. Output is never verified legal interpretation or actual institution analysis, is stored for this browser session only, and a future implementation must enforce retrieval permissions and human approval (§13.4/§17.4).'

export function AiAssistantPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const actor = useActor()
  const canUseAi = can(actor.actorRole, 'use-ai-assistant')

  const view = searchParams.get('view') === 'history' ? 'history' : 'chat'
  const conversationParam = searchParams.get('conversation')

  const [conversations, setConversations] = useState<AiConversation[] | null>(null)
  const [active, setActive] = useState<AiConversation | null>(null)
  const [prompts, setPrompts] = useState<AiSuggestedPrompt[]>([])
  const [institutions, setInstitutions] = useState<Institution[]>([])
  const [periods, setPeriods] = useState<string[]>([])

  // Context selector (§13.4)
  const [ctxInstitution, setCtxInstitution] = useState('')
  const [ctxPeriod, setCtxPeriod] = useState('Q4 2026')
  const [ctxRecordRef, setCtxRecordRef] = useState('')

  // Composer
  const [capability, setCapability] = useState<AiCapability>('explain-alert')
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const scrollerRef = useRef<HTMLDivElement | null>(null)

  const load = useCallback(async () => {
    const [convs, promps, instPage, labels] = await Promise.all([
      intelligenceService.listConversations(),
      intelligenceService.suggestedPrompts(),
      institutionService.list({ page: 1, pageSize: 200 }),
      intelligenceService.periodLabels(),
    ])
    setConversations(convs)
    setPrompts(promps)
    setInstitutions(instPage.items)
    setPeriods(labels)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  // Resolve ?conversation= deep link once data lands.
  useEffect(() => {
    if (!conversations) return
    if (conversationParam) {
      const found = conversations.find((c) => c.id === conversationParam || c.title.includes(conversationParam))
      if (found) setActive(found)
    }
  }, [conversations, conversationParam])

  // Keep the active conversation in sync with the store copy.
  useEffect(() => {
    if (!conversations || !active) return
    const fresh = conversations.find((c) => c.id === active.id)
    if (fresh && fresh.messages.length !== active.messages.length) setActive(fresh)
  }, [conversations, active])

  useEffect(() => {
    if (scrollerRef.current) scrollerRef.current.scrollTop = scrollerRef.current.scrollHeight
  }, [active?.messages.length])

  const instName = useCallback(
    (id?: string) => (id ? (institutions.find((i) => i.id === id)?.tradingName ?? 'Demo institution') : undefined),
    [institutions],
  )

  const lastAssistant = useMemo(
    () => (active ? [...active.messages].reverse().find((m) => m.role === 'assistant') : undefined),
    [active],
  )

  const setView = (v: 'chat' | 'history') => {
    setSearchParams(v === 'history' ? { view: 'history' } : {}, { replace: true })
  }

  const send = async () => {
    const promptText = draft.trim()
    if (!promptText) {
      toast.warning('Nothing to ask', 'Type a supervisory question or pick one of the suggested demo prompts.')
      return
    }
    setBusy(true)
    try {
      const updated = await intelligenceService.ask(
        {
          conversationId: active?.id,
          capability,
          prompt: promptText,
          context: {
            institutionId: ctxInstitution || undefined,
            period: ctxPeriod || undefined,
            recordRef: ctxRecordRef.trim() || undefined,
          },
        },
        actor,
      )
      setBusy(false) // release BEFORE toasting (4A lesson)
      setActive(updated)
      setDraft('')
      await load()
      if (view === 'history') setView('chat')
      toast.success('Demo AI response ready', 'Scripted demo text — labelled, session-only, never real analysis.')
    } catch (err) {
      setBusy(false)
      if (err instanceof DemoPermissionError) toast.error('Demo permission denied', err.message)
      else toast.error('Demo action failed', 'The simulated assistant could not respond in the prototype.')
    }
  }

  const copyDraft = async () => {
    if (!lastAssistant?.draftAnalysis) return
    try {
      await navigator.clipboard.writeText(`${lastAssistant.draftAnalysis}\n\n— Demo AI response (Atheris Reg prototype; simulated text, session-only).`)
      toast.success('Copied', 'Draft analysis copied with its Demo AI response label — prototype session only.')
    } catch {
      toast.warning('Copy unavailable', 'The browser blocked clipboard access; use the export action instead (demo).')
    }
  }

  const exportDraft = () => {
    if (!lastAssistant?.draftAnalysis) return
    if (!can(actor.actorRole, 'export')) {
      toast.warning('Export not permitted', `The "${actor.actorRole}" demo role cannot export (Spec §19).`)
      return
    }
    exportCsv(
      'atheris-reg-ai-draft-analysis-demo.csv',
      ['Field', 'Value'],
      [
        ['Label', 'Demo AI response (simulated — no real AI)'],
        ['Conversation', active?.title ?? ''],
        ['Capability', lastAssistant.capability ?? ''],
        ['Institution context', instName(active?.institutionId) ?? '—'],
        ['Generated', new Date().toISOString()],
        ['Draft analysis', lastAssistant.draftAnalysis],
        ['Disclaimer', lastAssistant.disclaimer ?? ''],
      ],
    )
    toast.success('Export ready', 'Prototype CSV downloaded — fictional demo data with the Demo AI response label.')
  }

  const historyColumns = useMemo<Array<ColumnDef<AiConversation, unknown>>>(
    () => [
      {
        accessorKey: 'title',
        header: 'Conversation title',
        cell: ({ row }) => <span className="line-clamp-2 max-w-80 text-[13px] font-medium text-ink">{row.original.title}</span>,
      },
      {
        accessorKey: 'createdAt',
        header: 'Date',
        cell: ({ row }) => <span className="text-xs text-ink-secondary">{formatDate(row.original.createdAt)}</span>,
      },
      { accessorKey: 'userName', header: 'User', cell: ({ row }) => <span className="text-xs text-ink-secondary">{row.original.userName}</span> },
      {
        id: 'institution',
        accessorFn: (c) => instName(c.institutionId) ?? '',
        header: 'Linked institution',
        cell: ({ row }) => <span className="text-xs text-ink-secondary">{instName(row.original.institutionId) ?? '—'}</span>,
      },
      {
        accessorKey: 'examinationRef',
        header: 'Linked examination',
        cell: ({ row }) =>
          row.original.examinationRef ? (
            <span className="font-mono text-[10px] font-semibold text-primary">{row.original.examinationRef}</span>
          ) : (
            <span className="text-xs text-ink-tertiary">—</span>
          ),
      },
      { accessorKey: 'subject', header: 'Subject', cell: ({ row }) => <span className="text-xs text-ink-secondary">{row.original.subject}</span> },
      {
        id: 'messages',
        accessorFn: (c) => c.messages.length,
        header: 'Messages',
        cell: ({ row }) => <span className="text-xs text-ink-secondary">{row.original.messages.length}</span>,
      },
    ],
    [instName],
  )

  return (
    <div>
      <PageHeader
        title="AI Supervisory Assistant"
        subtitle={
          <span className="flex flex-wrap items-center gap-x-2">
            <span>Scripted supervisory drafting aid over the demo story-world (Spec §13.4)</span>
            <span className="rounded-full bg-purple/15 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-purple">
              Demo AI response — no real AI
            </span>
          </span>
        }
        actions={
          <>
            {view === 'chat' ? (
              <Button variant="outline" iconLeft={<History className="h-3.5 w-3.5" />} onClick={() => setView('history')}>
                Conversation history
              </Button>
            ) : (
              <Button variant="outline" iconLeft={<ArrowLeft className="h-3.5 w-3.5" />} onClick={() => setView('chat')}>
                Back to conversation
              </Button>
            )}
            <Button
              variant="outline"
              iconLeft={<Plus className="h-3.5 w-3.5" />}
              onClick={() => {
                setActive(null)
                setView('chat')
              }}
            >
              New conversation
            </Button>
          </>
        }
      />

      <p className="mb-5 rounded-lg border border-purple/40 bg-purple/10 p-3 text-[11px] leading-relaxed text-ink-secondary">
        {DISCLAIMER_BANNER}
      </p>

      {view === 'history' ? (
        conversations === null ? (
          <LoadingSkeleton rows={5} className="rounded-xl border border-line bg-card" />
        ) : (
          <DataTable<AiConversation>
            columns={historyColumns}
            data={conversations}
            title="AI conversation history (§13.4 — subject to access)"
            headerAction={<span className="text-xs text-ink-secondary">{conversations.length} conversations · session-only demo records</span>}
            getRowId={(row) => row.id}
            onRowClick={(row) => {
              setActive(row)
              setView('chat')
            }}
            initialPageSize={10}
            emptyTitle="No conversations yet"
            emptyDescription="Ask the simulated assistant something — conversations appear here for this session."
          />
        )
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-4">
          {/* Left: context selector + suggested prompts */}
          <div className="space-y-4 xl:col-span-1">
            <Card>
              <CardHeader title="Context" subtitle="Institution / period the simulated retrieval anchors to" />
              <CardBody className="space-y-3">
                <Select
                  label="Institution"
                  aria-label="Context institution"
                  placeholder="Whole demo portfolio"
                  options={institutions.map((i) => ({ value: i.id, label: i.tradingName }))}
                  value={ctxInstitution}
                  onChange={(e) => setCtxInstitution(e.target.value)}
                />
                <Select
                  label="Period"
                  aria-label="Context period"
                  options={[...new Set(['Q4 2026', ...periods])].map((p) => ({ value: p, label: p }))}
                  value={ctxPeriod}
                  onChange={(e) => setCtxPeriod(e.target.value)}
                />
                <TextInput
                  label="Record reference (optional)"
                  aria-label="Context record reference"
                  placeholder="e.g. EWA-2026-011, EXM-2026-014"
                  value={ctxRecordRef}
                  onChange={(e) => setCtxRecordRef(e.target.value)}
                  help="Simulated retrieval anchors to the demo record graph."
                />
              </CardBody>
            </Card>

            <Card>
              <CardHeader title="Suggested supervisory prompts" subtitle="The seven §13.4 prototype capabilities" />
              <CardBody className="space-y-2">
                {prompts.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    disabled={!canUseAi}
                    className={cx(
                      'w-full rounded-lg border border-line p-2.5 text-left transition-colors',
                      canUseAi ? 'cursor-pointer hover:border-primary-surface hover:bg-tint-blue' : 'cursor-not-allowed opacity-50',
                    )}
                    onClick={() => {
                      setCapability(p.capability)
                      setDraft(p.prompt)
                    }}
                  >
                    <span className="flex items-center gap-1.5 text-[11px] font-semibold text-primary">
                      <Sparkles className="h-3 w-3 text-accent-dark" aria-hidden="true" />
                      {p.label}
                    </span>
                    <span className="mt-0.5 block text-[11px] leading-snug text-ink-secondary">{p.prompt}</span>
                  </button>
                ))}
                {!canUseAi && (
                  <p className="rounded-lg bg-page p-2.5 text-[11px] text-ink-secondary">
                    The <span className="font-mono">use-ai-assistant</span> demo permission is required to ask the
                    simulated assistant (Spec §19). Institution and read-only roles are refused — a real deployment
                    enforces retrieval permissions server-side.
                  </p>
                )}
              </CardBody>
            </Card>
          </div>

          {/* Centre: conversation panel */}
          <Card className="flex min-h-[560px] flex-col xl:col-span-2">
            <CardHeader
              title={active ? active.title : 'New conversation'}
              subtitle={
                active ? (
                  <span className="text-[11px]">
                    {active.userName} · {active.subject}
                    {instName(active.institutionId) ? ` · ${instName(active.institutionId)}` : ''}
                    {active.sessionCreated ? ' · created this session (demo)' : ''}
                  </span>
                ) : (
                  'Session-only — nothing persists beyond the prototype session (§17.4)'
                )
              }
              action={<Bot className="h-4 w-4 text-purple" aria-hidden="true" />}
            />
            <div ref={scrollerRef} className="flex-1 space-y-4 overflow-y-auto p-5" style={{ maxHeight: 520 }}>
              {!active || active.messages.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center gap-2 py-16 text-center">
                  <Sparkles className="h-8 w-8 text-accent" aria-hidden="true" />
                  <p className="text-sm font-semibold text-ink">Ask the simulated assistant</p>
                  <p className="max-w-sm text-xs text-ink-secondary">
                    Pick a suggested prompt or type a question. Responses are scripted demo text labelled
                    “Demo AI response” — never real analysis.
                  </p>
                </div>
              ) : (
                active.messages.map((m) =>
                  m.role === 'user' ? (
                    <div key={m.id} className="ml-10 rounded-lg rounded-tr-none bg-primary px-3.5 py-2.5 text-xs leading-relaxed text-white">
                      <p>{m.content}</p>
                      <p className="mt-1 text-[9px] text-white/60">{m.userName ?? actor.actorName} · {formatDate(m.at)}</p>
                    </div>
                  ) : (
                    <div key={m.id} className="mr-6 rounded-lg border border-purple/40 bg-purple/5 p-3.5">
                      <div className="mb-2 flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-full bg-purple/15 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-purple">
                          <Bot className="h-3 w-3" aria-hidden="true" />
                          {m.demoAiLabel ?? 'Demo AI response'}
                        </span>
                        <span className="text-[9px] text-ink-tertiary">{formatDate(m.at)}</span>
                      </div>
                      <div className="space-y-2">
                        {m.content.split('\n\n').map((para, i) => (
                          <p key={i} className="whitespace-pre-line text-xs leading-relaxed text-ink">{para}</p>
                        ))}
                      </div>
                      {m.sources && m.sources.length > 0 && (
                        <div className="mt-3 border-t border-purple/20 pt-2">
                          <p className="mb-1 text-[9px] font-semibold uppercase tracking-wide text-ink-tertiary">
                            Retrieved references (simulated)
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {m.sources.map((s) =>
                              s.link ? (
                                <button
                                  key={s.id}
                                  type="button"
                                  title={`${s.label} — ${s.note}`}
                                  className="cursor-pointer rounded-full bg-page px-2 py-0.5 font-mono text-[10px] font-semibold text-primary-surface hover:bg-tint-blue"
                                  onClick={() => navigate(s.link!)}
                                >
                                  {s.ref} →
                                </button>
                              ) : (
                                <span key={s.id} title={`${s.label} — ${s.note}`} className="rounded-full bg-page px-2 py-0.5 font-mono text-[10px] font-semibold text-ink-secondary">
                                  {s.ref}
                                </span>
                              ),
                            )}
                          </div>
                        </div>
                      )}
                      {m.disclaimer && (
                        <p className="mt-2 rounded bg-page p-2 text-[9px] leading-relaxed text-ink-tertiary">{m.disclaimer}</p>
                      )}
                    </div>
                  ),
                )
              )}
            </div>
            <div className="border-t border-line p-4">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <Select
                  aria-label="Capability"
                  className="w-64"
                  options={CAPABILITY_OPTIONS.map((c) => ({ value: c.value, label: c.label }))}
                  value={capability}
                  onChange={(e) => setCapability(e.target.value as AiCapability)}
                />
                <span className="text-[10px] text-ink-tertiary">
                  Context: {instName(ctxInstitution) ?? 'whole portfolio'} · {ctxPeriod}
                  {ctxRecordRef.trim() ? ` · ${ctxRecordRef.trim()}` : ''}
                </span>
              </div>
              <div className="flex items-end gap-2">
                <TextArea
                  aria-label="Ask the simulated assistant"
                  rows={2}
                  className="flex-1"
                  placeholder={canUseAi ? 'Ask a supervisory question (scripted demo response) …' : 'The use-ai-assistant demo permission is required (§19).'}
                  value={draft}
                  disabled={!canUseAi || busy}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) void send()
                  }}
                />
                <Button variant="ai" loading={busy} disabled={!canUseAi} iconLeft={<Send className="h-3.5 w-3.5" />} onClick={() => void send()}>
                  Ask (demo)
                </Button>
              </div>
            </div>
          </Card>

          {/* Right: source documents + draft analysis */}
          <div className="space-y-4 xl:col-span-1">
            <Card>
              <CardHeader title="Source documents" subtitle="Simulated retrieval — demo records, no real search" />
              <CardBody>
                {!lastAssistant?.sources || lastAssistant.sources.length === 0 ? (
                  <p className="text-xs text-ink-secondary">
                    Retrieved references appear here after each response, linking into the live demo records.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {lastAssistant.sources.map((s) => (
                      <li key={s.id} className="rounded-lg border border-line p-2.5">
                        <div className="flex items-center gap-1.5">
                          <FileText className="h-3 w-3 shrink-0 text-primary-surface" aria-hidden="true" />
                          {s.link ? (
                            <button type="button" className="cursor-pointer font-mono text-[10px] font-semibold text-primary hover:underline" onClick={() => navigate(s.link!)}>
                              {s.ref} →
                            </button>
                          ) : (
                            <span className="font-mono text-[10px] font-semibold text-ink-secondary">{s.ref}</span>
                          )}
                        </div>
                        <p className="mt-1 text-[11px] text-ink">{s.label}</p>
                        <p className="mt-0.5 text-[9px] text-ink-tertiary">{s.note}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </CardBody>
            </Card>

            <Card>
              <CardHeader
                title="Draft analysis"
                subtitle="Editable-by-hand demo draft — requires human review & approval (§13.4)"
                action={
                  lastAssistant?.draftAnalysis ? (
                    <span className="flex gap-1">
                      <Button variant="ghost" size="sm" iconLeft={<Copy className="h-3 w-3" />} onClick={() => void copyDraft()}>Copy</Button>
                      <Button variant="ghost" size="sm" iconLeft={<Download className="h-3 w-3" />} onClick={exportDraft}>Export</Button>
                    </span>
                  ) : undefined
                }
              />
              <CardBody>
                {lastAssistant?.draftAnalysis ? (
                  <div>
                    <span className="mb-2 inline-flex items-center gap-1 rounded-full bg-purple/15 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-purple">
                      Demo AI response
                    </span>
                    <p className="whitespace-pre-line rounded-lg bg-page p-3 text-xs leading-relaxed text-ink-secondary">
                      {lastAssistant.draftAnalysis}
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-ink-secondary">
                    Capabilities that produce drafting output (programmes, findings, summaries, reviews) show their
                    draft here with copy/export actions. Every export carries the Demo AI response label.
                  </p>
                )}
              </CardBody>
            </Card>
          </div>
        </div>
      )}
    </div>
  )
}

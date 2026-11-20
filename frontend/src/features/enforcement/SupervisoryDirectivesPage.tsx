import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import type { ColumnDef } from '@tanstack/react-table'
import {
  CalendarClock,
  Check,
  Download,
  ListChecks,
  Megaphone,
  Plus,
  ShieldAlert,
} from 'lucide-react'
import { DataTable } from '@/components/data-display/DataTable'
import { LoadingSkeleton } from '@/components/feedback/States'
import { toast } from '@/components/feedback/toastStore'
import { Select, TextArea, TextInput } from '@/components/forms/FormControls'
import { StatusBadge, type StatusTone } from '@/components/ui/Badges'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Drawer } from '@/components/ui/Drawer'
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { StatCard } from '@/components/ui/StatCard'
import { can } from '@/config/roles'
import { useActor } from '@/hooks/useActor'
import { enforcementService } from '@/services/mock/MockEnforcementService'
import { institutionService } from '@/services/mock/MockInstitutionService'
import { DemoPermissionError } from '@/services/contracts/errors'
import type { Institution } from '@/types/institution'
import type {
  DirectiveType,
  EnforcementCaseDetail,
  SupervisoryDirective,
} from '@/types/enforcement'
import { formatDate } from '@/utils/datetime'
import { exportCsv } from '@/utils/exportCsv'
import { cx } from '@/utils/cx'

/**
 * Supervisory Directives register & detail (Spec §12.3, Phase 5A). The
 * register doubles as the deadline & escalation tracker (overdue response
 * deadlines, pending extension requests) and the closure-validation queue.
 * Supports approval/issue/response/extension/monitoring/closure states.
 * `?reference=DIR-…` deep-links open the detail drawer (used by relation
 * chips app-wide). Institution-side actions are gated by
 * `respond-enforcement`; supervisory actions by `manage-enforcement`;
 * closure validation and extension decisions by `approve-enforcement`.
 */

const STATUS_TONES: Record<string, StatusTone> = {
  Draft: 'draft',
  'Under Approval': 'planning',
  Issued: 'fieldwork',
  Acknowledged: 'active',
  Complied: 'completed',
  Escalated: 'overdue',
  Closed: 'closed',
}

const DIRECTIVE_TYPES: DirectiveType[] = ['Corrective', 'Liquidity Buffer', 'Capital Restoration', 'Information Request', 'Restriction']

const today = (): string => new Date().toISOString().slice(0, 10)

const isOverdue = (d: SupervisoryDirective): boolean =>
  Boolean(d.responseDeadline && d.responseDeadline < today() && d.status !== 'Closed' && d.status !== 'Complied')

export function SupervisoryDirectivesPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const actor = useActor()
  const canManage = can(actor.actorRole, 'manage-enforcement')
  const canApprove = can(actor.actorRole, 'approve-enforcement')
  const canRespond = can(actor.actorRole, 'respond-enforcement')

  const [directives, setDirectives] = useState<SupervisoryDirective[] | null>(null)
  const [institutions, setInstitutions] = useState<Institution[]>([])
  const [cases, setCases] = useState<EnforcementCaseDetail[]>([])
  const [search, setSearch] = useState('')
  const [fInstitution, setFInstitution] = useState('')
  const [fType, setFType] = useState('')
  const [fStatus, setFStatus] = useState('')
  const [overdueOnly, setOverdueOnly] = useState(false)
  const [busy, setBusy] = useState(false)

  const referenceParam = searchParams.get('reference')
  const [activeRef, setActiveRef] = useState<string | null>(referenceParam)

  // Extension decision modal
  const [extDecision, setExtDecision] = useState<{ directiveRef: string; requestId: string; approve: boolean } | null>(null)
  const [extNote, setExtNote] = useState('')
  // Extension request modal (institution side)
  const [extRequestOpen, setExtRequestOpen] = useState<string | null>(null)
  const [extRequestDraft, setExtRequestDraft] = useState({ newDeadline: '', reason: '' })
  // Closure validation modal
  const [closureFor, setClosureFor] = useState<{ ref: string; closed: boolean } | null>(null)
  const [closureRationale, setClosureRationale] = useState('')
  // Monitoring modal
  const [monitorFor, setMonitorFor] = useState<string | null>(null)
  const [monitorDraft, setMonitorDraft] = useState({ note: '', assessment: 'On Track' })
  // Issue-directive modal (standalone, no case link required)
  const [issueOpen, setIssueOpen] = useState(false)
  const [issueDraft, setIssueDraft] = useState({
    institutionId: '',
    title: '',
    type: 'Corrective' as DirectiveType,
    responseDeadline: '',
    directiveText: '',
    citations: '',
    actionLabel: '',
    actionDeadline: today(),
  })

  const load = useCallback(async () => {
    const [list, instPage, caseList] = await Promise.all([
      enforcementService.listDirectives({}),
      institutionService.list({ page: 1, pageSize: 200 }),
      enforcementService.listCases({}),
    ])
    setDirectives(list)
    setInstitutions(instPage.items)
    setCases(caseList)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  // Keep the drawer in sync with the ?reference= deep link.
  useEffect(() => {
    if (referenceParam) setActiveRef(referenceParam)
  }, [referenceParam])

  const instById = useMemo(() => new Map(institutions.map((i) => [i.id, i])), [institutions])
  const caseByRef = useMemo(() => new Map(cases.map((c) => [c.reference, c])), [cases])
  const active = useMemo(
    () => directives?.find((d) => d.reference === activeRef || d.id === activeRef) ?? null,
    [directives, activeRef],
  )

  const rows = useMemo(() => {
    if (!directives) return []
    const s = search.trim().toLowerCase()
    return directives
      .filter((d) => !fInstitution || d.institutionId === fInstitution)
      .filter((d) => !fType || d.type === fType)
      .filter((d) => !fStatus || d.status === fStatus)
      .filter((d) => !overdueOnly || isOverdue(d))
      .filter((d) => !s || `${d.reference} ${d.title} ${d.issuerName} ${d.directiveText}`.toLowerCase().includes(s))
  }, [directives, search, fInstitution, fType, fStatus, overdueOnly])

  const stats = useMemo(() => {
    const all = directives ?? []
    return {
      issued: all.filter((d) => d.status !== 'Draft' && d.status !== 'Closed').length,
      overdue: all.filter(isOverdue).length,
      pendingExtensions: all.reduce((n, d) => n + d.extensions.filter((x) => x.status === 'Pending').length, 0),
      closureQueue: all.filter((d) => d.status === 'Complied' && !d.closure).length,
    }
  }, [directives])

  const runAction = async (label: string, fn: () => Promise<unknown>) => {
    setBusy(true)
    try {
      await fn()
      await load()
      setBusy(false) // release BEFORE toasting (4A lesson)
      toast.success('Demo action completed', `${label} — saved in prototype session. Nothing real is issued or sent.`)
    } catch (err) {
      setBusy(false)
      if (err instanceof DemoPermissionError) toast.error('Demo permission denied', err.message)
      else toast.error('Demo action failed', `${label} could not be completed: ${err instanceof Error ? err.message : 'prototype error'}`)
    }
  }

  const openDrawer = (ref: string | null) => {
    setActiveRef(ref)
    if (ref) setSearchParams({ reference: ref }, { replace: true })
    else setSearchParams({}, { replace: true })
  }

  const handleExport = () => {
    if (!can(actor.actorRole, 'export')) {
      toast.warning('Export not permitted', `The "${actor.actorRole}" demo role cannot export (Spec §19).`)
      return
    }
    exportCsv(
      'atheris-reg-directives-demo.csv',
      ['Directive', 'Institution', 'Type', 'Case', 'Issuer', 'Issued', 'Response deadline', 'Status'],
      rows.map((d) => [
        d.reference,
        instById.get(d.institutionId)?.tradingName ?? d.institutionId,
        d.type,
        d.caseRef ?? '—',
        d.issuerName,
        d.issuedDate ?? '—',
        d.responseDeadline ?? '—',
        d.status,
      ]),
    )
    toast.success('Export ready', 'Prototype CSV downloaded — fictional demo data.')
  }

  const columns = useMemo<Array<ColumnDef<SupervisoryDirective, unknown>>>(
    () => [
      {
        accessorKey: 'reference',
        header: 'Directive',
        cell: ({ row }) => <span className="font-mono text-[11px] font-semibold text-primary">{row.original.reference}</span>,
      },
      {
        id: 'institution',
        accessorFn: (d) => instById.get(d.institutionId)?.tradingName ?? '',
        header: 'Institution',
        cell: ({ row }) => (
          <button
            type="button"
            className="cursor-pointer text-[13px] font-medium text-primary hover:underline"
            onClick={(ev) => {
              ev.stopPropagation()
              navigate(`/app/institutions/${row.original.institutionId}`)
            }}
          >
            {instById.get(row.original.institutionId)?.tradingName ?? '—'}
          </button>
        ),
      },
      {
        accessorKey: 'title',
        header: 'Title',
        cell: ({ row }) => <span className="line-clamp-2 max-w-64 text-[13px] text-ink">{row.original.title}</span>,
      },
      {
        accessorKey: 'type',
        header: 'Type',
        cell: ({ row }) => <span className="text-xs text-ink-secondary">{row.original.type}</span>,
      },
      {
        id: 'case',
        accessorFn: (d) => d.caseRef ?? '',
        header: 'Enforcement case',
        cell: ({ row }) => {
          const ref = row.original.caseRef
          if (!ref) return <span className="text-[11px] text-ink-secondary">—</span>
          const kase = caseByRef.get(ref)
          return (
            <button
              type="button"
              className="cursor-pointer rounded-full bg-tint-blue px-2 py-0.5 font-mono text-[10px] font-semibold text-primary hover:underline"
              onClick={(ev) => {
                ev.stopPropagation()
                navigate(kase ? `/app/enforcement/${kase.id}` : '/app/enforcement')
              }}
            >
              {ref}
            </button>
          )
        },
      },
      {
        accessorKey: 'issuerName',
        header: 'Issued by',
        cell: ({ row }) => <span className="text-xs text-ink-secondary">{row.original.issuerName}</span>,
      },
      {
        id: 'responseDeadline',
        accessorFn: (d) => d.responseDeadline ?? '',
        header: 'Response deadline',
        cell: ({ row }) => {
          const d = row.original
          return d.responseDeadline ? (
            <span className="flex items-center gap-1.5 text-xs">
              <span className={isOverdue(d) ? 'font-semibold text-error' : 'text-ink-secondary'}>{formatDate(d.responseDeadline)}</span>
              {isOverdue(d) && <StatusBadge status="Overdue" tone="overdue" />}
            </span>
          ) : (
            <span className="text-[11px] text-ink-secondary">—</span>
          )
        },
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.status} tone={STATUS_TONES[row.original.status] ?? 'draft'} />,
      },
    ],
    [instById, caseByRef, navigate],
  )

  return (
    <div>
      <PageHeader
        title="Supervisory Directives"
        subtitle={
          <span className="flex flex-wrap items-center gap-x-2">
            <span>Directive register with deadline &amp; escalation tracking and closure validation (Spec §12.3)</span>
            <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[9px] font-semibold tracking-wide text-accent-dark uppercase">
              Illustrative demo data
            </span>
          </span>
        }
        actions={
          <>
            <Button variant="outline" iconLeft={<Download className="h-3.5 w-3.5" />} onClick={handleExport}>
              Export register
            </Button>
            {canManage ? (
              <Button variant="primary" iconLeft={<Plus className="h-3.5 w-3.5" />} onClick={() => setIssueOpen(true)}>
                Issue demo directive
              </Button>
            ) : (
              <span className="rounded-lg border border-line bg-page px-3 py-1.5 text-[11px] text-ink-secondary">
                Issuing directives requires the manage-enforcement demo permission
              </span>
            )}
          </>
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Active directives" value={stats.issued} icon={Megaphone} tone="blue" footer="Issued, not closed (demo)" />
        <StatCard
          label="Overdue responses"
          value={stats.overdue}
          icon={CalendarClock}
          tone={stats.overdue > 0 ? 'red' : 'green'}
          footer="Deadline & escalation tracker"
          onClick={() => setOverdueOnly(true)}
        />
        <StatCard label="Pending extension requests" value={stats.pendingExtensions} icon={ListChecks} tone="orange" footer="Awaiting authorised decision" />
        <StatCard label="Closure validation queue" value={stats.closureQueue} icon={Check} tone="purple" footer="Complied directives awaiting closure validation" />
      </div>

      {directives === null ? (
        <LoadingSkeleton rows={6} className="rounded-xl border border-line bg-card" />
      ) : (
        <DataTable<SupervisoryDirective>
          columns={columns}
          data={rows}
          title="Directive register"
          headerAction={<span className="text-xs text-ink-secondary">{rows.length} directives · demo data</span>}
          getRowId={(row) => row.id}
          onRowClick={(row) => openDrawer(row.reference)}
          onRetry={() => void load()}
          initialPageSize={10}
          emptyTitle="No directives match"
          emptyDescription="Adjust the filters — the demo dataset covers DIR-2026-002 (Northstar liquidity buffer) and DIR-2026-004 (Meridian AML corrective)."
          emptyAction={canManage ? { label: 'Issue demo directive', onClick: () => setIssueOpen(true) } : undefined}
          toolbar={
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
              <TextInput
                aria-label="Search directives"
                placeholder="Search reference, title, issuer or text…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <Select
                aria-label="Filter by institution"
                placeholder="All institutions"
                options={institutions.map((i) => ({ value: i.id, label: i.tradingName }))}
                value={fInstitution}
                onChange={(e) => setFInstitution(e.target.value)}
              />
              <Select
                aria-label="Filter by directive type"
                placeholder="All types"
                options={DIRECTIVE_TYPES.map((t) => ({ value: t, label: t }))}
                value={fType}
                onChange={(e) => setFType(e.target.value)}
              />
              <Select
                aria-label="Filter by status"
                placeholder="All statuses"
                options={['Draft', 'Under Approval', 'Issued', 'Acknowledged', 'Complied', 'Escalated', 'Closed'].map((st) => ({ value: st, label: st }))}
                value={fStatus}
                onChange={(e) => setFStatus(e.target.value)}
              />
              <label className="flex items-center gap-2 text-xs text-ink-secondary">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-[var(--tld-color-primary,#1A365D)]"
                  checked={overdueOnly}
                  onChange={(e) => setOverdueOnly(e.target.checked)}
                />
                Overdue only (escalation tracker)
              </label>
            </div>
          }
        />
      )}

      {/* Detail drawer */}
      <Drawer
        open={Boolean(active)}
        onClose={() => openDrawer(null)}
        title={active ? `${active.reference} — ${active.title}` : ''}
        width="560px"
      >
        {active && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={active.status} tone={STATUS_TONES[active.status] ?? 'draft'} />
              <span className="rounded-full bg-gray-100 px-2.5 py-1 text-[10px] font-semibold text-gray-700">{active.type}</span>
              {isOverdue(active) && <StatusBadge status="Response overdue" tone="overdue" />}
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <DrawerTerm label="Institution">
                <button
                  type="button"
                  className="cursor-pointer font-medium text-primary hover:underline"
                  onClick={() => navigate(`/app/institutions/${active.institutionId}`)}
                >
                  {instById.get(active.institutionId)?.tradingName ?? 'Demo institution'}
                </button>
              </DrawerTerm>
              <DrawerTerm label="Issued by">{active.issuerName}</DrawerTerm>
              <DrawerTerm label="Issued date">{active.issuedDate ? formatDate(active.issuedDate) : '—'}</DrawerTerm>
              <DrawerTerm label="Response deadline">{active.responseDeadline ? formatDate(active.responseDeadline) : '—'}</DrawerTerm>
              <DrawerTerm label="Enforcement case">
                {active.caseRef ? (
                  <button
                    type="button"
                    className="cursor-pointer font-mono font-semibold text-primary hover:underline"
                    onClick={() => {
                      const kase = caseByRef.get(active.caseRef!)
                      navigate(kase ? `/app/enforcement/${kase.id}` : '/app/enforcement')
                    }}
                  >
                    {active.caseRef}
                  </button>
                ) : (
                  '—'
                )}
              </DrawerTerm>
              <DrawerTerm label="Citations">
                {active.citations.length > 0 ? active.citations.join(', ') : '—'}
              </DrawerTerm>
            </div>

            <section>
              <h4 className="mb-1 text-xs font-semibold text-ink">Directive text</h4>
              <p className="rounded-lg bg-page p-3 text-xs whitespace-pre-line text-ink-secondary">{active.directiveText}</p>
            </section>

            <section>
              <h4 className="mb-2 text-xs font-semibold text-ink">Required actions & deadlines (§12.3 tracker)</h4>
              <ul className="space-y-2">
                {active.requiredActions.map((a) => {
                  const overdueAction = !a.done && a.deadline < today() && active.status !== 'Closed'
                  return (
                    <li key={a.id} className="flex items-start justify-between gap-2 rounded-lg border border-line p-3">
                      <span className="text-xs text-ink">
                        <span className={cx(a.done && 'text-ink-secondary line-through')}>{a.label}</span>
                        <span className={cx('ml-2 text-[10px]', overdueAction ? 'font-semibold text-error' : 'text-ink-secondary')}>
                          due {formatDate(a.deadline)}
                        </span>
                      </span>
                      {canManage && !active.closure && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={a.done ? `Reopen action: ${a.label}` : `Mark action complete: ${a.label}`}
                          disabled={busy}
                          onClick={() => void runAction('Required action updated', () => enforcementService.toggleDirectiveAction(active.reference, a.id, actor))}
                        >
                          <Check className={cx('h-4 w-4', a.done ? 'text-success' : 'text-ink-tertiary')} />
                        </Button>
                      )}
                    </li>
                  )
                })}
              </ul>
            </section>

            <section>
              <h4 className="mb-2 text-xs font-semibold text-ink">Institution responses</h4>
              {active.responses.length === 0 ? (
                <p className="text-xs text-ink-secondary">No response recorded yet.</p>
              ) : (
                <div className="space-y-2">
                  {active.responses.map((r) => (
                    <div key={r.id} className="rounded-lg border border-line p-3">
                      <div className="mb-1 flex flex-wrap items-center gap-2">
                        <StatusBadge status={r.position} tone={r.position === 'Accepted' ? 'active' : r.position === 'Disputed' ? 'overdue' : 'fieldwork'} />
                        <span className="text-[11px] font-semibold text-ink">{r.respondedByName}</span>
                        <span className="text-[10px] text-ink-secondary">{formatDate(r.at)}</span>
                      </div>
                      <p className="text-xs text-ink-secondary">{r.responseText}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section>
              <h4 className="mb-2 text-xs font-semibold text-ink">Extension requests</h4>
              {active.extensions.length === 0 ? (
                <p className="text-xs text-ink-secondary">No extension requests.</p>
              ) : (
                <div className="space-y-2">
                  {active.extensions.map((x) => (
                    <div key={x.id} className="rounded-lg border border-line p-3">
                      <div className="mb-1 flex flex-wrap items-center gap-2">
                        <StatusBadge status={x.status} tone={x.status === 'Approved' ? 'active' : x.status === 'Rejected' ? 'overdue' : 'planning'} />
                        <span className="text-[11px] text-ink">
                          {x.requestedByName} requested {formatDate(x.newDeadline)} · {formatDate(x.requestedAt)}
                        </span>
                      </div>
                      <p className="text-xs text-ink-secondary">{x.reason}</p>
                      {x.decidedByName && (
                        <p className="mt-1 text-[10px] text-ink-secondary">
                          Decided by {x.decidedByName}: {x.decisionNote ?? x.status}
                        </p>
                      )}
                      {x.status === 'Pending' && canApprove && (
                        <div className="mt-2 flex gap-2">
                          <Button variant="success" size="sm" disabled={busy} onClick={() => { setExtNote(''); setExtDecision({ directiveRef: active.reference, requestId: x.id, approve: true }) }}>
                            Approve
                          </Button>
                          <Button variant="danger" size="sm" disabled={busy} onClick={() => { setExtNote(''); setExtDecision({ directiveRef: active.reference, requestId: x.id, approve: false }) }}>
                            Reject
                          </Button>
                        </div>
                      )}
                      {x.status === 'Pending' && !canApprove && (
                        <p className="mt-1 text-[10px] text-ink-secondary">Pending an authorised decision (approve-enforcement).</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
              {canRespond && !active.closure && active.status !== 'Closed' && (
                <Button variant="outline" size="sm" className="mt-2" disabled={busy} onClick={() => { setExtRequestDraft({ newDeadline: '', reason: '' }); setExtRequestOpen(active.reference) }}>
                  Request deadline extension (demo)
                </Button>
              )}
            </section>

            <section>
              <h4 className="mb-2 text-xs font-semibold text-ink">Monitoring</h4>
              {active.monitoring.length === 0 ? (
                <p className="text-xs text-ink-secondary">No monitoring entries yet.</p>
              ) : (
                <div className="space-y-2">
                  {[...active.monitoring].reverse().map((m) => (
                    <div key={m.id} className="rounded-lg border border-line p-3">
                      <div className="mb-1 flex flex-wrap items-center gap-2">
                        {m.assessment && (
                          <StatusBadge status={m.assessment} tone={m.assessment === 'On Track' ? 'active' : m.assessment === 'Concerns' ? 'fieldwork' : 'overdue'} />
                        )}
                        <span className="text-[11px] font-semibold text-ink">{m.byName}</span>
                        <span className="text-[10px] text-ink-secondary">{formatDate(m.at)}</span>
                      </div>
                      <p className="text-xs text-ink-secondary">{m.note}</p>
                    </div>
                  ))}
                </div>
              )}
              {canManage && !active.closure && (
                <Button variant="outline" size="sm" className="mt-2" disabled={busy} onClick={() => { setMonitorDraft({ note: '', assessment: 'On Track' }); setMonitorFor(active.reference) }}>
                  Add monitoring entry
                </Button>
              )}
            </section>

            <section>
              <h4 className="mb-2 text-xs font-semibold text-ink">Closure validation (§12.3 queue)</h4>
              {active.closure ? (
                <div className={cx('rounded-lg border p-3', active.closure.decision === 'Closed' ? 'border-success/40' : 'border-error/40')}>
                  <StatusBadge status={active.closure.decision} tone={active.closure.decision === 'Closed' ? 'active' : 'overdue'} />
                  <p className="mt-1 text-xs text-ink-secondary">
                    {active.closure.decidedByName} ({active.closure.decidedByRoleLabel}) · {formatDate(active.closure.at)}
                  </p>
                  <p className="mt-1 text-xs text-ink">{active.closure.rationale}</p>
                </div>
              ) : canApprove ? (
                <div className="flex flex-wrap gap-2">
                  <Button variant="success" size="sm" disabled={busy} onClick={() => { setClosureRationale(''); setClosureFor({ ref: active.reference, closed: true }) }}>
                    Validate closure
                  </Button>
                  <Button variant="danger" size="sm" disabled={busy} onClick={() => { setClosureRationale(''); setClosureFor({ ref: active.reference, closed: false }) }}>
                    Reject closure
                  </Button>
                </div>
              ) : (
                <p className="text-xs text-ink-secondary">
                  Closure validation is reserved for authorised approvers (approve-enforcement, Spec §19).
                </p>
              )}
            </section>

            <section>
              <h4 className="mb-2 text-xs font-semibold text-ink">Audit history</h4>
              <ol className="space-y-2">
                {[...active.auditTrail].reverse().map((a) => (
                  <li key={a.id} className="rounded-lg bg-page p-3">
                    <p className="text-[11px] font-semibold text-ink">
                      {a.action} <span className="font-normal text-ink-secondary">· {a.actorName} ({a.actorRoleLabel})</span>
                    </p>
                    {a.detail && <p className="mt-0.5 text-[11px] text-ink-secondary">{a.detail}</p>}
                    <p className="mt-0.5 text-[10px] text-ink-tertiary">{formatDate(a.at)}</p>
                  </li>
                ))}
              </ol>
            </section>

            <p className="rounded-lg bg-tint-yellow p-3 text-[10px] text-ink-secondary">
              <ShieldAlert className="mr-1 inline h-3 w-3 text-warning" aria-hidden="true" />
              Prototype honesty: this directive exists only in the demo session — nothing real is issued, sent or
              enforced.
            </p>
          </div>
        )}
      </Drawer>

      {/* Extension decision modal */}
      <Modal
        open={extDecision !== null}
        onClose={() => setExtDecision(null)}
        title={extDecision?.approve ? 'Approve extension request' : 'Reject extension request'}
        description="Authorised decision recorded in the prototype session only."
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setExtDecision(null)}>Cancel</Button>
            <Button
              variant={extDecision?.approve ? 'success' : 'danger'}
              loading={busy}
              onClick={() => {
                if (!extDecision) return
                const { directiveRef, requestId, approve } = extDecision
                setExtDecision(null)
                void runAction(approve ? 'Extension approved' : 'Extension rejected', () =>
                  enforcementService.decideDirectiveExtension(directiveRef, requestId, approve, extNote.trim() || undefined, actor),
                )
              }}
            >
              Record decision
            </Button>
          </div>
        }
      >
        <TextArea label="Decision note (optional)" rows={3} value={extNote} onChange={(e) => setExtNote(e.target.value)} />
      </Modal>

      {/* Extension request modal */}
      <Modal
        open={extRequestOpen !== null}
        onClose={() => setExtRequestOpen(null)}
        title="Request deadline extension"
        description="Demo request routed to an authorised approver; nothing real is sent."
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setExtRequestOpen(null)}>Cancel</Button>
            <Button
              variant="primary"
              loading={busy}
              onClick={() => {
                if (!extRequestOpen || !extRequestDraft.newDeadline || !extRequestDraft.reason.trim()) {
                  toast.warning('Missing details', 'A new deadline and reason are required.')
                  return
                }
                const ref = extRequestOpen
                setExtRequestOpen(null)
                void runAction('Extension requested', () =>
                  enforcementService.requestDirectiveExtension(ref, { newDeadline: extRequestDraft.newDeadline, reason: extRequestDraft.reason.trim() }, actor),
                )
              }}
            >
              Submit request (demo)
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <TextInput
            label="New deadline"
            required
            type="date"
            value={extRequestDraft.newDeadline}
            onChange={(e) => setExtRequestDraft({ ...extRequestDraft, newDeadline: e.target.value })}
          />
          <TextArea
            label="Reason"
            required
            rows={3}
            value={extRequestDraft.reason}
            onChange={(e) => setExtRequestDraft({ ...extRequestDraft, reason: e.target.value })}
          />
        </div>
      </Modal>

      {/* Monitoring modal */}
      <Modal
        open={monitorFor !== null}
        onClose={() => setMonitorFor(null)}
        title="Add monitoring entry"
        description="Supervisory monitoring note — demo data."
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setMonitorFor(null)}>Cancel</Button>
            <Button
              variant="primary"
              loading={busy}
              onClick={() => {
                if (!monitorFor || !monitorDraft.note.trim()) {
                  toast.warning('Missing note', 'Enter the monitoring note.')
                  return
                }
                const ref = monitorFor
                setMonitorFor(null)
                void runAction('Monitoring entry added', () =>
                  enforcementService.monitorDirective(
                    ref,
                    monitorDraft.note.trim(),
                    monitorDraft.assessment as 'On Track' | 'Concerns' | 'Breach',
                    actor,
                  ),
                )
              }}
            >
              Save entry
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <TextArea
            label="Note"
            required
            rows={3}
            value={monitorDraft.note}
            onChange={(e) => setMonitorDraft({ ...monitorDraft, note: e.target.value })}
          />
          <Select
            label="Assessment"
            options={[
              { value: 'On Track', label: 'On Track' },
              { value: 'Concerns', label: 'Concerns' },
              { value: 'Breach', label: 'Breach — escalate' },
            ]}
            value={monitorDraft.assessment}
            onChange={(e) => setMonitorDraft({ ...monitorDraft, assessment: e.target.value })}
            help="Recording a breach escalates the directive (Spec §12.3 escalation state)."
          />
        </div>
      </Modal>

      {/* Closure modal */}
      <Modal
        open={closureFor !== null}
        onClose={() => setClosureFor(null)}
        title={closureFor?.closed ? 'Validate directive closure' : 'Reject directive closure'}
        description="Closure validation decision (Spec §12.3). Recorded in the prototype session only."
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setClosureFor(null)}>Cancel</Button>
            <Button
              variant={closureFor?.closed ? 'success' : 'danger'}
              loading={busy}
              onClick={() => {
                if (!closureFor) return
                if (!closureRationale.trim()) {
                  toast.warning('Rationale required', 'Record the rationale for the closure decision.')
                  return
                }
                const { ref, closed } = closureFor
                setClosureFor(null)
                void runAction(closed ? 'Directive closure validated' : 'Directive closure rejected', () =>
                  enforcementService.closeDirective(ref, closed, closureRationale.trim(), actor),
                )
              }}
            >
              Record decision
            </Button>
          </div>
        }
      >
        <TextArea
          label="Rationale"
          required
          rows={4}
          value={closureRationale}
          onChange={(e) => setClosureRationale(e.target.value)}
        />
      </Modal>

      {/* Standalone issue-directive modal */}
      <Modal
        open={issueOpen}
        onClose={() => setIssueOpen(false)}
        title="Issue demo directive"
        description="Standalone supervisory directive (no enforcement case required). Prototype session only — nothing real is issued."
        size="lg"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setIssueOpen(false)}>Cancel</Button>
            <Button
              variant="primary"
              iconLeft={<Megaphone className="h-3.5 w-3.5" />}
              loading={busy}
              onClick={() => {
                if (!issueDraft.institutionId || !issueDraft.title.trim() || !issueDraft.responseDeadline || !issueDraft.directiveText.trim()) {
                  toast.warning('Missing details', 'Institution, title, response deadline and directive text are required.')
                  return
                }
                setIssueOpen(false)
                void runAction('Directive issued', () =>
                  enforcementService.issueDirective(
                    {
                      institutionId: issueDraft.institutionId,
                      title: issueDraft.title.trim(),
                      type: issueDraft.type,
                      findingRefs: [],
                      capRefs: [],
                      citations: issueDraft.citations.split(',').map((x) => x.trim()).filter(Boolean),
                      responseDeadline: issueDraft.responseDeadline,
                      directiveText: issueDraft.directiveText.trim(),
                      requiredActions: issueDraft.actionLabel.trim()
                        ? [{ label: issueDraft.actionLabel.trim(), deadline: issueDraft.actionDeadline }]
                        : [],
                    },
                    actor,
                  ),
                )
              }}
            >
              Issue directive (demo)
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Select
            label="Institution"
            required
            placeholder="Select demo institution…"
            options={institutions.map((i) => ({ value: i.id, label: i.tradingName }))}
            value={issueDraft.institutionId}
            onChange={(e) => setIssueDraft({ ...issueDraft, institutionId: e.target.value })}
          />
          <TextInput
            label="Directive title"
            required
            value={issueDraft.title}
            onChange={(e) => setIssueDraft({ ...issueDraft, title: e.target.value })}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Type"
              options={DIRECTIVE_TYPES.map((t) => ({ value: t, label: t }))}
              value={issueDraft.type}
              onChange={(e) => setIssueDraft({ ...issueDraft, type: e.target.value as DirectiveType })}
            />
            <TextInput
              label="Response deadline"
              required
              type="date"
              value={issueDraft.responseDeadline}
              onChange={(e) => setIssueDraft({ ...issueDraft, responseDeadline: e.target.value })}
            />
          </div>
          <TextArea
            label="Directive text"
            required
            rows={4}
            value={issueDraft.directiveText}
            onChange={(e) => setIssueDraft({ ...issueDraft, directiveText: e.target.value })}
          />
          <TextInput
            label="Citations (comma-separated, optional)"
            placeholder="e.g. MBA/PRU/2024 §9.1"
            value={issueDraft.citations}
            onChange={(e) => setIssueDraft({ ...issueDraft, citations: e.target.value })}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextInput
              label="First required action (optional)"
              value={issueDraft.actionLabel}
              onChange={(e) => setIssueDraft({ ...issueDraft, actionLabel: e.target.value })}
            />
            <TextInput
              label="Action deadline"
              type="date"
              value={issueDraft.actionDeadline}
              onChange={(e) => setIssueDraft({ ...issueDraft, actionDeadline: e.target.value })}
            />
          </div>
        </div>
      </Modal>

      <Card className="mt-6 p-4">
        <p className="text-[10px] text-ink-secondary">
          Tip: enforcement case detail pages issue directives under a case after the authorised approval is
          recorded; this register manages their full §12.3 lifecycle (response, extension, monitoring, closure
          validation).
        </p>
      </Card>
    </div>
  )
}

function DrawerTerm({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <p className="text-[10px] font-semibold tracking-wide text-ink-tertiary uppercase">{label}</p>
      <div className="mt-0.5 text-xs text-ink">{children}</div>
    </div>
  )
}

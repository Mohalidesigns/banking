import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import type { ColumnDef } from '@tanstack/react-table'
import {
  CalendarClock,
  ClipboardCheck,
  Download,
  Gavel,
  ListTodo,
  ShieldAlert,
  TriangleAlert,
} from 'lucide-react'
import { DataTable } from '@/components/data-display/DataTable'
import { LoadingSkeleton } from '@/components/feedback/States'
import { toast } from '@/components/feedback/toastStore'
import { Select, TextArea, TextInput } from '@/components/forms/FormControls'
import { StatusBadge, type StatusTone } from '@/components/ui/Badges'
import { Button } from '@/components/ui/Button'
import { Drawer } from '@/components/ui/Drawer'
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { ProgressBar } from '@/components/ui/Progress'
import { StatCard } from '@/components/ui/StatCard'
import { can } from '@/config/roles'
import { useActor } from '@/hooks/useActor'
import { enforcementService } from '@/services/mock/MockEnforcementService'
import { institutionService } from '@/services/mock/MockInstitutionService'
import { remediationService } from '@/services/mock/MockRemediationService'
import { DemoPermissionError } from '@/services/contracts/errors'
import type { Institution } from '@/types/institution'
import type { CorrectiveActionDetail } from '@/types/finding'
import type { EnforcementCaseDetail } from '@/types/enforcement'
import { formatDate } from '@/utils/datetime'
import { exportCsv } from '@/utils/exportCsv'
import { cx } from '@/utils/cx'

/**
 * Corrective Action Plans register (Spec §12.3, Phase 5A) — the
 * SUPERVISORY-SIDE view over the EXISTING remediation-module data (Spec
 * §7.8). It never forks a parallel dataset: rows are `CorrectiveActionDetail`
 * records from `remediationService`, enriched with enforcement-case linkage
 * and the §12.3 deadline/escalation tracker and closure-validation queue.
 * The full milestone/validation workspace stays on Follow-Up & Remediation;
 * closure decisions here reuse the same role-gated
 * `remediationService.decideClosure` (close-remediation, regulator-only).
 * `?cap=CAP-…` deep-links open the detail drawer.
 */

const STATUS_TONES: Record<string, StatusTone> = {
  Open: 'planning',
  'In Progress': 'fieldwork',
  Overdue: 'overdue',
  Validated: 'active',
  Closed: 'closed',
}

const VALIDATION_TONES: Record<string, StatusTone> = {
  'Pending Validation': 'draft',
  'Under Validation': 'reporting',
  Validated: 'active',
  'Validation Failed': 'overdue',
}

const today = (): string => new Date().toISOString().slice(0, 10)

const isOverdue = (c: CorrectiveActionDetail): boolean =>
  !c.closure && c.dueDate < today() && c.progressPct < 100

export function CorrectiveActionPlansPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const actor = useActor()
  const canClose = can(actor.actorRole, 'close-remediation')

  const [caps, setCaps] = useState<CorrectiveActionDetail[] | null>(null)
  const [institutions, setInstitutions] = useState<Institution[]>([])
  const [cases, setCases] = useState<EnforcementCaseDetail[]>([])
  const [search, setSearch] = useState('')
  const [fInstitution, setFInstitution] = useState('')
  const [fStatus, setFStatus] = useState('')
  const [fValidation, setFValidation] = useState('')
  const [overdueOnly, setOverdueOnly] = useState(false)
  const [busy, setBusy] = useState(false)

  const capParam = searchParams.get('cap')
  const fCase = searchParams.get('case') ?? ''
  const [activeRef, setActiveRef] = useState<string | null>(capParam)
  const [closureFor, setClosureFor] = useState<{ ref: string; closed: boolean } | null>(null)
  const [closureRationale, setClosureRationale] = useState('')

  const load = useCallback(async () => {
    const [list, instPage, caseList] = await Promise.all([
      remediationService.list({}),
      institutionService.list({ page: 1, pageSize: 200 }),
      enforcementService.listCases({}),
    ])
    setCaps(list)
    setInstitutions(instPage.items)
    setCases(caseList)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    if (capParam) setActiveRef(capParam)
  }, [capParam])

  const instById = useMemo(() => new Map(institutions.map((i) => [i.id, i])), [institutions])
  /** CAP reference -> enforcement case managing it (inverse of case.capRefs). */
  const caseByCapRef = useMemo(() => {
    const map = new Map<string, EnforcementCaseDetail>()
    cases.forEach((kase) => kase.capRefs.forEach((ref) => map.set(ref, kase)))
    return map
  }, [cases])
  const active = useMemo(
    () => caps?.find((c) => c.reference === activeRef || c.id === activeRef) ?? null,
    [caps, activeRef],
  )

  const rows = useMemo(() => {
    if (!caps) return []
    const q = search.trim().toLowerCase()
    return caps
      .filter((c) => !fInstitution || c.institutionId === fInstitution)
      .filter((c) => !fStatus || c.status === fStatus)
      .filter((c) => !fValidation || c.validationStatus === fValidation)
      .filter((c) => !overdueOnly || isOverdue(c))
      .filter((c) => !fCase || caseByCapRef.get(c.reference)?.reference === fCase)
      .filter((c) => !q || `${c.reference} ${c.title} ${c.ownerName} ${c.findingRef ?? ''}`.toLowerCase().includes(q))
  }, [caps, search, fInstitution, fStatus, fValidation, overdueOnly, fCase, caseByCapRef])

  const stats = useMemo(() => {
    const all = caps ?? []
    return {
      total: all.length,
      overdue: all.filter(isOverdue).length,
      escalated: all.filter((c) => c.escalations.length > 0 && !c.closure).length,
      closureQueue: all.filter((c) => c.validationStatus === 'Validated' && !c.closure).length,
    }
  }, [caps])

  const runAction = async (label: string, fn: () => Promise<unknown>) => {
    setBusy(true)
    try {
      await fn()
      await load()
      setBusy(false) // release BEFORE toasting (4A lesson)
      toast.success('Demo action completed', `${label} — saved in prototype session.`)
    } catch (err) {
      setBusy(false)
      if (err instanceof DemoPermissionError) toast.error('Demo permission denied', err.message)
      else toast.error('Demo action failed', `${label} could not be completed in the prototype.`)
    }
  }

  const openDrawer = (ref: string | null) => {
    setActiveRef(ref)
    if (ref) setSearchParams({ cap: ref }, { replace: true })
    else setSearchParams({}, { replace: true })
  }

  const handleExport = () => {
    if (!can(actor.actorRole, 'export')) {
      toast.warning('Export not permitted', `The "${actor.actorRole}" demo role cannot export (Spec §19).`)
      return
    }
    exportCsv(
      'atheris-reg-caps-supervisory-demo.csv',
      ['CAP reference', 'Institution', 'Finding', 'Enforcement case', 'Plan', 'Status', 'Validation', 'Due', 'Progress %', 'Escalations'],
      rows.map((c) => [
        c.reference,
        instById.get(c.institutionId)?.tradingName ?? c.institutionId,
        c.findingRef ?? '—',
        caseByCapRef.get(c.reference)?.reference ?? '—',
        c.title,
        c.status,
        c.validationStatus,
        c.dueDate,
        c.progressPct,
        c.escalations.length,
      ]),
    )
    toast.success('Export ready', 'Prototype CSV downloaded — fictional demo data.')
  }

  const columns = useMemo<Array<ColumnDef<CorrectiveActionDetail, unknown>>>(
    () => [
      {
        accessorKey: 'reference',
        header: 'CAP ref',
        cell: ({ row }) => <span className="font-mono text-[11px] font-semibold text-primary">{row.original.reference}</span>,
      },
      {
        id: 'institution',
        accessorFn: (c) => instById.get(c.institutionId)?.tradingName ?? '',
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
        id: 'finding',
        accessorFn: (c) => c.findingRef ?? '',
        header: 'Finding',
        cell: ({ row }) =>
          row.original.findingRef ? (
            <span className="font-mono text-[10px] font-semibold text-ink-secondary">{row.original.findingRef}</span>
          ) : (
            <span className="text-[11px] text-ink-secondary">—</span>
          ),
      },
      {
        id: 'case',
        accessorFn: (c) => caseByCapRef.get(c.reference)?.reference ?? '',
        header: 'Enforcement case',
        cell: ({ row }) => {
          const kase = caseByCapRef.get(row.original.reference)
          return kase ? (
            <button
              type="button"
              className="cursor-pointer rounded-full bg-tint-blue px-2 py-0.5 font-mono text-[10px] font-semibold text-primary hover:underline"
              onClick={(ev) => {
                ev.stopPropagation()
                navigate(`/app/enforcement/${kase.id}`)
              }}
            >
              {kase.reference}
            </button>
          ) : (
            <span className="text-[11px] text-ink-secondary">—</span>
          )
        },
      },
      {
        accessorKey: 'title',
        header: 'Plan',
        cell: ({ row }) => <span className="line-clamp-2 max-w-64 text-[13px] text-ink">{row.original.title}</span>,
      },
      {
        accessorKey: 'dueDate',
        header: 'Deadline',
        cell: ({ row }) => {
          const overdue = isOverdue(row.original)
          return (
            <span className="flex items-center gap-1.5 text-xs">
              <span className={overdue ? 'font-semibold text-error' : 'text-ink-secondary'}>{formatDate(row.original.dueDate)}</span>
              {overdue && <StatusBadge status="Overdue" tone="overdue" />}
            </span>
          )
        },
      },
      {
        id: 'progress',
        accessorFn: (c) => c.progressPct,
        header: 'Progress',
        cell: ({ row }) => (
          <div className="w-24">
            <ProgressBar
              value={row.original.progressPct}
              showValue
              tone={row.original.progressPct >= 100 ? 'success' : row.original.status === 'Overdue' ? 'error' : 'primary'}
              label={`${row.original.reference} progress`}
            />
          </div>
        ),
      },
      {
        id: 'escalations',
        accessorFn: (c) => c.escalations.length,
        header: 'Escalations',
        cell: ({ row }) =>
          row.original.escalations.length > 0 ? (
            <span className="flex items-center gap-1 text-xs font-semibold text-warning">
              <TriangleAlert className="h-3.5 w-3.5" aria-hidden="true" />
              {row.original.escalations.length}
            </span>
          ) : (
            <span className="text-[11px] text-ink-secondary">—</span>
          ),
      },
      {
        accessorKey: 'validationStatus',
        header: 'Validation',
        cell: ({ row }) => <StatusBadge status={row.original.validationStatus} tone={VALIDATION_TONES[row.original.validationStatus]} />,
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.status} tone={STATUS_TONES[row.original.status]} />,
      },
    ],
    [instById, caseByCapRef, navigate],
  )

  return (
    <div>
      <PageHeader
        title="Corrective Action Plans"
        subtitle={
          <span className="flex flex-wrap items-center gap-x-2">
            <span>Supervisory-side CAP register with deadline &amp; escalation tracker and closure-validation queue (Spec §12.3)</span>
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
            <Button variant="outline" iconLeft={<ListTodo className="h-3.5 w-3.5" />} onClick={() => navigate('/app/remediation')}>
              Remediation workspace
            </Button>
          </>
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Active CAPs" value={stats.total} icon={ListTodo} tone="blue" footer="Same records as §7.8 remediation" />
        <StatCard
          label="Overdue plans"
          value={stats.overdue}
          icon={CalendarClock}
          tone={stats.overdue > 0 ? 'red' : 'green'}
          footer="Deadline & escalation tracker"
          onClick={() => setOverdueOnly(true)}
        />
        <StatCard label="Escalated (open)" value={stats.escalated} icon={TriangleAlert} tone="orange" footer="Escalated to leads or enforcement" />
        <StatCard label="Closure validation queue" value={stats.closureQueue} icon={ClipboardCheck} tone="purple" footer="Validated plans awaiting the closure decision" />
      </div>

      {caps === null ? (
        <LoadingSkeleton rows={6} className="rounded-xl border border-line bg-card" />
      ) : (
        <DataTable<CorrectiveActionDetail>
          columns={columns}
          data={rows}
          title="CAP register (supervisory view)"
          headerAction={<span className="text-xs text-ink-secondary">{rows.length} plans · demo data</span>}
          getRowId={(row) => row.id}
          onRowClick={(row) => openDrawer(row.reference)}
          onRetry={() => void load()}
          initialPageSize={10}
          emptyTitle="No corrective action plans match"
          emptyDescription="Adjust the filters — the demo dataset covers CAP-2026-002/003/005/007/008."
          toolbar={
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
              <TextInput
                aria-label="Search corrective action plans"
                placeholder="Search CAP reference, plan, owner or finding…"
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
                aria-label="Filter by status"
                placeholder="All statuses"
                options={['Open', 'In Progress', 'Overdue', 'Validated', 'Closed'].map((st) => ({ value: st, label: st }))}
                value={fStatus}
                onChange={(e) => setFStatus(e.target.value)}
              />
              <Select
                aria-label="Filter by enforcement case"
                placeholder="All cases"
                options={cases.map((k) => ({ value: k.reference, label: k.reference }))}
                value={fCase}
                onChange={(e) => {
                  const v = e.target.value
                  setSearchParams(v ? { case: v, ...(capParam ? { cap: capParam } : {}) } : (capParam ? { cap: capParam } : {}), { replace: true })
                }}
              />
              <Select
                aria-label="Filter by validation status"
                placeholder="All validation states"
                options={['Pending Validation', 'Under Validation', 'Validated', 'Validation Failed'].map((st) => ({ value: st, label: st }))}
                value={fValidation}
                onChange={(e) => setFValidation(e.target.value)}
              />
              <label className="flex items-center gap-2 text-xs text-ink-secondary">
                <input
                  type="checkbox"
                  className="h-4 w-4"
                  checked={overdueOnly}
                  onChange={(e) => setOverdueOnly(e.target.checked)}
                />
                Overdue only (escalation tracker)
              </label>
            </div>
          }
        />
      )}

      {/* Supervisory detail drawer */}
      <Drawer
        open={Boolean(active)}
        onClose={() => openDrawer(null)}
        title={active ? `${active.reference} — ${active.title}` : ''}
        width="560px"
      >
        {active && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={active.status} tone={STATUS_TONES[active.status]} />
              <StatusBadge status={active.validationStatus} tone={VALIDATION_TONES[active.validationStatus]} />
              {isOverdue(active) && <StatusBadge status="Overdue" tone="overdue" />}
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
              <DrawerTerm label="Owner">{active.ownerName}</DrawerTerm>
              <DrawerTerm label="Due date">{formatDate(active.dueDate)}</DrawerTerm>
              <DrawerTerm label="Finding">
                {active.findingRef ? (
                  <button
                    type="button"
                    className="cursor-pointer font-mono font-semibold text-primary hover:underline"
                    onClick={() => navigate(active.findingId ? `/app/findings/${active.findingId}` : `/app/findings?search=${encodeURIComponent(active.findingRef!)}`)}
                  >
                    {active.findingRef}
                  </button>
                ) : (
                  '—'
                )}
              </DrawerTerm>
              <DrawerTerm label="Enforcement case">
                {caseByCapRef.get(active.reference) ? (
                  <button
                    type="button"
                    className="cursor-pointer font-mono font-semibold text-primary hover:underline"
                    onClick={() => navigate(`/app/enforcement/${caseByCapRef.get(active.reference)!.id}`)}
                  >
                    {caseByCapRef.get(active.reference)!.reference}
                  </button>
                ) : (
                  '—'
                )}
              </DrawerTerm>
              <DrawerTerm label="Progress">{active.progressPct}%</DrawerTerm>
            </div>

            <ProgressBar
              value={active.progressPct}
              showValue
              tone={active.progressPct >= 100 ? 'success' : active.status === 'Overdue' ? 'error' : 'primary'}
              label={`${active.reference} progress`}
            />

            <section>
              <h4 className="mb-1 text-xs font-semibold text-ink">Agreed plan</h4>
              <p className="rounded-lg bg-page p-3 text-xs text-ink-secondary">{active.agreedPlan}</p>
            </section>

            <section>
              <h4 className="mb-2 text-xs font-semibold text-ink">Milestones</h4>
              <ul className="space-y-1.5">
                {active.milestones.map((m) => (
                  <li key={m.id} className="flex items-start justify-between gap-2 text-xs">
                    <span className={m.done ? 'text-ink-secondary line-through' : 'text-ink'}>{m.label}</span>
                    <span className={cx('shrink-0 text-[10px]', !m.done && m.targetDate < today() ? 'font-semibold text-error' : 'text-ink-secondary')}>
                      {formatDate(m.targetDate)}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-[10px] text-ink-secondary">
                Milestone ticking and validation live in the remediation workspace (Spec §7.8) — this register is
                the supervisory view.
              </p>
            </section>

            <section>
              <h4 className="mb-2 text-xs font-semibold text-ink">Escalation history (§12.3 tracker)</h4>
              {active.escalations.length === 0 ? (
                <p className="text-xs text-ink-secondary">No escalations recorded.</p>
              ) : (
                <ol className="space-y-2">
                  {[...active.escalations].reverse().map((e) => (
                    <li key={e.id} className="rounded-lg border border-line p-3">
                      <p className="text-[11px] font-semibold text-ink">{e.level}</p>
                      <p className="mt-0.5 text-[11px] text-ink-secondary">{e.note}</p>
                      <p className="mt-0.5 text-[10px] text-ink-tertiary">
                        {e.byName} · {formatDate(e.at)}
                      </p>
                    </li>
                  ))}
                </ol>
              )}
            </section>

            <section>
              <h4 className="mb-2 text-xs font-semibold text-ink">Extension requests</h4>
              {active.extensionRequests.length === 0 ? (
                <p className="text-xs text-ink-secondary">No extension requests.</p>
              ) : (
                <div className="space-y-2">
                  {active.extensionRequests.map((x) => (
                    <div key={x.id} className="rounded-lg border border-line p-3">
                      <div className="mb-1 flex flex-wrap items-center gap-2">
                        <StatusBadge status={x.status} tone={x.status === 'Approved' ? 'active' : x.status === 'Rejected' ? 'overdue' : 'planning'} />
                        <span className="text-[11px] text-ink">
                          {x.requestedByName} → {formatDate(x.newDueDate)}
                        </span>
                      </div>
                      <p className="text-[11px] text-ink-secondary">{x.reason}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section>
              <h4 className="mb-2 text-xs font-semibold text-ink">Closure validation (§12.3 queue)</h4>
              {active.closure ? (
                <div className={cx('rounded-lg border p-3', active.closure.decision === 'Closed' ? 'border-success/40' : 'border-error/40')}>
                  <StatusBadge status={active.closure.decision} tone={active.closure.decision === 'Closed' ? 'active' : 'overdue'} />
                  <p className="mt-1 text-[11px] text-ink-secondary">
                    {active.closure.decidedByName} ({active.closure.decidedByRoleLabel}) · {formatDate(active.closure.at)}
                  </p>
                  <p className="mt-1 text-xs text-ink">{active.closure.rationale}</p>
                </div>
              ) : canClose ? (
                <div className="space-y-2">
                  <p className="text-xs text-ink-secondary">
                    {active.validationStatus === 'Validated'
                      ? 'Remediation validated — take the closure decision (institution roles can never close).'
                      : 'Closure decisions are available once supervisory validation passes; you can also reject a premature closure request.'}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="success" size="sm" disabled={busy} onClick={() => { setClosureRationale(''); setClosureFor({ ref: active.id, closed: true }) }}>
                      Approve closure
                    </Button>
                    <Button variant="danger" size="sm" disabled={busy} onClick={() => { setClosureRationale(''); setClosureFor({ ref: active.id, closed: false }) }}>
                      Reject closure
                    </Button>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-ink-secondary">
                  Closure decisions are reserved for regulator roles holding close-remediation (Spec §7.8 hard
                  rule).
                </p>
              )}
            </section>

            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" iconLeft={<ListTodo className="h-3.5 w-3.5" />} onClick={() => navigate('/app/remediation')}>
                Open remediation workspace
              </Button>
              {caseByCapRef.get(active.reference) && (
                <Button variant="outline" size="sm" iconLeft={<Gavel className="h-3.5 w-3.5" />} onClick={() => navigate(`/app/enforcement/${caseByCapRef.get(active.reference)!.id}`)}>
                  Open enforcement case
                </Button>
              )}
            </div>

            <p className="rounded-lg bg-tint-yellow p-3 text-[10px] text-ink-secondary">
              <ShieldAlert className="mr-1 inline h-3 w-3 text-warning" aria-hidden="true" />
              Prototype honesty: the same demo CAP records power this register and the Follow-Up &amp; Remediation
              workspace — nothing is duplicated and nothing real is enforced.
            </p>
          </div>
        )}
      </Drawer>

      {/* Closure decision modal */}
      <Modal
        open={closureFor !== null}
        onClose={() => setClosureFor(null)}
        title={closureFor?.closed ? 'Approve CAP closure' : 'Reject CAP closure'}
        description="Closure decision over the shared remediation record (Spec §7.8/§12.3). Recorded in the prototype session only."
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
                void runAction(closed ? 'CAP closure approved' : 'CAP closure rejected', () =>
                  remediationService.decideClosure(ref, closed, closureRationale.trim(), actor),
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

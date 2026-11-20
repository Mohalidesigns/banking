import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import type { ColumnDef } from '@tanstack/react-table'
import {
  BadgeCheck,
  Ban,
  Coins,
  Download,
  Plus,
  Scale,
  ShieldAlert,
} from 'lucide-react'
import { DataTable } from '@/components/data-display/DataTable'
import { LoadingSkeleton } from '@/components/feedback/States'
import { toast } from '@/components/feedback/toastStore'
import { Select, TextArea, TextInput } from '@/components/forms/FormControls'
import { RiskBadge, StatusBadge, type StatusTone } from '@/components/ui/Badges'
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
import type { RiskRating } from '@/types/common'
import type { EnforcementCaseDetail, SanctionPenalty, SanctionType } from '@/types/enforcement'
import { formatDate } from '@/utils/datetime'
import { exportCsv } from '@/utils/exportCsv'

/**
 * Sanctions & Penalties register (Spec §12.3, Phase 5A). Full lifecycle:
 * proposed → legal review → authorised approval → imposed → appeal / lifted /
 * closed. HARD RULE (Spec §12.2): a proposal is never presented as an
 * authorised enforcement decision — only roles holding `approve-enforcement`
 * can approve or impose, and the UI labels proposals accordingly.
 * `?reference=SAN-…` deep-links open the detail drawer.
 */

const STATUS_TONES: Record<string, StatusTone> = {
  Proposed: 'draft',
  'Under Legal Review': 'reporting',
  Approved: 'planning',
  Imposed: 'overdue',
  'Under Appeal': 'fieldwork',
  Settled: 'active',
  Lifted: 'active',
  Closed: 'closed',
}

const SANCTION_TYPES: SanctionType[] = [
  'Monetary Penalty',
  'Licence Suspension',
  'Licence Revocation',
  'Restriction of Activities',
  'Management Disqualification',
  'Public Reprimand',
]

const SEVERITIES: RiskRating[] = ['Critical', 'High', 'Medium', 'Low']

const PENDING_STATES = ['Proposed', 'Under Legal Review', 'Approved']

export function SanctionsPenaltiesPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const actor = useActor()
  const canManage = can(actor.actorRole, 'manage-enforcement')
  const canReview = can(actor.actorRole, 'review-enforcement')
  const canApprove = can(actor.actorRole, 'approve-enforcement')
  const canRespond = can(actor.actorRole, 'respond-enforcement')

  const [sanctions, setSanctions] = useState<SanctionPenalty[] | null>(null)
  const [institutions, setInstitutions] = useState<Institution[]>([])
  const [cases, setCases] = useState<EnforcementCaseDetail[]>([])
  const [search, setSearch] = useState('')
  const [fInstitution, setFInstitution] = useState('')
  const [fType, setFType] = useState('')
  const [fStatus, setFStatus] = useState('')
  const [busy, setBusy] = useState(false)

  const referenceParam = searchParams.get('reference')
  const [activeRef, setActiveRef] = useState<string | null>(referenceParam)

  // Propose modal
  const [proposeOpen, setProposeOpen] = useState(false)
  const [proposeDraft, setProposeDraft] = useState({
    institutionId: '',
    caseRef: '',
    type: 'Monetary Penalty' as SanctionType,
    severity: 'High' as RiskRating,
    amountMM: '',
    citations: '',
    summary: '',
    deadline: '',
  })
  // Review modal
  const [reviewFor, setReviewFor] = useState<{ ref: string; decision: 'Cleared' | 'Approved' | 'Rejected' } | null>(null)
  const [reviewComment, setReviewComment] = useState('')
  // Appeal modal
  const [appealFor, setAppealFor] = useState<string | null>(null)
  const [appealNote, setAppealNote] = useState('')
  // Lift modal
  const [liftFor, setLiftFor] = useState<string | null>(null)
  const [liftRationale, setLiftRationale] = useState('')

  const load = useCallback(async () => {
    const [list, instPage, caseList] = await Promise.all([
      enforcementService.listSanctions({}),
      institutionService.list({ page: 1, pageSize: 200 }),
      enforcementService.listCases({}),
    ])
    setSanctions(list)
    setInstitutions(instPage.items)
    setCases(caseList)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    if (referenceParam) setActiveRef(referenceParam)
  }, [referenceParam])

  const instById = useMemo(() => new Map(institutions.map((i) => [i.id, i])), [institutions])
  const caseByRef = useMemo(() => new Map(cases.map((c) => [c.reference, c])), [cases])
  const active = useMemo(
    () => sanctions?.find((s) => s.reference === activeRef || s.id === activeRef) ?? null,
    [sanctions, activeRef],
  )

  const rows = useMemo(() => {
    if (!sanctions) return []
    const q = search.trim().toLowerCase()
    return sanctions
      .filter((s) => !fInstitution || s.institutionId === fInstitution)
      .filter((s) => !fType || s.type === fType)
      .filter((s) => !fStatus || s.status === fStatus)
      .filter((s) => !q || `${s.reference} ${s.type} ${s.summary} ${s.officerName}`.toLowerCase().includes(q))
  }, [sanctions, search, fInstitution, fType, fStatus])

  const stats = useMemo(() => {
    const all = sanctions ?? []
    return {
      total: all.length,
      imposed: all.filter((s) => s.status === 'Imposed' || s.status === 'Under Appeal').length,
      pending: all.filter((s) => PENDING_STATES.includes(s.status)).length,
      monetary: all
        .filter((s) => s.amountMM && (s.status === 'Imposed' || s.status === 'Approved'))
        .reduce((sum, s) => sum + Number(s.amountMM), 0),
    }
  }, [sanctions])

  const runAction = async (label: string, fn: () => Promise<unknown>) => {
    setBusy(true)
    try {
      await fn()
      await load()
      setBusy(false) // release BEFORE toasting (4A lesson)
      toast.success('Demo action completed', `${label} — saved in prototype session. Nothing real is enforced.`)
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
      'atheris-reg-sanctions-demo.csv',
      ['Sanction', 'Institution', 'Case', 'Type', 'Severity', 'Amount (MRD m, demo)', 'Status', 'Proposed', 'Imposed'],
      rows.map((s) => [
        s.reference,
        instById.get(s.institutionId)?.tradingName ?? s.institutionId,
        s.caseRef ?? '—',
        s.type,
        s.severity,
        s.amountMM ?? '—',
        s.status,
        s.proposedDate,
        s.imposedDate ?? '—',
      ]),
    )
    toast.success('Export ready', 'Prototype CSV downloaded — fictional demo data.')
  }

  const columns = useMemo<Array<ColumnDef<SanctionPenalty, unknown>>>(
    () => [
      {
        accessorKey: 'reference',
        header: 'Sanction',
        cell: ({ row }) => <span className="font-mono text-[11px] font-semibold text-primary">{row.original.reference}</span>,
      },
      {
        id: 'institution',
        accessorFn: (s) => instById.get(s.institutionId)?.tradingName ?? '',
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
        id: 'case',
        accessorFn: (s) => s.caseRef ?? '',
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
        accessorKey: 'type',
        header: 'Type',
        cell: ({ row }) => <span className="text-xs text-ink">{row.original.type}</span>,
      },
      {
        accessorKey: 'severity',
        header: 'Severity',
        cell: ({ row }) => <RiskBadge rating={row.original.severity} />,
      },
      {
        id: 'amount',
        accessorFn: (s) => (s.amountMM ? Number(s.amountMM) : 0),
        header: 'Amount',
        cell: ({ row }) =>
          row.original.amountMM ? (
            <span className="text-xs text-ink">
              MRD {row.original.amountMM} m <span className="text-[9px] text-ink-tertiary">(demo)</span>
            </span>
          ) : (
            <span className="text-[11px] text-ink-secondary">Non-monetary</span>
          ),
      },
      {
        accessorKey: 'proposedDate',
        header: 'Proposed',
        cell: ({ row }) => <span className="text-xs text-ink-secondary">{formatDate(row.original.proposedDate)}</span>,
      },
      {
        id: 'imposedDate',
        accessorFn: (s) => s.imposedDate ?? '',
        header: 'Imposed',
        cell: ({ row }) =>
          row.original.imposedDate ? (
            <span className="text-xs text-ink-secondary">{formatDate(row.original.imposedDate)}</span>
          ) : (
            <span className="text-[11px] text-ink-secondary">—</span>
          ),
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
        title="Sanctions & Penalties"
        subtitle={
          <span className="flex flex-wrap items-center gap-x-2">
            <span>Penalty and sanction register with the full propose → review → approve → impose lifecycle (Spec §12.3)</span>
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
              <Button variant="primary" iconLeft={<Plus className="h-3.5 w-3.5" />} onClick={() => setProposeOpen(true)}>
                Propose sanction
              </Button>
            ) : (
              <span className="rounded-lg border border-line bg-page px-3 py-1.5 text-[11px] text-ink-secondary">
                Proposing sanctions requires the manage-enforcement demo permission
              </span>
            )}
          </>
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Sanction records" value={stats.total} icon={Ban} tone="blue" footer="Demo dataset" />
        <StatCard label="Imposed / under appeal" value={stats.imposed} icon={ShieldAlert} tone="red" footer="Authorised decisions only" />
        <StatCard label="Awaiting decision" value={stats.pending} icon={Scale} tone="orange" footer="Proposed, legal review or approved" />
        <StatCard
          label="Monetary value (imposed/approved)"
          value={`${stats.monetary.toFixed(1)} m`}
          icon={Coins}
          tone="purple"
          footer="MRD millions — demo figures, illustrative only"
        />
      </div>

      {sanctions === null ? (
        <LoadingSkeleton rows={6} className="rounded-xl border border-line bg-card" />
      ) : (
        <DataTable<SanctionPenalty>
          columns={columns}
          data={rows}
          title="Penalty / sanction register"
          headerAction={<span className="text-xs text-ink-secondary">{rows.length} sanctions · demo data</span>}
          getRowId={(row) => row.id}
          onRowClick={(row) => openDrawer(row.reference)}
          onRetry={() => void load()}
          initialPageSize={10}
          emptyTitle="No sanctions match"
          emptyDescription="Adjust the filters — the demo dataset covers SAN-2026-001 (Vanguard licence suspension, imposed) and SAN-2026-002 (Meridian monetary penalty, proposal only)."
          emptyAction={canManage ? { label: 'Propose sanction', onClick: () => setProposeOpen(true) } : undefined}
          toolbar={
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <TextInput
                aria-label="Search sanctions"
                placeholder="Search reference, type, summary or officer…"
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
                aria-label="Filter by sanction type"
                placeholder="All types"
                options={SANCTION_TYPES.map((t) => ({ value: t, label: t }))}
                value={fType}
                onChange={(e) => setFType(e.target.value)}
              />
              <Select
                aria-label="Filter by status"
                placeholder="All statuses"
                options={['Proposed', 'Under Legal Review', 'Approved', 'Imposed', 'Under Appeal', 'Settled', 'Lifted', 'Closed'].map((st) => ({ value: st, label: st }))}
                value={fStatus}
                onChange={(e) => setFStatus(e.target.value)}
              />
            </div>
          }
        />
      )}

      {/* Detail drawer */}
      <Drawer
        open={Boolean(active)}
        onClose={() => openDrawer(null)}
        title={active ? `${active.reference} — ${active.type}` : ''}
        width="560px"
      >
        {active && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={active.status} tone={STATUS_TONES[active.status] ?? 'draft'} />
              <RiskBadge rating={active.severity} />
              {PENDING_STATES.includes(active.status) && (
                <span className="rounded-full bg-tint-yellow px-2.5 py-1 text-[10px] font-semibold text-warning">
                  Proposal — not an authorised decision
                </span>
              )}
            </div>

            <p className="rounded-lg bg-page p-3 text-xs text-ink-secondary">{active.summary}</p>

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
              <DrawerTerm label="Responsible officer">{active.officerName}</DrawerTerm>
              <DrawerTerm label="Authorised decision-maker">{active.decidedByName ?? 'Not yet decided'}</DrawerTerm>
              <DrawerTerm label="Proposed">{formatDate(active.proposedDate)}</DrawerTerm>
              <DrawerTerm label="Imposed">{active.imposedDate ? formatDate(active.imposedDate) : '—'}</DrawerTerm>
              {active.amountMM && <DrawerTerm label="Amount">MRD {active.amountMM} m (demo figure)</DrawerTerm>}
              {active.deadline && <DrawerTerm label="Review/appeal deadline">{formatDate(active.deadline)}</DrawerTerm>}
              <DrawerTerm label="Legal basis">{active.citations.length > 0 ? active.citations.join(', ') : '—'}</DrawerTerm>
            </div>

            {/* Workflow actions */}
            <Card className="space-y-2 p-4">
              <h4 className="text-xs font-semibold text-ink">Workflow (demo)</h4>
              {active.status === 'Proposed' || active.status === 'Under Legal Review' ? (
                <div className="flex flex-wrap gap-2">
                  {canReview && (
                    <Button variant="outline" size="sm" disabled={busy} onClick={() => { setReviewComment(''); setReviewFor({ ref: active.reference, decision: 'Cleared' }) }}>
                      Clear legal review
                    </Button>
                  )}
                  {canApprove && (
                    <>
                      <Button
                        variant="success"
                        size="sm"
                        iconLeft={<BadgeCheck className="h-3.5 w-3.5" />}
                        disabled={busy || active.status !== 'Under Legal Review'}
                        onClick={() => { setReviewComment(''); setReviewFor({ ref: active.reference, decision: 'Approved' }) }}
                      >
                        Authorise sanction
                      </Button>
                      <Button variant="danger" size="sm" disabled={busy} onClick={() => { setReviewComment(''); setReviewFor({ ref: active.reference, decision: 'Rejected' }) }}>
                        Reject proposal
                      </Button>
                    </>
                  )}
                  {active.status === 'Proposed' && canApprove && (
                    <p className="w-full text-[10px] text-ink-secondary">
                      Authorised approval becomes available once legal review has cleared the proposal.
                    </p>
                  )}
                </div>
              ) : active.status === 'Approved' ? (
                canApprove ? (
                  <Button
                    variant="danger"
                    size="sm"
                    iconLeft={<ShieldAlert className="h-3.5 w-3.5" />}
                    disabled={busy}
                    onClick={() => void runAction(`Sanction ${active.reference} imposed`, () => enforcementService.imposeSanction(active.reference, actor))}
                  >
                    Impose sanction (demo)
                  </Button>
                ) : (
                  <p className="text-xs text-ink-secondary">Approved — awaiting imposition by an authorised approver.</p>
                )
              ) : active.status === 'Imposed' ? (
                <div className="flex flex-wrap gap-2">
                  {canRespond && (
                    <Button variant="outline" size="sm" disabled={busy} onClick={() => { setAppealNote(''); setAppealFor(active.reference) }}>
                      Record appeal (institution)
                    </Button>
                  )}
                  {canApprove && (
                    <Button variant="success" size="sm" disabled={busy} onClick={() => { setLiftRationale(''); setLiftFor(active.reference) }}>
                      Lift sanction
                    </Button>
                  )}
                </div>
              ) : active.status === 'Under Appeal' ? (
                canApprove ? (
                  <Button variant="success" size="sm" disabled={busy} onClick={() => { setLiftRationale(''); setLiftFor(active.reference) }}>
                    Resolve appeal — lift sanction
                  </Button>
                ) : (
                  <p className="text-xs text-ink-secondary">Under appeal — awaiting an authorised decision.</p>
                )
              ) : (
                <p className="text-xs text-ink-secondary">No workflow actions available in the {active.status} state.</p>
              )}
              {!canManage && !canReview && !canApprove && !canRespond && (
                <p className="text-[10px] text-ink-secondary">
                  Your demo role has read-only access to sanction workflows (Spec §19).
                </p>
              )}
            </Card>

            <section>
              <h4 className="mb-2 text-xs font-semibold text-ink">Reviews & approvals</h4>
              {active.reviews.length === 0 ? (
                <p className="text-xs text-ink-secondary">No review events recorded.</p>
              ) : (
                <ol className="space-y-2">
                  {[...active.reviews].reverse().map((r) => (
                    <li key={r.id} className="rounded-lg border border-line p-3">
                      <div className="mb-1 flex flex-wrap items-center gap-2">
                        <StatusBadge
                          status={r.decision}
                          tone={r.decision === 'Approved' || r.decision === 'Cleared' ? 'active' : r.decision === 'Rejected' ? 'overdue' : 'planning'}
                        />
                        <span className="text-[11px] font-semibold text-ink">{r.stage}</span>
                        <span className="text-[10px] text-ink-secondary">{formatDate(r.at)}</span>
                      </div>
                      <p className="text-[11px] text-ink-secondary">
                        {r.actorName} — {r.actorRoleLabel}
                      </p>
                      {r.comment && <p className="mt-1 text-xs text-ink">{r.comment}</p>}
                    </li>
                  ))}
                </ol>
              )}
            </section>

            {active.closure && (
              <section>
                <h4 className="mb-2 text-xs font-semibold text-ink">Closure</h4>
                <div className="rounded-lg border border-success/40 p-3">
                  <StatusBadge status={active.closure.decision} tone="active" />
                  <p className="mt-1 text-[11px] text-ink-secondary">
                    {active.closure.decidedByName} ({active.closure.decidedByRoleLabel}) · {formatDate(active.closure.at)}
                  </p>
                  <p className="mt-1 text-xs text-ink">{active.closure.rationale}</p>
                </div>
              </section>
            )}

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
              Prototype honesty: sanctions in this register are fictional demo records — nothing real is imposed,
              appealed or lifted, and monetary figures are illustrative only.
            </p>
          </div>
        )}
      </Drawer>

      {/* Propose modal */}
      <Modal
        open={proposeOpen}
        onClose={() => setProposeOpen(false)}
        title="Propose sanction (demo)"
        description="A proposal is never an authorised enforcement decision — it must clear legal review and authorised approval before imposition (Spec §12.2)."
        size="lg"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setProposeOpen(false)}>Cancel</Button>
            <Button
              variant="primary"
              loading={busy}
              onClick={() => {
                if (!proposeDraft.institutionId || !proposeDraft.summary.trim()) {
                  toast.warning('Missing details', 'Institution and summary are required.')
                  return
                }
                if (proposeDraft.type === 'Monetary Penalty' && !proposeDraft.amountMM.trim()) {
                  toast.warning('Missing amount', 'A monetary penalty needs a demo amount (MRD millions).')
                  return
                }
                setProposeOpen(false)
                void runAction('Sanction proposed', () =>
                  enforcementService.proposeSanction(
                    {
                      institutionId: proposeDraft.institutionId,
                      caseRef: proposeDraft.caseRef || undefined,
                      type: proposeDraft.type,
                      severity: proposeDraft.severity,
                      amountMM: proposeDraft.type === 'Monetary Penalty' ? proposeDraft.amountMM.trim() : undefined,
                      citations: proposeDraft.citations.split(',').map((x) => x.trim()).filter(Boolean),
                      summary: proposeDraft.summary.trim(),
                      deadline: proposeDraft.deadline || undefined,
                    },
                    actor,
                  ),
                )
              }}
            >
              Submit proposal (demo)
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Institution"
              required
              placeholder="Select demo institution…"
              options={institutions.map((i) => ({ value: i.id, label: i.tradingName }))}
              value={proposeDraft.institutionId}
              onChange={(e) => setProposeDraft({ ...proposeDraft, institutionId: e.target.value })}
            />
            <Select
              label="Enforcement case (optional)"
              placeholder="No case link"
              options={cases.map((c) => ({ value: c.reference, label: `${c.reference} — ${c.title}` }))}
              value={proposeDraft.caseRef}
              onChange={(e) => setProposeDraft({ ...proposeDraft, caseRef: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Select
              label="Sanction type"
              options={SANCTION_TYPES.map((t) => ({ value: t, label: t }))}
              value={proposeDraft.type}
              onChange={(e) => setProposeDraft({ ...proposeDraft, type: e.target.value as SanctionType })}
            />
            <Select
              label="Severity"
              options={SEVERITIES.map((sv) => ({ value: sv, label: sv }))}
              value={proposeDraft.severity}
              onChange={(e) => setProposeDraft({ ...proposeDraft, severity: e.target.value as RiskRating })}
            />
            <TextInput
              label="Amount (MRD millions)"
              type="number"
              min="0"
              step="0.1"
              placeholder="e.g. 250.0"
              value={proposeDraft.amountMM}
              onChange={(e) => setProposeDraft({ ...proposeDraft, amountMM: e.target.value })}
              help={proposeDraft.type === 'Monetary Penalty' ? 'Decimal string, demo currency.' : 'Only applies to monetary penalties.'}
            />
          </div>
          <TextInput
            label="Legal basis citations (comma-separated)"
            placeholder="e.g. MBA/AML/2023 §6.3"
            value={proposeDraft.citations}
            onChange={(e) => setProposeDraft({ ...proposeDraft, citations: e.target.value })}
          />
          <TextArea
            label="Summary"
            required
            rows={3}
            placeholder="What is proposed and why? (demo text)"
            value={proposeDraft.summary}
            onChange={(e) => setProposeDraft({ ...proposeDraft, summary: e.target.value })}
          />
          <TextInput
            label="Review/appeal deadline (optional)"
            type="date"
            value={proposeDraft.deadline}
            onChange={(e) => setProposeDraft({ ...proposeDraft, deadline: e.target.value })}
          />
        </div>
      </Modal>

      {/* Review modal */}
      <Modal
        open={reviewFor !== null}
        onClose={() => setReviewFor(null)}
        title={
          reviewFor?.decision === 'Cleared'
            ? 'Clear legal review'
            : reviewFor?.decision === 'Approved'
              ? 'Authorise sanction'
              : 'Reject sanction proposal'
        }
        description="Demo workflow event recorded with your demo role identity."
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setReviewFor(null)}>Cancel</Button>
            <Button
              variant={reviewFor?.decision === 'Rejected' ? 'danger' : reviewFor?.decision === 'Approved' ? 'success' : 'primary'}
              loading={busy}
              onClick={() => {
                if (!reviewFor) return
                const { ref, decision } = reviewFor
                setReviewFor(null)
                void runAction(`Sanction review — ${decision}`, () =>
                  enforcementService.reviewSanction(ref, decision, reviewComment.trim() || undefined, actor),
                )
              }}
            >
              Record decision
            </Button>
          </div>
        }
      >
        <TextArea
          label="Comment"
          rows={3}
          placeholder="Optional comment recorded with the review event…"
          value={reviewComment}
          onChange={(e) => setReviewComment(e.target.value)}
        />
      </Modal>

      {/* Appeal modal */}
      <Modal
        open={appealFor !== null}
        onClose={() => setAppealFor(null)}
        title="Record appeal (demo)"
        description="Institution-side appeal recorded in the prototype session; nothing real is filed."
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setAppealFor(null)}>Cancel</Button>
            <Button
              variant="primary"
              loading={busy}
              onClick={() => {
                if (!appealFor || !appealNote.trim()) {
                  toast.warning('Missing grounds', 'Enter the appeal grounds.')
                  return
                }
                const ref = appealFor
                setAppealFor(null)
                void runAction('Appeal recorded', () => enforcementService.recordSanctionAppeal(ref, appealNote.trim(), actor))
              }}
            >
              Record appeal
            </Button>
          </div>
        }
      >
        <TextArea
          label="Appeal grounds"
          required
          rows={4}
          value={appealNote}
          onChange={(e) => setAppealNote(e.target.value)}
        />
      </Modal>

      {/* Lift modal */}
      <Modal
        open={liftFor !== null}
        onClose={() => setLiftFor(null)}
        title="Lift sanction"
        description="Authorised decision (approve-enforcement). Recorded in the prototype session only."
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setLiftFor(null)}>Cancel</Button>
            <Button
              variant="success"
              loading={busy}
              onClick={() => {
                if (!liftFor || !liftRationale.trim()) {
                  toast.warning('Rationale required', 'Record the rationale for lifting the sanction.')
                  return
                }
                const ref = liftFor
                setLiftFor(null)
                void runAction('Sanction lifted', () => enforcementService.liftSanction(ref, liftRationale.trim(), actor))
              }}
            >
              Lift sanction (demo)
            </Button>
          </div>
        }
      >
        <TextArea
          label="Rationale"
          required
          rows={4}
          value={liftRationale}
          onChange={(e) => setLiftRationale(e.target.value)}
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

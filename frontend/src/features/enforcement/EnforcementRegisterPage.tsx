import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import type { ColumnDef } from '@tanstack/react-table'
import {
  CalendarClock,
  ClipboardCheck,
  Download,
  FolderSearch,
  Gavel,
  Lock,
  Plus,
  Scale,
  Search,
} from 'lucide-react'
import { DataTable } from '@/components/data-display/DataTable'
import { LoadingSkeleton } from '@/components/feedback/States'
import { toast } from '@/components/feedback/toastStore'
import { Checkbox, Select, TextArea, TextInput } from '@/components/forms/FormControls'
import { RiskBadge, StatusBadge, type StatusTone } from '@/components/ui/Badges'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { StatCard } from '@/components/ui/StatCard'
import { can } from '@/config/roles'
import { useActor } from '@/hooks/useActor'
import { enforcementService } from '@/services/mock/MockEnforcementService'
import { evidenceService } from '@/services/mock/MockEvidenceService'
import { findingService } from '@/services/mock/MockFindingService'
import { institutionService } from '@/services/mock/MockInstitutionService'
import { DemoPermissionError } from '@/services/contracts/errors'
import type { Institution } from '@/types/institution'
import type { EvidenceItem } from '@/types/examination'
import type { FindingDetail } from '@/types/finding'
import type { EnforcementCaseDetail, EnforcementMeasureType } from '@/types/enforcement'
import { ENFORCEMENT_MEASURE_TYPES } from '@/types/enforcement'
import type { RiskRating } from '@/types/common'
import { formatDate } from '@/utils/datetime'
import { exportCsv } from '@/utils/exportCsv'
import { cx } from '@/utils/cx'

/**
 * Enforcement Register (Spec §12.1, Phase 5A). Columns per spec: case
 * reference, institution, related findings, measure type, severity,
 * responsible officer, date opened, response deadline, current status.
 * Filters: institution, measure type, status, severity, date, officer.
 * The "Open case" wizard implements §12.2 steps 1–5 as a demo form and
 * routes the new case into legal/policy review (steps 6–7); issuing the
 * directive (step 8) and tracking response/corrective action (step 9)
 * happen on the case detail page. A system recommendation is never
 * presented as a legally authorised enforcement decision.
 */

const STATUS_TONES: Record<string, StatusTone> = {
  Open: 'fieldwork',
  'Under Investigation': 'reporting',
  'Sanction Imposed': 'overdue',
  Closed: 'closed',
}

const SEVERITIES: RiskRating[] = ['Critical', 'High', 'Medium', 'Low']

const today = (): string => new Date().toISOString().slice(0, 10)

interface WizardDraft {
  institutionId: string
  title: string
  findingRefs: string[]
  measureType: EnforcementMeasureType
  severity: RiskRating
  basisCitation: string
  basisDescription: string
  evidenceRefs: string[]
  proposedAction: string
  responseDeadline: string
  summary: string
}

const emptyDraft = (): WizardDraft => ({
  institutionId: '',
  title: '',
  findingRefs: [],
  measureType: 'Corrective Directive',
  severity: 'High',
  basisCitation: '',
  basisDescription: '',
  evidenceRefs: [],
  proposedAction: '',
  responseDeadline: '',
  summary: '',
})

const WIZARD_STEPS = [
  'Select institution',
  'Link finding(s)/breach(es)',
  'Select measure type',
  'Record basis & evidence',
  'Draft proposed action',
  'Route for review',
]

export function EnforcementRegisterPage() {
  const navigate = useNavigate()
  const actor = useActor()
  const canManage = can(actor.actorRole, 'manage-enforcement')

  const [cases, setCases] = useState<EnforcementCaseDetail[] | null>(null)
  const [institutions, setInstitutions] = useState<Institution[]>([])
  const [findings, setFindings] = useState<FindingDetail[]>([])
  const [evidence, setEvidence] = useState<EvidenceItem[]>([])
  const [loadError, setLoadError] = useState(false)

  // Filters (§12.1)
  const [search, setSearch] = useState('')
  const [fInstitution, setFInstitution] = useState('')
  const [fMeasure, setFMeasure] = useState('')
  const [fStatus, setFStatus] = useState('')
  const [fSeverity, setFSeverity] = useState('')
  const [fOfficer, setFOfficer] = useState('')
  const [fFrom, setFFrom] = useState('')
  const [fTo, setFTo] = useState('')

  // Case creation wizard (§12.2 steps 1–7)
  const [wizardOpen, setWizardOpen] = useState(false)
  const [wizardStep, setWizardStep] = useState(0)
  const [draft, setDraft] = useState<WizardDraft>(emptyDraft)
  const [wizardError, setWizardError] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    try {
      const [list, instPage, findingList, evidenceList] = await Promise.all([
        enforcementService.listCases({}),
        institutionService.list({ page: 1, pageSize: 200 }),
        findingService.list({}),
        evidenceService.list({}),
      ])
      setCases(list)
      setInstitutions(instPage.items)
      setFindings(findingList)
      setEvidence(evidenceList)
      setLoadError(false)
    } catch {
      setLoadError(true)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const instById = useMemo(() => new Map(institutions.map((i) => [i.id, i])), [institutions])
  const findingByRef = useMemo(() => new Map(findings.map((f) => [f.reference, f])), [findings])
  const officers = useMemo(
    () => Array.from(new Set((cases ?? []).map((c) => c.officerName))).sort(),
    [cases],
  )

  const rows = useMemo(() => {
    if (!cases) return []
    const s = search.trim().toLowerCase()
    return cases
      .filter((c) => !fInstitution || c.institutionId === fInstitution)
      .filter((c) => !fMeasure || c.measureType === fMeasure)
      .filter((c) => !fStatus || c.status === fStatus)
      .filter((c) => !fSeverity || c.severity === fSeverity)
      .filter((c) => !fOfficer || c.officerName === fOfficer)
      .filter((c) => !fFrom || c.openedDate >= fFrom)
      .filter((c) => !fTo || c.openedDate <= fTo)
      .filter((c) => !s || `${c.reference} ${c.title} ${c.officerName} ${c.summary}`.toLowerCase().includes(s))
  }, [cases, search, fInstitution, fMeasure, fStatus, fSeverity, fOfficer, fFrom, fTo])

  const stats = useMemo(() => {
    const all = cases ?? []
    return {
      active: all.filter((c) => c.status !== 'Closed').length,
      investigation: all.filter((c) => c.status === 'Under Investigation').length,
      overdueResponse: all.filter(
        (c) => c.status !== 'Closed' && c.responseDeadline && c.responseDeadline < today(),
      ).length,
      closureReview: all.filter((c) => c.stage === 'Closure Review').length,
    }
  }, [cases])

  const handleExport = () => {
    if (!can(actor.actorRole, 'export')) {
      toast.warning('Export not permitted', `The "${actor.actorRole}" demo role cannot export (Spec §19).`)
      return
    }
    exportCsv(
      'atheris-reg-enforcement-demo.csv',
      ['Case reference', 'Institution', 'Related findings', 'Measure type', 'Severity', 'Responsible officer', 'Date opened', 'Response deadline', 'Status'],
      rows.map((c) => [
        c.reference,
        instById.get(c.institutionId)?.tradingName ?? c.institutionId,
        c.findingRefs.join('; ') || '—',
        c.measureType,
        c.severity,
        c.officerName,
        c.openedDate,
        c.responseDeadline ?? '—',
        c.status,
      ]),
    )
    toast.success('Export ready', 'Prototype CSV downloaded — fictional demo data.')
  }

  const columns = useMemo<Array<ColumnDef<EnforcementCaseDetail, unknown>>>(
    () => [
      {
        accessorKey: 'reference',
        header: 'Case ref',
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
        id: 'findings',
        accessorFn: (c) => c.findingRefs.join(' '),
        header: 'Related finding(s)',
        cell: ({ row }) =>
          row.original.findingRefs.length > 0 ? (
            <span className="flex flex-wrap gap-1">
              {row.original.findingRefs.map((ref) => {
                const f = findingByRef.get(ref)
                return f ? (
                  <button
                    key={ref}
                    type="button"
                    className="cursor-pointer rounded-full bg-tint-blue px-2 py-0.5 font-mono text-[10px] font-semibold text-primary hover:underline"
                    onClick={(ev) => {
                      ev.stopPropagation()
                      navigate(`/app/findings/${f.id}`)
                    }}
                  >
                    {ref}
                  </button>
                ) : (
                  <span key={ref} className="rounded-full bg-gray-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-gray-700">
                    {ref}
                  </span>
                )
              })}
            </span>
          ) : (
            <span className="text-[11px] text-ink-secondary">—</span>
          ),
      },
      {
        accessorKey: 'measureType',
        header: 'Measure type',
        cell: ({ row }) => <span className="text-xs text-ink">{row.original.measureType}</span>,
      },
      {
        accessorKey: 'severity',
        header: 'Severity',
        cell: ({ row }) => <RiskBadge rating={row.original.severity} />,
      },
      {
        accessorKey: 'officerName',
        header: 'Responsible officer',
        cell: ({ row }) => <span className="text-xs text-ink-secondary">{row.original.officerName}</span>,
      },
      {
        accessorKey: 'openedDate',
        header: 'Date opened',
        cell: ({ row }) => <span className="text-xs text-ink-secondary">{formatDate(row.original.openedDate)}</span>,
      },
      {
        id: 'responseDeadline',
        accessorFn: (c) => c.responseDeadline ?? '',
        header: 'Response deadline',
        cell: ({ row }) => {
          const deadline = row.original.responseDeadline
          const overdue = Boolean(deadline && deadline < today() && row.original.status !== 'Closed')
          return deadline ? (
            <span className="flex items-center gap-1.5 text-xs">
              <span className={overdue ? 'font-semibold text-error' : 'text-ink-secondary'}>{formatDate(deadline)}</span>
              {overdue && <StatusBadge status="Overdue" tone="overdue" />}
            </span>
          ) : (
            <span className="text-[11px] text-ink-secondary">—</span>
          )
        },
      },
      {
        accessorKey: 'status',
        header: 'Current status',
        cell: ({ row }) => <StatusBadge status={row.original.status} tone={STATUS_TONES[row.original.status] ?? 'draft'} />,
      },
    ],
    [instById, findingByRef, navigate],
  )

  // -- Wizard helpers ---------------------------------------------------------

  const draftFindings = useMemo(
    () => findings.filter((f) => f.institutionId === draft.institutionId && f.status !== 'Closed'),
    [findings, draft.institutionId],
  )
  const draftEvidence = useMemo(
    () => evidence.filter((e) => e.institutionId === draft.institutionId).slice(0, 12),
    [evidence, draft.institutionId],
  )

  const openWizard = () => {
    setDraft(emptyDraft())
    setWizardStep(0)
    setWizardError('')
    setWizardOpen(true)
  }

  const validateStep = (step: number): string => {
    switch (step) {
      case 0:
        if (!draft.institutionId) return 'Select the institution under enforcement action.'
        if (!draft.title.trim()) return 'Enter a case title.'
        return ''
      case 1:
        if (draft.findingRefs.length === 0) return 'Link at least one finding or breach record.'
        return ''
      case 2:
        return ''
      case 3:
        if (!draft.basisCitation.trim()) return 'Record at least one legal/regulatory basis citation (e.g. MBA/AML/2023 §6.3).'
        if (!draft.basisDescription.trim()) return 'Describe the basis for the proposed measure.'
        return ''
      case 4:
        if (!draft.proposedAction.trim()) return 'Draft the proposed action.'
        if (!draft.responseDeadline) return 'Set the institution response deadline.'
        return ''
      default:
        if (!draft.summary.trim()) return 'Enter the register summary shown on the case row.'
        return ''
    }
  }

  const nextStep = () => {
    const err = validateStep(wizardStep)
    setWizardError(err)
    if (!err) setWizardStep((s) => Math.min(s + 1, WIZARD_STEPS.length - 1))
  }

  const submitCase = async () => {
    const err = validateStep(5)
    setWizardError(err)
    if (err) return
    setBusy(true)
    try {
      const created = await enforcementService.openCase(
        {
          institutionId: draft.institutionId,
          title: draft.title.trim(),
          measureType: draft.measureType,
          severity: draft.severity,
          findingRefs: draft.findingRefs,
          basis: [{ citation: draft.basisCitation.trim(), description: draft.basisDescription.trim() }],
          proposedAction: draft.proposedAction.trim(),
          evidenceRefs: draft.evidenceRefs,
          responseDeadline: draft.responseDeadline,
          summary: draft.summary.trim(),
        },
        actor,
      )
      setBusy(false) // release BEFORE toasting (4A lesson)
      setWizardOpen(false)
      toast.success('Demo case opened', `${created.reference} saved in prototype session and routed for legal/policy review. Nothing real is enforced.`)
      navigate(`/app/enforcement/${created.id}`)
    } catch (e) {
      setBusy(false)
      if (e instanceof DemoPermissionError) toast.error('Demo permission denied', e.message)
      else toast.error('Demo action failed', 'The case could not be opened in the prototype.')
    }
  }

  const toggleRef = (list: string[], ref: string): string[] =>
    list.includes(ref) ? list.filter((x) => x !== ref) : [...list, ref]

  const wizardBody = () => {
    switch (wizardStep) {
      case 0:
        return (
          <div className="space-y-4">
            <Select
              label="Institution"
              required
              placeholder="Select demo institution…"
              options={institutions.map((i) => ({ value: i.id, label: i.tradingName }))}
              value={draft.institutionId}
              onChange={(e) => setDraft({ ...draft, institutionId: e.target.value, findingRefs: [], evidenceRefs: [] })}
            />
            <TextInput
              label="Case title"
              required
              placeholder="e.g. AML control failures — Meridian Commercial Bank"
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            />
          </div>
        )
      case 1:
        return (
          <div className="space-y-3">
            {!draft.institutionId ? (
              <p className="text-sm text-ink-secondary">Select the institution first.</p>
            ) : draftFindings.length === 0 ? (
              <p className="text-sm text-ink-secondary">
                No open demo findings for this institution. Go back and pick another institution, or record the breach in the basis step.
              </p>
            ) : (
              <>
                <p className="text-xs text-ink-secondary">
                  Link the findings/breaches this case arises from (Spec §12.2 step 2):
                </p>
                <div className="max-h-56 space-y-2 overflow-y-auto rounded-lg border border-line p-3">
                  {draftFindings.map((f) => (
                    <Checkbox
                      key={f.id}
                      label={`${f.reference} — ${f.title} (${f.riskRating})`}
                      checked={draft.findingRefs.includes(f.reference)}
                      onChange={() => setDraft({ ...draft, findingRefs: toggleRef(draft.findingRefs, f.reference) })}
                    />
                  ))}
                </div>
              </>
            )}
          </div>
        )
      case 2:
        return (
          <div className="space-y-4">
            <Select
              label="Legally configured measure type"
              required
              options={ENFORCEMENT_MEASURE_TYPES.map((m) => ({ value: m, label: m }))}
              value={draft.measureType}
              onChange={(e) => setDraft({ ...draft, measureType: e.target.value as EnforcementMeasureType })}
            />
            <Select
              label="Severity"
              required
              options={SEVERITIES.map((sv) => ({ value: sv, label: sv }))}
              value={draft.severity}
              onChange={(e) => setDraft({ ...draft, severity: e.target.value as RiskRating })}
            />
            <p className="rounded-lg bg-tint-blue p-3 text-xs text-primary">
              The measure type list mirrors the demo legal configuration. Selecting a severe measure here does not
              authorise it — an authorised approval must be recorded before any directive or sanction is issued
              (Spec §12.2).
            </p>
          </div>
        )
      case 3:
        return (
          <div className="space-y-4">
            <TextInput
              label="Legal/regulatory basis citation"
              required
              placeholder="e.g. MBA/AML/2023 §6.3"
              value={draft.basisCitation}
              onChange={(e) => setDraft({ ...draft, basisCitation: e.target.value })}
              help="Citations matching a §10.1 framework requirement resolve to a deep link on the case detail page."
            />
            <TextArea
              label="Basis description"
              required
              rows={3}
              placeholder="Summarise the breach and the provision engaged (demo text)."
              value={draft.basisDescription}
              onChange={(e) => setDraft({ ...draft, basisDescription: e.target.value })}
            />
            <div>
              <p className="mb-2 text-xs font-semibold text-ink-secondary">Supporting evidence (demo repository)</p>
              {draftEvidence.length === 0 ? (
                <p className="text-xs text-ink-secondary">No evidence items on file for this institution in the demo dataset.</p>
              ) : (
                <div className="max-h-40 space-y-2 overflow-y-auto rounded-lg border border-line p-3">
                  {draftEvidence.map((e) => (
                    <Checkbox
                      key={e.id}
                      label={`${e.reference} — ${e.title}`}
                      checked={draft.evidenceRefs.includes(e.reference)}
                      onChange={() => setDraft({ ...draft, evidenceRefs: toggleRef(draft.evidenceRefs, e.reference) })}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        )
      case 4:
        return (
          <div className="space-y-4">
            <TextArea
              label="Draft proposed action"
              required
              rows={4}
              placeholder="What measure is proposed and what must the institution do? (demo draft)"
              value={draft.proposedAction}
              onChange={(e) => setDraft({ ...draft, proposedAction: e.target.value })}
            />
            <TextInput
              label="Institution response deadline"
              required
              type="date"
              value={draft.responseDeadline}
              onChange={(e) => setDraft({ ...draft, responseDeadline: e.target.value })}
            />
          </div>
        )
      default:
        return (
          <div className="space-y-4">
            <TextArea
              label="Register summary"
              required
              rows={2}
              placeholder="One-line summary shown on the register row (demo text)."
              value={draft.summary}
              onChange={(e) => setDraft({ ...draft, summary: e.target.value })}
            />
            <div className="rounded-lg border border-line bg-page p-4 text-xs text-ink-secondary">
              <p className="mb-2 font-semibold text-ink">Routing on submit (Spec §12.2 steps 6–9)</p>
              <ol className="list-decimal space-y-1 pl-4">
                <li>The case is created in the <strong>Legal Review</strong> stage with a submitted-review event.</li>
                <li>Legal/policy reviewers clear the case; an authorised approver holding <code>approve-enforcement</code> records the approval.</li>
                <li>Only after that approval can a directive be issued or a sanction imposed from the case detail page.</li>
                <li>Response, corrective actions and monitoring are then tracked on the case detail tabs.</li>
              </ol>
              <p className="mt-2 font-semibold text-warning">
                Prototype honesty: nothing real is opened, issued or enforced — the case is saved in the prototype session only.
              </p>
            </div>
          </div>
        )
    }
  }

  return (
    <div>
      <PageHeader
        title="Enforcement Cases"
        subtitle={
          <span className="flex flex-wrap items-center gap-x-2">
            <span>Enforcement and supervisory intervention register (Spec §12) — cases, measures and lifecycle stages</span>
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
              <Button variant="primary" iconLeft={<Plus className="h-3.5 w-3.5" />} onClick={openWizard}>
                Open enforcement case
              </Button>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-lg border border-line bg-page px-3 py-1.5 text-[11px] text-ink-secondary">
                <Lock className="h-3 w-3" aria-hidden="true" />
                Case creation requires the manage-enforcement demo permission
              </span>
            )}
          </>
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Active cases" value={stats.active} icon={Gavel} tone="blue" footer="Not closed (demo)" />
        <StatCard label="Under investigation" value={stats.investigation} icon={FolderSearch} tone="purple" footer="Formal investigation stage" />
        <StatCard
          label="Overdue responses"
          value={stats.overdueResponse}
          icon={CalendarClock}
          tone={stats.overdueResponse > 0 ? 'red' : 'green'}
          footer="Response deadline passed"
        />
        <StatCard label="In closure review" value={stats.closureReview} icon={ClipboardCheck} tone="orange" footer="Awaiting authorised closure decision" />
      </div>

      {cases === null && !loadError ? (
        <LoadingSkeleton rows={8} className="rounded-xl border border-line bg-card" />
      ) : (
        <DataTable<EnforcementCaseDetail>
          columns={columns}
          data={rows}
          state={loadError ? 'error' : undefined}
          title="Enforcement register"
          headerAction={<span className="text-xs text-ink-secondary">{rows.length} cases · demo data</span>}
          getRowId={(row) => row.id}
          onRowClick={(row) => navigate(`/app/enforcement/${row.id}`)}
          onRetry={() => void load()}
          initialPageSize={10}
          emptyTitle="No enforcement cases match"
          emptyDescription="Adjust the filters — the demo dataset covers ENF-2026-001 (Meridian AML), ENF-2026-002 (Vanguard capital breach) and ENF-2025-001 (closed historic warning)."
          emptyAction={canManage ? { label: 'Open enforcement case', onClick: openWizard } : undefined}
          rowActions={(c) => (
            <Button variant="ghost" size="icon-sm" aria-label={`Open case ${c.reference}`} onClick={() => navigate(`/app/enforcement/${c.id}`)}>
              <Search className="h-3.5 w-3.5" />
            </Button>
          )}
          toolbar={
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <TextInput
                aria-label="Search enforcement cases"
                placeholder="Search reference, title, officer or summary…"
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
                aria-label="Filter by measure type"
                placeholder="All measure types"
                options={ENFORCEMENT_MEASURE_TYPES.map((m) => ({ value: m, label: m }))}
                value={fMeasure}
                onChange={(e) => setFMeasure(e.target.value)}
              />
              <Select
                aria-label="Filter by status"
                placeholder="All statuses"
                options={['Open', 'Under Investigation', 'Sanction Imposed', 'Closed'].map((st) => ({ value: st, label: st }))}
                value={fStatus}
                onChange={(e) => setFStatus(e.target.value)}
              />
              <Select
                aria-label="Filter by severity"
                placeholder="All severities"
                options={SEVERITIES.map((sv) => ({ value: sv, label: sv }))}
                value={fSeverity}
                onChange={(e) => setFSeverity(e.target.value)}
              />
              <Select
                aria-label="Filter by responsible officer"
                placeholder="All officers"
                options={officers.map((o) => ({ value: o, label: o }))}
                value={fOfficer}
                onChange={(e) => setFOfficer(e.target.value)}
              />
              <TextInput aria-label="Opened from date" type="date" value={fFrom} onChange={(e) => setFFrom(e.target.value)} />
              <TextInput aria-label="Opened to date" type="date" value={fTo} onChange={(e) => setFTo(e.target.value)} />
            </div>
          }
        />
      )}

      <Modal
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
        title="Open enforcement case (demo wizard)"
        description={
          <span>
            Spec §12.2 case creation — step {wizardStep + 1} of {WIZARD_STEPS.length}: {WIZARD_STEPS[wizardStep]}.
            All content is fictional; nothing real is opened or enforced.
          </span>
        }
        size="lg"
        footer={
          <div className="flex items-center justify-between gap-2">
            <Button variant="ghost" onClick={() => setWizardOpen(false)}>
              Cancel
            </Button>
            <div className="flex items-center gap-2">
              {wizardStep > 0 && (
                <Button variant="outline" onClick={() => setWizardStep((s) => s - 1)} disabled={busy}>
                  Back
                </Button>
              )}
              {wizardStep < WIZARD_STEPS.length - 1 ? (
                <Button variant="primary" onClick={nextStep}>
                  Continue
                </Button>
              ) : (
                <Button variant="primary" iconLeft={<Scale className="h-3.5 w-3.5" />} loading={busy} onClick={() => void submitCase()}>
                  Submit & route for review
                </Button>
              )}
            </div>
          </div>
        }
      >
        <ol className="mb-4 flex flex-wrap gap-1" aria-label="Wizard progress">
          {WIZARD_STEPS.map((label, i) => (
            <li
              key={label}
              className={cx(
                'rounded-full px-2.5 py-1 text-[10px] font-semibold',
                i === wizardStep ? 'bg-primary text-white' : i < wizardStep ? 'bg-tint-green text-success' : 'bg-gray-100 text-gray-500',
              )}
              aria-current={i === wizardStep ? 'step' : undefined}
            >
              {i + 1}. {label}
            </li>
          ))}
        </ol>
        {wizardError && (
          <p role="alert" className="mb-3 rounded-lg bg-tint-red p-3 text-xs font-semibold text-error">
            {wizardError}
          </p>
        )}
        {wizardBody()}
      </Modal>
    </div>
  )
}

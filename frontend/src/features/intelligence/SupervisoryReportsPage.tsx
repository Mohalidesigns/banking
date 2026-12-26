import { useCallback, useMemo, useState } from 'react'
import { useLoadEffect , useSyncEffect } from '@/hooks/useLoadEffect'
import { useNavigate, useSearchParams } from 'react-router'
import type { ColumnDef } from '@tanstack/react-table'
import {
  BookOpen,
  FileCheck,
  FileText,
  FolderOpen,
  Printer,
  Plus,
} from 'lucide-react'
import { DataTable } from '@/components/data-display/DataTable'
import { LoadingSkeleton } from '@/components/feedback/States'
import { toast } from '@/components/feedback/toastStore'
import { Checkbox, Select, TextArea, TextInput } from '@/components/forms/FormControls'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Drawer } from '@/components/ui/Drawer'
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { StatCard } from '@/components/ui/StatCard'
import { StatusBadge } from '@/components/ui/Badges'
import { Tabs } from '@/components/ui/Tabs'
import { can } from '@/config/roles'
import { useActor } from '@/hooks/useActor'
import { DemoPill, SourceLinks } from '@/features/intelligence/panels'
import { REPORT_STATUS_TONES } from '@/features/intelligence/tones'
import { intelligenceService, institutionService } from '@/services/registry'
import { DemoPermissionError } from '@/services/contracts/errors'
import type { Institution } from '@/types/institution'
import type { ReportDefinition, SupervisoryReport } from '@/types/intelligence'
import { formatDate } from '@/utils/datetime'

/**
 * Supervisory Reports (Spec §13.1, Phase 5B) — /app/reports.
 * Report catalogue (thirteen §13.1 types), report register, the builder
 * (type → institution/portfolio → period → approved sections → data scope →
 * preview → save draft / route for review) and the report detail with
 * version, status, author, reviewer, approval trail, evidence/source
 * references, comments and the simulated export action.
 *
 * HONESTY (§17.4): generation/issuance is SIMULATED exactly like the
 * specialist report workflow — the terminal state reads 'Generated (demo)'
 * with an explicit note that no real document was produced or distributed.
 * Approval is reserved for the approval tier (`approve-reports`); the review
 * tier may only request changes (§19).
 */

const PERIOD_OPTIONS = ['Q4 2026', 'Q3 2026', 'Q2 2026', 'FY 2026', 'FY 2025']

export function SupervisoryReportsPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const actor = useActor()
  const canManage = can(actor.actorRole, 'manage-reports')
  const canReview = can(actor.actorRole, 'review-reports')
  const canApprove = can(actor.actorRole, 'approve-reports')

  const [tab, setTab] = useState<'register' | 'catalog'>(() => (searchParams.get('view') === 'catalog' ? 'catalog' : 'register'))
  const [reports, setReports] = useState<SupervisoryReport[] | null>(null)
  const [definitions, setDefinitions] = useState<ReportDefinition[]>([])
  const [institutions, setInstitutions] = useState<Institution[]>([])

  const [search, setSearch] = useState('')
  const [fType, setFType] = useState('')
  const [fStatus, setFStatus] = useState('')
  const [fInstitution, setFInstitution] = useState('')

  const reportParam = searchParams.get('report')
  const [activeRef, setActiveRef] = useState<string | null>(reportParam)
  const [commentDraft, setCommentDraft] = useState('')
  const [busy, setBusy] = useState(false)

  // Workflow modals
  const [changesFor, setChangesFor] = useState<string | null>(null)
  const [changesComment, setChangesComment] = useState('')
  const [approveFor, setApproveFor] = useState<string | null>(null)
  const [approveComment, setApproveComment] = useState('')
  const [generateFor, setGenerateFor] = useState<SupervisoryReport | null>(null)

  // Builder modal
  const [builderOpen, setBuilderOpen] = useState(false)
  const [bType, setBType] = useState<string>('')
  const [bTitle, setBTitle] = useState('')
  const [bInstitution, setBInstitution] = useState('')
  const [bPortfolio, setBPortfolio] = useState('All supervised institutions')
  const [bPeriod, setBPeriod] = useState('Q4 2026')
  const [bSections, setBSections] = useState<string[]>([])
  const [bScope, setBScope] = useState('')
  const [bErrors, setBErrors] = useState<{ type?: string; title?: string; institution?: string; sections?: string }>({})

  const load = useCallback(async () => {
    const [list, defs, instPage] = await Promise.all([
      intelligenceService.listReports({}),
      intelligenceService.listReportDefinitions(),
      institutionService.list({ page: 1, pageSize: 200 }),
    ])
    setReports(list)
    setDefinitions(defs)
    setInstitutions(instPage.items)
  }, [])

  useLoadEffect(load)

  useSyncEffect(() => {
    if (reportParam) setActiveRef(reportParam)
  }, [reportParam])

  const instName = useCallback(
    (id?: string) => (id ? (institutions.find((i) => i.id === id)?.tradingName ?? 'Demo institution') : undefined),
    [institutions],
  )

  const active = useMemo(
    () => reports?.find((r) => r.reference === activeRef || r.id === activeRef) ?? null,
    [reports, activeRef],
  )
  const bDef = useMemo(() => definitions.find((d) => d.code === bType) ?? null, [definitions, bType])

  const rows = useMemo(() => {
    if (!reports) return []
    const q = search.trim().toLowerCase()
    return reports
      .filter((r) => !fType || r.typeCode === fType)
      .filter((r) => !fStatus || r.status === fStatus)
      .filter((r) => !fInstitution || r.institutionId === fInstitution)
      .filter((r) => !q || `${r.reference} ${r.title} ${r.typeName} ${r.authorName}`.toLowerCase().includes(q))
  }, [reports, search, fType, fStatus, fInstitution])

  const stats = useMemo(() => {
    const all = reports ?? []
    return {
      total: all.length,
      inReview: all.filter((r) => r.status === 'In Review').length,
      approved: all.filter((r) => r.status === 'Approved').length,
      generated: all.filter((r) => r.status === 'Generated (demo)').length,
    }
  }, [reports])

  const openDrawer = (ref: string | null) => {
    setActiveRef(ref)
    setCommentDraft('')
    if (ref) setSearchParams({ report: ref }, { replace: true })
    else setSearchParams({}, { replace: true })
  }

  const run = async (label: string, fn: () => Promise<unknown>) => {
    setBusy(true)
    try {
      const ok = await fn()
      setBusy(false) // release BEFORE toasting (4A lesson)
      if (ok === undefined) {
        toast.warning('Demo state unchanged', `${label} is not available in the report's current status.`)
      } else {
        toast.success('Demo action completed', `${label} — saved in prototype session.`)
      }
      await load()
    } catch (err) {
      setBusy(false)
      if (err instanceof DemoPermissionError) toast.error('Demo permission denied', err.message)
      else toast.error('Demo action failed', `${label} could not be completed in the prototype.`)
      await load()
    }
  }

  const openBuilder = (typeCode?: string) => {
    const def = definitions.find((d) => d.code === typeCode)
    setBType(def?.code ?? '')
    setBTitle('')
    setBInstitution('')
    setBPortfolio('All supervised institutions')
    setBPeriod('Q4 2026')
    setBSections(def ? def.defaultSections.map((s) => s.key) : [])
    setBScope(def ? def.dataScopes[0] : '')
    setBErrors({})
    setBuilderOpen(true)
  }

  const pickType = (code: string) => {
    const def = definitions.find((d) => d.code === code)
    setBType(code)
    setBSections(def ? def.defaultSections.map((s) => s.key) : [])
    setBScope(def ? def.dataScopes[0] : '')
    setBTitle('')
    setBErrors({})
  }

  const saveDraft = async (routeForReview: boolean) => {
    const errs: typeof bErrors = {}
    if (!bDef) errs.type = 'Select one of the thirteen §13.1 report types.'
    if (!bTitle.trim()) errs.title = 'A report title is required.'
    if (bDef?.institutionScoped && !bInstitution) errs.institution = 'This report type is institution-scoped — select the institution.'
    if (bSections.length === 0) errs.sections = 'Choose at least one approved section.'
    setBErrors(errs)
    if (Object.keys(errs).length > 0) return
    setBusy(true)
    try {
      const created = await intelligenceService.buildReport(
        {
          typeCode: bDef!.code,
          title: bTitle.trim(),
          institutionId: bDef!.institutionScoped ? bInstitution : undefined,
          portfolio: bDef!.institutionScoped ? undefined : bPortfolio,
          period: bPeriod,
          sectionKeys: bSections,
          dataScope: bScope,
        },
        actor,
      )
      let msg = `${created.reference} saved as a demo draft — prototype session only.`
      if (routeForReview) {
        await intelligenceService.routeReportForReview(created.id, undefined, actor)
        msg = `${created.reference} saved and routed for review (demo notification pushed).`
      }
      setBusy(false)
      setBuilderOpen(false)
      await load()
      setActiveRef(created.reference)
      setSearchParams({ report: created.reference }, { replace: true })
      toast.success(routeForReview ? 'Routed for review (demo)' : 'Draft saved (demo)', msg)
    } catch (err) {
      setBusy(false)
      if (err instanceof DemoPermissionError) toast.error('Demo permission denied', err.message)
      else toast.error('Demo action failed', 'The report draft could not be saved in the prototype.')
    }
  }

  const columns = useMemo<Array<ColumnDef<SupervisoryReport, unknown>>>(
    () => [
      {
        accessorKey: 'reference',
        header: 'Report ref',
        cell: ({ row }) => <span className="font-mono text-[11px] font-semibold text-primary">{row.original.reference}</span>,
      },
      {
        accessorKey: 'title',
        header: 'Title',
        cell: ({ row }) => <span className="line-clamp-2 max-w-96 text-[13px] text-ink">{row.original.title}</span>,
      },
      { accessorKey: 'typeName', header: 'Type', cell: ({ row }) => <span className="text-xs text-ink-secondary">{row.original.typeName}</span> },
      {
        id: 'subject',
        accessorFn: (r) => instName(r.institutionId) ?? r.portfolio ?? '',
        header: 'Institution / portfolio',
        cell: ({ row }) =>
          row.original.institutionId ? (
            <button
              type="button"
              className="cursor-pointer text-[13px] font-medium text-primary hover:underline"
              onClick={(ev) => {
                ev.stopPropagation()
                navigate(`/app/institutions/${row.original.institutionId}`)
              }}
            >
              {instName(row.original.institutionId)}
            </button>
          ) : (
            <span className="text-xs text-ink-secondary">{row.original.portfolio}</span>
          ),
      },
      { accessorKey: 'period', header: 'Period', cell: ({ row }) => <span className="text-xs text-ink-secondary">{row.original.period}</span> },
      { accessorKey: 'version', header: 'Version', cell: ({ row }) => <span className="font-mono text-[11px] text-ink-secondary">{row.original.version}</span> },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.status} tone={REPORT_STATUS_TONES[row.original.status]} />,
      },
      { accessorKey: 'authorName', header: 'Author', cell: ({ row }) => <span className="text-xs text-ink-secondary">{row.original.authorName}</span> },
      {
        accessorKey: 'updatedAt',
        header: 'Updated',
        cell: ({ row }) => <span className="text-xs text-ink-secondary">{formatDate(row.original.updatedAt)}</span>,
      },
    ],
    [instName, navigate],
  )

  const registerTab = (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Reports in the register" value={stats.total} icon={FileText} tone="blue" footer="Thirteen §13.1 catalogue types" />
        <StatCard label="In review" value={stats.inReview} icon={FolderOpen} tone="orange" footer="Awaiting a reviewer decision" onClick={() => setFStatus('In Review')} />
        <StatCard label="Approved" value={stats.approved} icon={FileCheck} tone="green" footer="Ready for the simulated export run" onClick={() => setFStatus('Approved')} />
        <StatCard label="Generated (demo)" value={stats.generated} icon={Printer} tone="purple" footer="Simulated export — nothing real was produced" onClick={() => setFStatus('Generated (demo)')} />
      </div>

      <DataTable<SupervisoryReport>
        columns={columns}
        data={rows}
        title="Supervisory report register (§13.1)"
        headerAction={
          <div className="flex items-center gap-3">
            <span className="text-xs text-ink-secondary">{rows.length} reports · demo data</span>
            {canManage ? (
              <Button variant="primary" size="sm" iconLeft={<Plus className="h-3.5 w-3.5" />} onClick={() => openBuilder()}>
                New report (builder)
              </Button>
            ) : (
              <span className="text-[10px] text-ink-tertiary">Report building needs the manage-reports demo permission (§19).</span>
            )}
          </div>
        }
        getRowId={(row) => row.id}
        onRowClick={(row) => openDrawer(row.reference)}
        onRetry={() => void load()}
        initialPageSize={10}
        emptyTitle="No reports match"
        emptyDescription="Adjust the filters, or build a demo report from the catalogue."
        toolbar={
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <TextInput aria-label="Search reports" placeholder="Search reference, title, type or author…" value={search} onChange={(e) => setSearch(e.target.value)} />
            <Select aria-label="Filter by report type" placeholder="All report types" options={definitions.map((d) => ({ value: d.code, label: d.name }))} value={fType} onChange={(e) => setFType(e.target.value)} />
            <Select aria-label="Filter by status" placeholder="All statuses" options={['Draft', 'In Review', 'Approved', 'Returned', 'Generated (demo)'].map((s) => ({ value: s, label: s }))} value={fStatus} onChange={(e) => setFStatus(e.target.value)} />
            <Select aria-label="Filter by institution" placeholder="All institutions" options={institutions.map((i) => ({ value: i.id, label: i.tradingName }))} value={fInstitution} onChange={(e) => setFInstitution(e.target.value)} />
          </div>
        }
      />
    </div>
  )

  const catalogTab = (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {definitions.map((d) => (
          <Card key={d.code} className="flex flex-col p-5">
            <div className="mb-2 flex items-center gap-2">
              <span className="font-mono text-[10px] font-semibold text-primary">{d.code}</span>
              <span className="ml-auto rounded-full bg-page px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-ink-tertiary">
                {d.institutionScoped ? 'Institution-scoped' : 'Portfolio / industry'}
              </span>
            </div>
            <p className="text-sm font-semibold text-ink">{d.name}</p>
            <p className="mt-1 flex-1 text-xs leading-relaxed text-ink-secondary">{d.description}</p>
            <p className="mt-2 text-[10px] text-ink-tertiary">
              {d.defaultSections.length} approved sections · {d.dataScopes.length} data scopes
            </p>
            {canManage && (
              <Button variant="outline" size="sm" className="mt-3" iconLeft={<FileText className="h-3.5 w-3.5" />} onClick={() => openBuilder(d.code)}>
                Start from this type
              </Button>
            )}
          </Card>
        ))}
      </div>
      <p className="text-[11px] text-ink-tertiary">
        The catalogue mirrors the thirteen §13.1 report types. Building, review routing, approval and the
        simulated export are prototype-session actions on fictional demo content (§17.4/§17.5).
      </p>
    </div>
  )

  return (
    <div>
      <PageHeader
        title="Supervisory Reports"
        subtitle={
          <span className="flex flex-wrap items-center gap-x-2">
            <span>Report catalogue, builder and lifecycle with simulated generation (Spec §13.1)</span>
            <DemoPill />
          </span>
        }
        actions={
          <>
            <Button variant="outline" iconLeft={<BookOpen className="h-3.5 w-3.5" />} onClick={() => navigate('/app/intelligence?tab=intelligence-reports')}>
              Intelligence reports
            </Button>
            <Button variant="outline" iconLeft={<Plus className="h-3.5 w-3.5" />} disabled={!canManage} onClick={() => openBuilder()}>
              New report
            </Button>
          </>
        }
      />

      {reports === null ? (
        <LoadingSkeleton rows={8} className="rounded-xl border border-line bg-card" />
      ) : (
        <Tabs
          activeId={tab}
          onChange={(id) => {
            setTab(id as 'register' | 'catalog')
            setSearchParams(id === 'catalog' ? { view: 'catalog' } : {}, { replace: true })
          }}
          items={[
            { id: 'register', label: 'Report register', icon: <FileText className="h-3.5 w-3.5" aria-hidden="true" />, count: reports.length, content: registerTab },
            { id: 'catalog', label: 'Report catalogue', icon: <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />, count: definitions.length, content: catalogTab },
          ]}
        />
      )}

      {/* Report detail drawer (§13.1) */}
      <Drawer open={Boolean(active)} onClose={() => openDrawer(null)} title={active ? `${active.reference} — ${active.title}` : ''} width="600px">
        {active && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={active.status} tone={REPORT_STATUS_TONES[active.status]} />
              <span className="rounded-full bg-page px-2 py-0.5 font-mono text-[10px] font-semibold text-ink-secondary">{active.version}</span>
              <span className="rounded-full bg-page px-2 py-0.5 text-[10px] font-semibold text-ink-secondary">{active.typeName}</span>
              <DemoPill />
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <p className="text-[10px] uppercase tracking-wide text-ink-tertiary">Author</p>
                <p className="mt-0.5 font-medium text-ink">{active.authorName}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wide text-ink-tertiary">Reviewer</p>
                <p className="mt-0.5 font-medium text-ink">{active.reviewerName ?? 'Not assigned'}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wide text-ink-tertiary">Institution / portfolio</p>
                {active.institutionId ? (
                  <button type="button" className="mt-0.5 cursor-pointer font-medium text-primary hover:underline" onClick={() => navigate(`/app/institutions/${active.institutionId}`)}>
                    {instName(active.institutionId)}
                  </button>
                ) : (
                  <p className="mt-0.5 text-ink-secondary">{active.portfolio}</p>
                )}
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wide text-ink-tertiary">Reporting period</p>
                <p className="mt-0.5 text-ink-secondary">{active.period}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wide text-ink-tertiary">Data scope</p>
                <p className="mt-0.5 text-ink-secondary">{active.dataScope}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wide text-ink-tertiary">Updated</p>
                <p className="mt-0.5 text-ink-secondary">{formatDate(active.updatedAt)}</p>
              </div>
            </div>

            {active.generationNote && (
              <p className="rounded-lg border border-accent/40 bg-accent/10 p-3 text-[11px] leading-relaxed text-ink-secondary">
                {active.generationNote}
                {active.generatedByName && active.generatedAt ? ` (run by ${active.generatedByName}, ${formatDate(active.generatedAt)})` : ''}
              </p>
            )}

            <section>
              <h4 className="mb-1.5 text-xs font-semibold text-ink">Included sections ({active.sections.length})</h4>
              <ul className="space-y-1">
                {active.sections.map((s) => (
                  <li key={s.key} className="rounded-lg border border-line px-3 py-2">
                    <p className="text-xs font-medium text-ink">{s.label}</p>
                    <p className="mt-0.5 text-[10px] text-ink-secondary">{s.summary}</p>
                  </li>
                ))}
              </ul>
            </section>

            <SourceLinks links={active.sourceRefs} title="Evidence & source references (§13.1)" />

            <section>
              <h4 className="mb-2 text-xs font-semibold text-ink">Approval trail</h4>
              <ol className="space-y-2">
                {active.approvalTrail.map((e) => (
                  <li key={e.id} className="rounded-lg border border-line p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={e.action} tone={e.action === 'Approved' ? 'active' : e.action === 'Changes requested' ? 'overdue' : e.action === 'Generated (demo)' ? 'reporting' : 'planning'} />
                      <span className="text-[11px] font-medium text-ink">{e.actorName}</span>
                      <span className="text-[10px] text-ink-tertiary">{e.actorRoleLabel} · {formatDate(e.at)}</span>
                    </div>
                    {e.comment && <p className="mt-1 text-[11px] leading-relaxed text-ink-secondary">{e.comment}</p>}
                  </li>
                ))}
              </ol>
            </section>

            <section>
              <h4 className="mb-2 text-xs font-semibold text-ink">Comments</h4>
              {active.comments.length === 0 ? (
                <p className="text-xs text-ink-secondary">No comments yet.</p>
              ) : (
                <ul className="space-y-2">
                  {active.comments.map((c) => (
                    <li key={c.id} className="rounded-lg bg-page p-3">
                      <p className="text-[11px] text-ink-secondary">{c.text}</p>
                      <p className="mt-1 text-[10px] text-ink-tertiary">{c.authorName} · {formatDate(c.at)}</p>
                    </li>
                  ))}
                </ul>
              )}
              {canManage && (
                <div className="mt-3 flex items-end gap-2">
                  <TextArea aria-label="Add a comment" rows={2} className="flex-1" placeholder="Add a review comment (demo)…" value={commentDraft} onChange={(e) => setCommentDraft(e.target.value)} />
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busy || !commentDraft.trim()}
                    onClick={() => void run('Comment added', async () => {
                      const out = await intelligenceService.addReportComment(active.id, commentDraft.trim(), actor)
                      setCommentDraft('')
                      return out
                    })}
                  >
                    Comment
                  </Button>
                </div>
              )}
            </section>

            {/* Workflow actions (§13.1 lifecycle, §19 gating) */}
            <section className="border-t border-line pt-4">
              <h4 className="mb-2 text-xs font-semibold text-ink">Lifecycle</h4>
              {(active.status === 'Draft' || active.status === 'Returned') && (
                canManage ? (
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" size="sm" disabled={busy} onClick={() => void run('Draft saved', () => intelligenceService.saveReportDraft(active.id, { version: `v0.${active.approvalTrail.length + 1}` }, actor))}>
                      Save draft
                    </Button>
                    <Button variant="primary" size="sm" disabled={busy} onClick={() => void run('Routed for review', () => intelligenceService.routeReportForReview(active.id, undefined, actor))}>
                      Route for review
                    </Button>
                  </div>
                ) : (
                  <p className="text-xs text-ink-secondary">Draft handling needs the manage-reports demo permission (§19).</p>
                )
              )}
              {active.status === 'In Review' && (
                <div className="flex flex-wrap items-center gap-2">
                  {canReview && !canApprove && (
                    <Button variant="warning" size="sm" disabled={busy} onClick={() => { setChangesComment(''); setChangesFor(active.id) }}>
                      Request changes
                    </Button>
                  )}
                  {canApprove && (
                    <>
                      <Button variant="success" size="sm" disabled={busy} onClick={() => { setApproveComment(''); setApproveFor(active.id) }}>
                        Approve report
                      </Button>
                      <Button variant="warning" size="sm" disabled={busy} onClick={() => { setChangesComment(''); setChangesFor(active.id) }}>
                        Request changes
                      </Button>
                    </>
                  )}
                  {!canReview && !canApprove && (
                    <p className="text-xs text-ink-secondary">
                      Review decisions need the review-reports demo permission; approval is reserved for the
                      approval tier (§19 — the review tier never approves).
                    </p>
                  )}
                </div>
              )}
              {active.status === 'Approved' && (
                canApprove ? (
                  <Button variant="ai" size="sm" disabled={busy} iconLeft={<Printer className="h-3.5 w-3.5" />} onClick={() => setGenerateFor(active)}>
                    Generate &amp; export (demo)
                  </Button>
                ) : (
                  <p className="text-xs text-ink-secondary">The simulated export run is reserved for the approval tier (approve-reports, §19).</p>
                )
              )}
              {active.status === 'Generated (demo)' && (
                <p className="text-xs text-ink-secondary">
                  Terminal demo state — the simulated export already ran. Reset demo data (Command Centre) to
                  restore the seeded lifecycle.
                </p>
              )}
            </section>
          </div>
        )}
      </Drawer>

      {/* Request-changes modal (review tier) */}
      <Modal
        open={changesFor !== null}
        onClose={() => setChangesFor(null)}
        title="Request changes"
        description="The report returns to its author with your comments (demo workflow)."
        footer={
          <>
            <Button variant="ghost" onClick={() => setChangesFor(null)}>Cancel</Button>
            <Button
              variant="warning"
              disabled={busy || !changesComment.trim()}
              onClick={() => {
                const id = changesFor!
                setChangesFor(null)
                void run('Changes requested', () => intelligenceService.requestReportChanges(id, changesComment.trim(), actor))
              }}
            >
              Request changes
            </Button>
          </>
        }
      >
        <TextArea
          label="What must change?"
          aria-label="Changes comment"
          rows={3}
          value={changesComment}
          onChange={(e) => setChangesComment(e.target.value)}
          help="The review tier may request changes but never approve (§19)."
        />
      </Modal>

      {/* Approve modal (approval tier) */}
      <Modal
        open={approveFor !== null}
        onClose={() => setApproveFor(null)}
        title="Approve report"
        description="Approval-tier decision (§19). The report becomes ready for the simulated export run."
        footer={
          <>
            <Button variant="ghost" onClick={() => setApproveFor(null)}>Cancel</Button>
            <Button
              variant="success"
              disabled={busy}
              onClick={() => {
                const id = approveFor!
                setApproveFor(null)
                void run('Report approved', () => intelligenceService.approveReport(id, approveComment.trim() || undefined, actor))
              }}
            >
              Approve (demo)
            </Button>
          </>
        }
      >
        <TextArea
          label="Approval comment (optional)"
          aria-label="Approval comment"
          rows={3}
          value={approveComment}
          onChange={(e) => setApproveComment(e.target.value)}
        />
      </Modal>

      {/* Generate confirm (honesty-guarded simulated export) */}
      <ConfirmDialog
        open={generateFor !== null}
        onClose={() => setGenerateFor(null)}
        title="Generate & export report (demo)"
        confirmLabel="Generate (demo)"
        variant="primary"
        loading={busy}
        message="This is a SIMULATION for the prototype session — no real report file is produced, distributed or stored (§17.4). The report is marked “Generated (demo)” with an honesty note."
        onConfirm={() => {
          const r = generateFor!
          setGenerateFor(null)
          void run('Report generated (demo)', () => intelligenceService.generateReport(r.id, actor))
        }}
      />

      {/* Report builder (§13.1) */}
      <Modal
        open={builderOpen}
        onClose={() => setBuilderOpen(false)}
        title="Report builder (§13.1)"
        description="Type → institution/portfolio → period → approved sections → data scope → preview → save draft / route for review."
        size="xl"
        footer={
          <>
            <Button variant="ghost" onClick={() => setBuilderOpen(false)}>Cancel</Button>
            <Button variant="outline" loading={busy} disabled={!canManage} onClick={() => void saveDraft(false)}>
              Save draft (demo)
            </Button>
            <Button variant="primary" loading={busy} disabled={!canManage} onClick={() => void saveDraft(true)}>
              Save &amp; route for review
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Select
            label="Report type"
            aria-label="Report type"
            placeholder="Select one of the thirteen §13.1 types…"
            options={definitions.map((d) => ({ value: d.code, label: `${d.code} — ${d.name}` }))}
            value={bType}
            error={bErrors.type}
            onChange={(e) => pickType(e.target.value)}
          />
          <TextInput
            label="Title"
            aria-label="Report title"
            placeholder={bDef ? `e.g. ${bDef.name} — ${bDef.institutionScoped ? 'Meridian Commercial Bank' : 'portfolio'} (${bPeriod})` : 'Select a report type first'}
            value={bTitle}
            error={bErrors.title}
            onChange={(e) => setBTitle(e.target.value)}
          />
          {bDef?.institutionScoped ? (
            <Select
              label="Institution"
              aria-label="Report institution"
              placeholder="Select the institution…"
              options={institutions.map((i) => ({ value: i.id, label: i.tradingName }))}
              value={bInstitution}
              error={bErrors.institution}
              onChange={(e) => setBInstitution(e.target.value)}
            />
          ) : bDef ? (
            <TextInput
              label="Portfolio scope"
              aria-label="Portfolio scope"
              value={bPortfolio}
              onChange={(e) => setBPortfolio(e.target.value)}
              help="Portfolio/industry-wide report type — no single institution target."
            />
          ) : null}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label="Reporting period"
              aria-label="Reporting period"
              options={PERIOD_OPTIONS.map((p) => ({ value: p, label: p }))}
              value={bPeriod}
              onChange={(e) => setBPeriod(e.target.value)}
            />
            <Select
              label="Data scope"
              aria-label="Data scope"
              options={(bDef?.dataScopes ?? []).map((s) => ({ value: s, label: s }))}
              value={bScope}
              onChange={(e) => setBScope(e.target.value)}
              placeholder={bDef ? undefined : 'Select a report type first'}
            />
          </div>
          <fieldset>
            <legend className="text-sm font-medium text-gray-700">Approved sections</legend>
            {bDef ? (
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {bDef.defaultSections.map((s) => (
                  <Checkbox
                    key={s.key}
                    label={<span className="text-xs font-medium text-ink">{s.label}</span>}
                    help={s.summary}
                    checked={bSections.includes(s.key)}
                    onChange={(e) =>
                      setBSections((prev) => (e.target.checked ? [...prev, s.key] : prev.filter((k) => k !== s.key)))
                    }
                  />
                ))}
              </div>
            ) : (
              <p className="mt-1 text-xs text-ink-secondary">Select a report type to see its approved section list.</p>
            )}
            {bErrors.sections && <p role="alert" className="mt-1 text-xs text-red-600">{bErrors.sections}</p>}
          </fieldset>

          {/* Preview (§13.1 builder step) */}
          <div className="rounded-lg border border-line bg-page p-3">
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-ink-tertiary">Preview (demo)</p>
            <p className="text-xs font-semibold text-ink">
              {bTitle.trim() || (bDef ? `${bDef.name} — draft title required` : 'No report type selected')}
            </p>
            <p className="mt-1 text-[11px] text-ink-secondary">
              {bDef?.code ?? '—'} · {bDef?.institutionScoped ? (instName(bInstitution) ?? 'institution not selected') : bPortfolio} · {bPeriod} · {bScope || 'no data scope'} · {bSections.length} sections
            </p>
            <p className="mt-2 text-[10px] leading-relaxed text-ink-tertiary">
              The preview summarises the builder configuration only — content is generated as a demo draft from
              the fictional story-world. Nothing real is produced or distributed (§17.4).
            </p>
          </div>
        </div>
      </Modal>
    </div>
  )
}

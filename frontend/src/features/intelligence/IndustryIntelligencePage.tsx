import { useCallback, useMemo, useState } from 'react'
import { useLoadEffect , useSyncEffect } from '@/hooks/useLoadEffect'
import { useNavigate, useSearchParams } from 'react-router'
import type { ColumnDef } from '@tanstack/react-table'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  Activity,
  FileText,
  FlaskConical,
  Globe,
  Landmark,
  Layers,
  Network,
  Plus,
  Share2,
  Sparkles,
  TriangleAlert,
} from 'lucide-react'
import { CHART_COLORS, tooltipStyle } from '@/components/charts/chartTheme'
import { RiskDonut } from '@/components/charts/RiskDonut'
import { DataTable } from '@/components/data-display/DataTable'
import { EmptyState, LoadingSkeleton } from '@/components/feedback/States'
import { toast } from '@/components/feedback/toastStore'
import { Select, TextArea, TextInput } from '@/components/forms/FormControls'
import { Button } from '@/components/ui/Button'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { Drawer } from '@/components/ui/Drawer'
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { StatCard } from '@/components/ui/StatCard'
import { StatusBadge, RiskBadge } from '@/components/ui/Badges'
import { Tabs } from '@/components/ui/Tabs'
import { can } from '@/config/roles'
import { useActor } from '@/hooks/useActor'
import {
  DemoPill,
  IntelligenceReportDetail,
  ScenarioDetail,
  SourceLinks,
  SystemicEntryDetail,
} from '@/features/intelligence/panels'
import {
  INTEL_REPORT_TONES,
  SCENARIO_STATUS_TONES,
  SYSTEMIC_STATUS_TONES,
} from '@/features/intelligence/tones'
import { intelligenceService, institutionService } from '@/services/registry'
import { DemoPermissionError } from '@/services/contracts/errors'
import type { Institution } from '@/types/institution'
import type {
  EmergingRiskTheme,
  IndustryOverview,
  IntelligenceReport,
  InterbankExposure,
  MacroprudentialScenario,
  PeerGroup,
  SectorCreditExposure,
  SystemicRiskEntry,
  ThematicCycle,
  ThirdPartyExposure,
} from '@/types/intelligence'
import { formatDate } from '@/utils/datetime'
import { cx } from '@/utils/cx'

/**
 * Industry Intelligence (Spec §13.2, Phase 5B) — /app/intelligence.
 * Seven tabs: Industry Overview · Peer Groups · Sector Exposure ·
 * Interconnectedness · Systemic Risk · Macroprudential Scenarios ·
 * Intelligence Reports. Journey E (§22) runs across this page: dashboard →
 * peer group → comparison (Peer Benchmarking) → aggregate trends → systemic
 * scenario → draft intelligence report generation.
 *
 * Aggregates are DERIVED from the same institution snapshots the rest of the
 * prototype uses (one story-world, §17.5); narrative content is fictional
 * and every figure is labelled illustrative demo data. Cross-institution
 * views are regulator-only in the demo and carry the §13.2 permission-aware
 * note — a real deployment would scope them to authorised data only.
 */

const TAB_IDS = [
  'overview',
  'peer-groups',
  'sector-exposure',
  'interconnectedness',
  'systemic-risk',
  'scenarios',
  'intelligence-reports',
] as const

type TabId = (typeof TAB_IDS)[number]

export function IndustryIntelligencePage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const actor = useActor()
  const canManageReports = can(actor.actorRole, 'manage-reports')

  const [tab, setTab] = useState<TabId>(() => {
    const t = searchParams.get('tab')
    return TAB_IDS.includes(t as TabId) ? (t as TabId) : 'overview'
  })

  const [overview, setOverview] = useState<IndustryOverview | null>(null)
  const [sectors, setSectors] = useState<SectorCreditExposure[]>([])
  const [providers, setProviders] = useState<ThirdPartyExposure[]>([])
  const [interbank, setInterbank] = useState<InterbankExposure[]>([])
  const [themes, setThemes] = useState<EmergingRiskTheme[]>([])
  const [systemic, setSystemic] = useState<SystemicRiskEntry[]>([])
  const [scenarios, setScenarios] = useState<MacroprudentialScenario[]>([])
  const [cycle, setCycle] = useState<ThematicCycle | null>(null)
  const [intelReports, setIntelReports] = useState<IntelligenceReport[]>([])
  const [peerGroups, setPeerGroups] = useState<PeerGroup[]>([])
  const [institutions, setInstitutions] = useState<Institution[]>([])
  const [loadError, setLoadError] = useState(false)

  // Deep links: ?entry=SR-…, ?scenario=MPS-…, ?ir=IR-…
  const entryParam = searchParams.get('entry')
  const scenarioParam = searchParams.get('scenario')
  const irParam = searchParams.get('ir')
  const [activeEntryRef, setActiveEntryRef] = useState<string | null>(entryParam)
  const [activeScenarioRef, setActiveScenarioRef] = useState<string | null>(scenarioParam)
  const [activeIrRef, setActiveIrRef] = useState<string | null>(irParam)

  // Generate-draft intelligence report modal (Journey E step 6)
  const [generateOpen, setGenerateOpen] = useState(false)
  const [genTitle, setGenTitle] = useState('')
  const [genSummary, setGenSummary] = useState('')
  const [genPeriod, setGenPeriod] = useState('Q4 2026')
  const [genLinkCycle, setGenLinkCycle] = useState(true)
  const [genErrors, setGenErrors] = useState<{ title?: string; summary?: string }>({})
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    try {
      const [ov, sec, tp, ib, th, sr, sc, cy, ir, pg, instPage] = await Promise.all([
        intelligenceService.industryOverview(),
        intelligenceService.sectorExposures(),
        intelligenceService.thirdPartyExposures(),
        intelligenceService.interbankExposures(),
        intelligenceService.emergingThemes(),
        intelligenceService.systemicWatchlist(),
        intelligenceService.scenarios(),
        intelligenceService.thematicCycle(),
        intelligenceService.listIntelligenceReports(),
        intelligenceService.listPeerGroups(),
        institutionService.list({ page: 1, pageSize: 200 }),
      ])
      setOverview(ov)
      setSectors(sec)
      setProviders(tp)
      setInterbank(ib)
      setThemes(th)
      setSystemic(sr)
      setScenarios(sc)
      setCycle(cy)
      setIntelReports(ir)
      setPeerGroups(pg)
      setInstitutions(instPage.items)
      setLoadError(false)
    } catch {
      setLoadError(true)
    }
  }, [])

  useLoadEffect(load)

  useSyncEffect(() => {
    if (entryParam) setActiveEntryRef(entryParam)
  }, [entryParam])
  useSyncEffect(() => {
    if (scenarioParam) setActiveScenarioRef(scenarioParam)
  }, [scenarioParam])
  useSyncEffect(() => {
    if (irParam) setActiveIrRef(irParam)
  }, [irParam])

  const instName = useCallback(
    (id: string) => institutions.find((i) => i.id === id)?.tradingName ?? 'Demo institution',
    [institutions],
  )

  const activeEntry = useMemo(
    () => systemic.find((s) => s.reference === activeEntryRef || s.id === activeEntryRef) ?? null,
    [systemic, activeEntryRef],
  )
  const activeScenario = useMemo(
    () => scenarios.find((s) => s.reference === activeScenarioRef || s.id === activeScenarioRef) ?? null,
    [scenarios, activeScenarioRef],
  )
  const activeIr = useMemo(
    () => intelReports.find((r) => r.reference === activeIrRef || r.id === activeIrRef) ?? null,
    [intelReports, activeIrRef],
  )

  const switchTab = (id: string) => {
    setTab(id as TabId)
    setSearchParams(id === 'overview' ? {} : { tab: id }, { replace: true })
  }

  const openEntry = (ref: string | null) => {
    setActiveEntryRef(ref)
    setSearchParams(ref ? { tab, entry: ref } : { tab }, { replace: true })
  }
  const openScenario = (ref: string | null) => {
    setActiveScenarioRef(ref)
    setSearchParams(ref ? { tab, scenario: ref } : { tab }, { replace: true })
  }
  const openIr = (ref: string | null) => {
    setActiveIrRef(ref)
    setSearchParams(ref ? { tab: 'intelligence-reports', ir: ref } : { tab: 'intelligence-reports' }, { replace: true })
  }

  const runGenerate = async () => {
    const errs: { title?: string; summary?: string } = {}
    if (!genTitle.trim()) errs.title = 'A title is required for the draft brief.'
    if (!genSummary.trim()) errs.summary = 'A short summary is required.'
    setGenErrors(errs)
    if (Object.keys(errs).length > 0) return
    setBusy(true)
    try {
      const created = await intelligenceService.generateIntelligenceReport(
        {
          title: genTitle.trim(),
          theme: genLinkCycle && cycle ? cycle.title : 'Industry intelligence',
          period: genPeriod,
          thematicCycleRef: genLinkCycle && cycle ? cycle.reference : undefined,
          summary: genSummary.trim(),
        },
        actor,
      )
      setBusy(false) // release BEFORE toasting (4A lesson)
      setGenerateOpen(false)
      setGenTitle('')
      setGenSummary('')
      await load()
      setActiveIrRef(created.reference)
      setSearchParams({ tab: 'intelligence-reports', ir: created.reference }, { replace: true })
      toast.success('Draft generated (demo)', `${created.reference} — simulated generation; saved in prototype session only.`)
    } catch (err) {
      setBusy(false)
      if (err instanceof DemoPermissionError) toast.error('Demo permission denied', err.message)
      else toast.error('Demo action failed', 'The draft intelligence report could not be generated in the prototype.')
    }
  }

  const systemicColumns = useMemo<Array<ColumnDef<SystemicRiskEntry, unknown>>>(
    () => [
      {
        accessorKey: 'reference',
        header: 'Ref',
        cell: ({ row }) => <span className="font-mono text-[11px] font-semibold text-primary">{row.original.reference}</span>,
      },
      {
        accessorKey: 'title',
        header: 'Systemic risk entry',
        cell: ({ row }) => <span className="line-clamp-2 max-w-80 text-[13px] text-ink">{row.original.title}</span>,
      },
      {
        accessorKey: 'domain',
        header: 'Domain',
        cell: ({ row }) => <span className="text-xs text-ink-secondary">{row.original.domain}</span>,
      },
      {
        id: 'exposure',
        accessorFn: (s) => `${s.likelihood}/${s.impact}`,
        header: 'Likelihood / impact',
        cell: ({ row }) => (
          <span className="text-xs text-ink-secondary">
            {row.original.likelihood} / {row.original.impact}
          </span>
        ),
      },
      {
        accessorKey: 'severity',
        header: 'Severity',
        cell: ({ row }) => <RiskBadge rating={row.original.severity} />,
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.status} tone={SYSTEMIC_STATUS_TONES[row.original.status]} />,
      },
      {
        accessorKey: 'lastReviewed',
        header: 'Last reviewed',
        cell: ({ row }) => <span className="text-xs text-ink-secondary">{formatDate(row.original.lastReviewed)}</span>,
      },
    ],
    [],
  )

  const irColumns = useMemo<Array<ColumnDef<IntelligenceReport, unknown>>>(
    () => [
      {
        accessorKey: 'reference',
        header: 'Ref',
        cell: ({ row }) => <span className="font-mono text-[11px] font-semibold text-primary">{row.original.reference}</span>,
      },
      {
        accessorKey: 'title',
        header: 'Intelligence report',
        cell: ({ row }) => <span className="line-clamp-2 max-w-96 text-[13px] text-ink">{row.original.title}</span>,
      },
      { accessorKey: 'theme', header: 'Theme', cell: ({ row }) => <span className="text-xs text-ink-secondary">{row.original.theme}</span> },
      { accessorKey: 'period', header: 'Period', cell: ({ row }) => <span className="text-xs text-ink-secondary">{row.original.period}</span> },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.status} tone={INTEL_REPORT_TONES[row.original.status]} />,
      },
      {
        accessorKey: 'createdAt',
        header: 'Created',
        cell: ({ row }) => <span className="text-xs text-ink-secondary">{formatDate(row.original.createdAt)}</span>,
      },
    ],
    [],
  )

  const overviewTab = overview && (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Institutions supervised" value={overview.institutionCount} icon={Landmark} tone="blue" footer={`Aggregates as of ${overview.periodLabel} (demo)`} />
        <StatCard label="Aggregate CAR (asset-weighted)" value={`${overview.aggregateCarPct}%`} icon={Activity} tone="green" footer="Derived from the shared demo snapshots" onClick={() => navigate('/app/prudential/capital')} />
        <StatCard label="Aggregate NPL" value={`${overview.aggregateNplPct}%`} icon={TriangleAlert} tone={overview.aggregateNplPct > 5 ? 'orange' : 'green'} footer="Illustrative demo figure" onClick={() => navigate('/app/prudential/credit')} />
        <StatCard label="Aggregate LCR" value={`${overview.aggregateLcrPct}%`} icon={Activity} tone={overview.aggregateLcrPct < 110 ? 'orange' : 'green'} footer="Illustrative demo figure" onClick={() => navigate('/app/prudential/liquidity')} />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader
            title="Aggregate prudential trends"
            subtitle={<span className="flex items-center gap-2">Asset-weighted across the demo portfolio <DemoPill /></span>}
            action={<button type="button" className="cursor-pointer text-xs font-semibold text-primary-surface hover:underline" onClick={() => navigate('/app/prudential/indicators')}>Prudential indicators →</button>}
          />
          <CardBody>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={overview.trend} role="img" aria-label="Aggregate capital adequacy, liquidity coverage and NPL trends across eight demo quarters. Illustrative demo data.">
                  <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} />
                  <XAxis dataKey="periodLabel" tick={{ fontSize: 11, fill: CHART_COLORS.axis }} />
                  <YAxis tick={{ fontSize: 11, fill: CHART_COLORS.axis }} unit="%" />
                  <Tooltip {...tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line type="monotone" dataKey="capitalAdequacyPct" name="Aggregate CAR" stroke={CHART_COLORS.primary} strokeWidth={2} dot={{ r: 3 }} />
                  <Line type="monotone" dataKey="liquidityRatioPct" name="Aggregate LCR" stroke={CHART_COLORS.info} strokeWidth={2} dot={{ r: 3 }} />
                  <Line type="monotone" dataKey="nplPct" name="Aggregate NPL" stroke={CHART_COLORS.error} strokeWidth={2} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Institution risk distribution" subtitle={<span className="flex items-center gap-2">Click a segment to filter the registry <DemoPill /></span>} />
          <CardBody>
            <RiskDonut
              data={overview.riskDistribution.map((d) => ({ rating: d.rating, count: d.count }))}
              onSelect={(rating) => navigate(`/app/institutions?risk=${encodeURIComponent(rating)}`)}
            />
            <p className="mt-3 text-center text-[11px] text-ink-secondary">
              Top-4 asset concentration: <span className="font-semibold text-ink">{overview.concentrationTop4Pct}%</span> of demo portfolio assets
            </p>
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Emerging risk themes"
          subtitle={<span className="flex items-center gap-2">Cross-institution themes observed in the demo story-world <DemoPill /></span>}
          action={cycle ? <span className="font-mono text-[10px] font-semibold text-primary">{cycle.reference}</span> : undefined}
        />
        <CardBody>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {themes.map((t) => (
              <div key={t.id} className="rounded-lg border border-line p-4">
                <div className="mb-1.5 flex flex-wrap items-center gap-2">
                  <RiskBadge rating={t.severity} />
                  <span className="font-mono text-[10px] font-semibold text-ink-tertiary">{t.reference}</span>
                  <span className="text-[10px] text-ink-tertiary">first observed {formatDate(t.firstObserved)}</span>
                </div>
                <p className="text-[13px] font-semibold text-ink">{t.theme}</p>
                <p className="mt-1 text-xs leading-relaxed text-ink-secondary">{t.description}</p>
                <div className="mt-3">
                  <SourceLinks links={t.sourceLinks} />
                </div>
              </div>
            ))}
          </div>
        </CardBody>
      </Card>

      <p className="text-[11px] text-ink-tertiary">
        Permission-aware (§13.2): cross-institution views are restricted to authorised supervisor roles in this
        demo; a real deployment would scope every aggregate to data the user is authorised to see. All figures are
        illustrative demo data derived from the fictional §17.5 story-world.
      </p>
    </div>
  )

  const peerGroupsTab = (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {peerGroups.map((g) => (
          <Card key={g.id} hoverable className="flex flex-col p-5">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-tint-blue px-2 py-0.5 text-[10px] font-semibold text-primary">{g.basis}</span>
              <span className="font-mono text-[10px] font-semibold text-ink-tertiary">{g.reference}</span>
              <span className="ml-auto text-[11px] font-semibold text-ink-secondary">{g.memberInstitutionIds.length} members</span>
            </div>
            <p className="text-sm font-semibold text-ink">{g.name}</p>
            <p className="mt-1 flex-1 text-xs leading-relaxed text-ink-secondary">{g.description}</p>
            <div className="mt-3 flex flex-wrap gap-1">
              {g.memberInstitutionIds.map((id) => (
                <button
                  key={id}
                  type="button"
                  className="cursor-pointer rounded-full bg-page px-2 py-0.5 text-[10px] font-medium text-primary-surface hover:bg-tint-blue"
                  onClick={() => navigate(`/app/institutions/${id}`)}
                >
                  {instName(id)}
                </button>
              ))}
            </div>
            <Button
              variant="outline"
              size="sm"
              className="mt-4"
              iconLeft={<Layers className="h-3.5 w-3.5" />}
              onClick={() => navigate(`/app/peer-benchmarking?group=${encodeURIComponent(g.reference)}`)}
            >
              Compare in Peer Benchmarking
            </Button>
          </Card>
        ))}
      </div>
      <p className="text-[11px] text-ink-tertiary">
        Peer groups are defined by category, size, business model, jurisdiction or systemic importance (§13.3).
        Groups with fewer than three members are masked in benchmarking outputs to protect confidentiality.
        All group definitions are illustrative demo data.
      </p>
    </div>
  )

  const sectorTab = (
    <div className="space-y-4">
      <Card>
        <CardHeader title="Sector credit concentration" subtitle={<span className="flex items-center gap-2">Share of the aggregate demo loan book <DemoPill /></span>} />
        <CardBody>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sectors} role="img" aria-label="Sector shares of the demo aggregate loan book. Illustrative demo data.">
                <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} />
                <XAxis dataKey="sector" tick={{ fontSize: 10, fill: CHART_COLORS.axis }} interval={0} angle={-18} textAnchor="end" height={54} />
                <YAxis tick={{ fontSize: 11, fill: CHART_COLORS.axis }} unit="%" />
                <Tooltip {...tooltipStyle} />
                <Bar dataKey="sharePct" name="Share of loan book" fill={CHART_COLORS.primarySurface} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Sector detail" subtitle="Fictional demo exposures (MRD millions) — never real statistics" />
        <CardBody className="p-0">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-line text-[10px] uppercase tracking-wide text-ink-tertiary">
                <th className="px-5 py-2 font-semibold">Sector</th>
                <th className="px-3 py-2 font-semibold">Exposure (MRD m)</th>
                <th className="px-3 py-2 font-semibold">Share</th>
                <th className="px-3 py-2 font-semibold">NPL</th>
                <th className="px-3 py-2 font-semibold">Trend</th>
                <th className="px-5 py-2 font-semibold">Demo note</th>
              </tr>
            </thead>
            <tbody>
              {sectors.map((s) => (
                <tr key={s.id} className="border-b border-line-light">
                  <td className="px-5 py-2 font-medium text-ink">{s.sector}</td>
                  <td className="px-3 py-2 font-mono text-ink-secondary">{s.exposureMM}</td>
                  <td className="px-3 py-2 text-ink-secondary">{s.sharePct}%</td>
                  <td className={cx('px-3 py-2 font-semibold', s.nplPct >= 6 ? 'text-error' : s.nplPct >= 4 ? 'text-warning' : 'text-success')}>{s.nplPct}%</td>
                  <td className="px-3 py-2">
                    <StatusBadge status={s.trend} tone={s.trend === 'Rising' ? 'overdue' : s.trend === 'Falling' ? 'active' : 'planning'} />
                  </td>
                  <td className="max-w-96 px-5 py-2 text-[11px] leading-relaxed text-ink-secondary">{s.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardBody>
      </Card>
    </div>
  )

  const interconnectednessTab = (
    <div className="space-y-4">
      <Card>
        <CardHeader
          title="Common third-party / provider exposures"
          subtitle={<span className="flex items-center gap-2">Fictional providers (§17.5) — shared dependencies across the demo portfolio <DemoPill /></span>}
          action={<button type="button" className="cursor-pointer text-xs font-semibold text-primary-surface hover:underline" onClick={() => navigate('/app/specialist/cybersecurity')}>Cyber supervision →</button>}
        />
        <CardBody className="p-0">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-line text-[10px] uppercase tracking-wide text-ink-tertiary">
                <th className="px-5 py-2 font-semibold">Provider (fictional)</th>
                <th className="px-3 py-2 font-semibold">Service</th>
                <th className="px-3 py-2 font-semibold">Criticality</th>
                <th className="px-3 py-2 font-semibold">Dependent institutions</th>
                <th className="px-5 py-2 font-semibold">Demo note</th>
              </tr>
            </thead>
            <tbody>
              {providers.map((p) => (
                <tr key={p.id} className="border-b border-line-light align-top">
                  <td className="px-5 py-2.5 font-medium text-ink">{p.provider}</td>
                  <td className="px-3 py-2.5 text-ink-secondary">{p.service}</td>
                  <td className="px-3 py-2.5">
                    <StatusBadge status={p.criticality} tone={p.criticality === 'Critical' ? 'overdue' : p.criticality === 'High' ? 'fieldwork' : 'planning'} />
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex flex-wrap gap-1">
                      {p.dependentInstitutionIds.map((id) => (
                        <button
                          key={id}
                          type="button"
                          className="cursor-pointer rounded-full bg-page px-2 py-0.5 text-[10px] font-medium text-primary-surface hover:bg-tint-blue"
                          onClick={() => navigate(`/app/institutions/${id}`)}
                        >
                          {instName(id)}
                        </button>
                      ))}
                    </div>
                  </td>
                  <td className="max-w-80 px-5 py-2.5 text-[11px] leading-relaxed text-ink-secondary">{p.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Interbank & interconnectedness view"
          subtitle={<span className="flex items-center gap-2">Fictional demo exposures (MRD millions) between supervised institutions <DemoPill /></span>}
          action={
            <button type="button" className="cursor-pointer text-xs font-semibold text-primary-surface hover:underline" onClick={() => openEntry('SR-2026-001')}>
              SR-2026-001 contagion entry →
            </button>
          }
        />
        <CardBody className="p-0">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-line text-[10px] uppercase tracking-wide text-ink-tertiary">
                <th className="px-5 py-2 font-semibold">From (exposed)</th>
                <th className="px-3 py-2 font-semibold">To (counterparty)</th>
                <th className="px-3 py-2 font-semibold">Amount (MRD m)</th>
                <th className="px-3 py-2 font-semibold">Kind</th>
                <th className="px-5 py-2 font-semibold">Demo note</th>
              </tr>
            </thead>
            <tbody>
              {interbank.map((e) => (
                <tr key={e.id} className={cx('border-b border-line-light', e.note?.includes('SR-2026-001') && 'bg-tint-red/40')}>
                  <td className="px-5 py-2">
                    <button type="button" className="cursor-pointer font-medium text-primary hover:underline" onClick={() => navigate(`/app/institutions/${e.fromInstitutionId}`)}>
                      {instName(e.fromInstitutionId)}
                    </button>
                  </td>
                  <td className="px-3 py-2">
                    <button type="button" className="cursor-pointer font-medium text-primary hover:underline" onClick={() => navigate(`/app/institutions/${e.toInstitutionId}`)}>
                      {instName(e.toInstitutionId)}
                    </button>
                  </td>
                  <td className="px-3 py-2 font-mono text-ink-secondary">{e.amountMM}</td>
                  <td className="px-3 py-2 text-ink-secondary">{e.kind}</td>
                  <td className="max-w-96 px-5 py-2 text-[11px] leading-relaxed text-ink-secondary">{e.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardBody>
      </Card>
      <p className="text-[11px] text-ink-tertiary">
        Rows shaded red feed the systemic-risk watchlist entry SR-2026-001 (Vanguard restructuring contagion).
        All exposures are fictional demo figures.
      </p>
    </div>
  )

  const systemicTab = (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Watchlist entries" value={systemic.length} icon={Share2} tone="blue" footer="§13.2 systemic-risk watchlist" />
        <StatCard label="Critical / High" value={systemic.filter((s) => s.severity === 'Critical' || s.severity === 'High').length} icon={TriangleAlert} tone="red" footer="Illustrative demo severities" />
        <StatCard label="Escalated" value={systemic.filter((s) => s.status === 'Escalated').length} icon={Activity} tone="orange" footer="Escalated for supervisory attention" />
        <StatCard label="Scenarios rehearsed" value={scenarios.filter((s) => s.status !== 'Draft').length} icon={FlaskConical} tone="purple" footer="Simulated runs (demo) — never official" onClick={() => switchTab('scenarios')} />
      </div>

      <DataTable<SystemicRiskEntry>
        columns={systemicColumns}
        data={systemic}
        title="Systemic-risk watchlist (§13.2)"
        headerAction={
          <button type="button" className="cursor-pointer text-xs font-semibold text-primary-surface hover:underline" onClick={() => navigate('/app/systemic-risk')}>
            Open the Systemic Risk page →
          </button>
        }
        getRowId={(row) => row.id}
        onRowClick={(row) => openEntry(row.reference)}
        initialPageSize={10}
        emptyTitle="No systemic-risk entries"
        emptyDescription="The demo watchlist seeds four entries (SR-2026-001…004)."
      />
    </div>
  )

  const scenariosTab = (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {scenarios.map((s) => (
          <Card key={s.id} hoverable className="flex cursor-pointer flex-col p-5" onClick={() => openScenario(s.reference)}>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <StatusBadge status={s.severity} tone={s.severity === 'Severe' ? 'overdue' : s.severity === 'Adverse' ? 'fieldwork' : 'planning'} />
              <StatusBadge status={s.status} tone={SCENARIO_STATUS_TONES[s.status]} />
              <span className="ml-auto font-mono text-[10px] font-semibold text-ink-tertiary">{s.reference}</span>
            </div>
            <p className="text-sm font-semibold text-ink">{s.name}</p>
            <p className="mt-1.5 flex-1 text-xs leading-relaxed text-ink-secondary">{s.description}</p>
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <Sparkles className="h-3 w-3 text-accent-dark" aria-hidden="true" />
              <span className="text-[10px] text-ink-tertiary">
                {s.impacts.length} illustrative impacts · open for the full simulation (demo)
              </span>
            </div>
          </Card>
        ))}
      </div>
      <p className="text-[11px] text-ink-tertiary">
        Macroprudential scenarios are SIMULATED demo artefacts (§17.4) built over the fictional story-world; the
        §8.4 institution-level stress runs live under Prudential → Stress Testing.
      </p>
    </div>
  )

  const intelReportsTab = (
    <div className="space-y-4">
      {cycle && (
        <Card className="border-accent/40">
          <CardHeader
            title={cycle.title}
            subtitle={
              <span className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[10px] font-semibold text-primary">{cycle.reference}</span>
                <StatusBadge status={cycle.status} tone="fieldwork" />
                {cycle.themes.map((t) => (
                  <span key={t} className="rounded-full bg-page px-2 py-0.5 text-[10px] font-semibold text-ink-secondary">{t}</span>
                ))}
                <DemoPill label="Fictional / anonymised demo text" />
              </span>
            }
          />
          <CardBody>
            <p className="text-xs leading-relaxed text-ink-secondary">{cycle.scopeText}</p>
            <p className="mt-2 rounded-lg bg-accent/10 p-2.5 text-[11px] leading-relaxed text-ink-secondary">{cycle.fictionalNotice}</p>
            <div className="mt-3">
              <SourceLinks links={cycle.sourceLinks} title="Cycle anchors (live demo records)" />
            </div>
          </CardBody>
        </Card>
      )}

      <DataTable<IntelligenceReport>
        columns={irColumns}
        data={intelReports}
        title="Intelligence reports (§13.2)"
        headerAction={
          <div className="flex items-center gap-3">
            <span className="text-xs text-ink-secondary">{intelReports.length} reports · demo data</span>
            {canManageReports ? (
              <Button variant="primary" size="sm" iconLeft={<Plus className="h-3.5 w-3.5" />} onClick={() => setGenerateOpen(true)}>
                Generate draft intelligence report
              </Button>
            ) : (
              <span className="text-[10px] text-ink-tertiary">Draft generation needs the manage-reports demo permission (§19).</span>
            )}
          </div>
        }
        getRowId={(row) => row.id}
        onRowClick={(row) => openIr(row.reference)}
        initialPageSize={10}
        emptyTitle="No intelligence reports"
        emptyDescription="Generate a draft from the Q4 2026 thematic cycle (demo)."
      />
    </div>
  )

  return (
    <div>
      <PageHeader
        title="Industry Intelligence"
        subtitle={
          <span className="flex flex-wrap items-center gap-x-2">
            <span>Banking-industry aggregates, interconnectedness and systemic risk over the one demo story-world (Spec §13.2)</span>
            <DemoPill />
          </span>
        }
        actions={
          <>
            <Button variant="outline" iconLeft={<Globe className="h-3.5 w-3.5" />} onClick={() => navigate('/app/peer-benchmarking')}>
              Peer Benchmarking
            </Button>
            <Button variant="outline" iconLeft={<FileText className="h-3.5 w-3.5" />} onClick={() => navigate('/app/reports')}>
              Supervisory Reports
            </Button>
          </>
        }
      />

      {loadError ? (
        <EmptyState title="Intelligence data could not load" description="No real service was called — retry to reload the demo dataset." action={{ label: 'Retry', onClick: () => void load() }} />
      ) : overview === null ? (
        <LoadingSkeleton rows={8} className="rounded-xl border border-line bg-card" />
      ) : (
        <Tabs
          activeId={tab}
          onChange={switchTab}
          items={[
            { id: 'overview', label: 'Industry Overview', icon: <Globe className="h-3.5 w-3.5" aria-hidden="true" />, content: overviewTab },
            { id: 'peer-groups', label: 'Peer Groups', icon: <Layers className="h-3.5 w-3.5" aria-hidden="true" />, content: peerGroupsTab, count: peerGroups.length },
            { id: 'sector-exposure', label: 'Sector Exposure', icon: <Network className="h-3.5 w-3.5" aria-hidden="true" />, content: sectorTab },
            { id: 'interconnectedness', label: 'Interconnectedness', icon: <Share2 className="h-3.5 w-3.5" aria-hidden="true" />, content: interconnectednessTab },
            { id: 'systemic-risk', label: 'Systemic Risk', icon: <TriangleAlert className="h-3.5 w-3.5" aria-hidden="true" />, content: systemicTab, count: systemic.length },
            { id: 'scenarios', label: 'Macroprudential Scenarios', icon: <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />, content: scenariosTab },
            { id: 'intelligence-reports', label: 'Intelligence Reports', icon: <FileText className="h-3.5 w-3.5" aria-hidden="true" />, content: intelReportsTab, count: intelReports.length },
          ]}
        />
      )}

      {/* Systemic-risk entry drawer */}
      <Drawer open={Boolean(activeEntry)} onClose={() => openEntry(null)} title={activeEntry ? `${activeEntry.reference} — ${activeEntry.title}` : ''} width="560px">
        {activeEntry && <SystemicEntryDetail entry={activeEntry} />}
      </Drawer>

      {/* Scenario drawer (Journey E step 5) */}
      <Drawer open={Boolean(activeScenario)} onClose={() => openScenario(null)} title={activeScenario ? `${activeScenario.reference} — ${activeScenario.name}` : ''} width="560px">
        {activeScenario && <ScenarioDetail scenario={activeScenario} />}
      </Drawer>

      {/* Intelligence report drawer */}
      <Drawer open={Boolean(activeIr)} onClose={() => openIr(null)} title={activeIr ? `${activeIr.reference} — ${activeIr.title}` : ''} width="560px">
        {activeIr && <IntelligenceReportDetail report={activeIr} />}
      </Drawer>

      {/* Generate draft intelligence report (Journey E step 6) */}
      <Modal
        open={generateOpen}
        onClose={() => setGenerateOpen(false)}
        title="Generate draft intelligence report"
        description="Simulated generation from the demo story-world anchors (§17.4) — no real analysis is performed."
        size="lg"
        footer={
          <>
            <Button variant="ghost" onClick={() => setGenerateOpen(false)}>Cancel</Button>
            <Button variant="ai" loading={busy} iconLeft={<Sparkles className="h-3.5 w-3.5" />} onClick={() => void runGenerate()}>
              Generate draft (demo)
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <TextInput
            label="Title"
            aria-label="Draft brief title"
            placeholder="e.g. Q4 2026 Thematic Intelligence Brief — AML & cyber resilience"
            value={genTitle}
            error={genErrors.title}
            onChange={(e) => setGenTitle(e.target.value)}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label="Period"
              aria-label="Draft brief period"
              options={['Q4 2026', 'Q3 2026', 'FY 2026'].map((p) => ({ value: p, label: p }))}
              value={genPeriod}
              onChange={(e) => setGenPeriod(e.target.value)}
            />
            <label className="flex items-end gap-2 pb-2 text-xs text-ink-secondary">
              <input type="checkbox" className="h-4 w-4" checked={genLinkCycle} onChange={(e) => setGenLinkCycle(e.target.checked)} />
              Anchor to {cycle?.reference ?? 'the thematic cycle'} (AML &amp; cyber resilience)
            </label>
          </div>
          <TextArea
            label="Summary"
            aria-label="Draft brief summary"
            rows={4}
            placeholder="Short summary of what the draft brief should cover (demo text — fictional/anonymised)."
            value={genSummary}
            error={genErrors.summary}
            onChange={(e) => setGenSummary(e.target.value)}
          />
          <p className="rounded-lg bg-accent/10 p-3 text-[11px] leading-relaxed text-ink-secondary">
            The draft is created as a prototype-session artefact labelled <span className="font-semibold">Draft</span>{' '}
            with a simulated-generation note. Thematic AML/cyber content is fictional and anonymised (§17.5);
            nothing is distributed.
          </p>
        </div>
      </Modal>
    </div>
  )
}

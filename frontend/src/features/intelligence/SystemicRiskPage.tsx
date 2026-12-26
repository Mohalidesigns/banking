import { useCallback, useMemo, useState } from 'react'
import { useLoadEffect , useSyncEffect } from '@/hooks/useLoadEffect'
import { useNavigate, useSearchParams } from 'react-router'
import type { ColumnDef } from '@tanstack/react-table'
import { Activity, FlaskConical, Globe, Share2, TriangleAlert } from 'lucide-react'
import { DataTable } from '@/components/data-display/DataTable'
import { LoadingSkeleton } from '@/components/feedback/States'
import { Button } from '@/components/ui/Button'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { Drawer } from '@/components/ui/Drawer'
import { PageHeader } from '@/components/ui/PageHeader'
import { StatCard } from '@/components/ui/StatCard'
import { StatusBadge, RiskBadge } from '@/components/ui/Badges'
import {
  DemoPill,
  ScenarioDetail,
  SystemicEntryDetail,
} from '@/features/intelligence/panels'
import { SCENARIO_STATUS_TONES, SYSTEMIC_STATUS_TONES } from '@/features/intelligence/tones'
import { intelligenceService } from '@/services/registry'
import type { MacroprudentialScenario, SystemicRiskEntry } from '@/types/intelligence'
import { formatDate } from '@/utils/datetime'
import { cx } from '@/utils/cx'

/**
 * Systemic Risk (Spec §13.2 systemic-risk watchlist, Phase 5B) —
 * /app/systemic-risk. The dedicated sidebar destination for the systemic-risk
 * watchlist and the macroprudential scenario library; the same content is
 * reachable from the Industry Intelligence tabs (shared panels, one dataset).
 * `?entry=SR-…` and `?scenario=MPS-…` deep links open the drawers.
 * Every severity, likelihood/impact pair and simulated impact figure is
 * illustrative demo data over the fictional story-world (§17.5) — never
 * official macroprudential analysis (§17.4).
 */

export function SystemicRiskPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()

  const [systemic, setSystemic] = useState<SystemicRiskEntry[] | null>(null)
  const [scenarios, setScenarios] = useState<MacroprudentialScenario[]>([])

  const entryParam = searchParams.get('entry')
  const scenarioParam = searchParams.get('scenario')
  const [activeEntryRef, setActiveEntryRef] = useState<string | null>(entryParam)
  const [activeScenarioRef, setActiveScenarioRef] = useState<string | null>(scenarioParam)

  const load = useCallback(async () => {
    const [sr, sc] = await Promise.all([
      intelligenceService.systemicWatchlist(),
      intelligenceService.scenarios(),
    ])
    setSystemic(sr)
    setScenarios(sc)
  }, [])

  useLoadEffect(load)

  useSyncEffect(() => {
    if (entryParam) setActiveEntryRef(entryParam)
  }, [entryParam])
  useSyncEffect(() => {
    if (scenarioParam) setActiveScenarioRef(scenarioParam)
  }, [scenarioParam])

  const activeEntry = useMemo(
    () => systemic?.find((s) => s.reference === activeEntryRef || s.id === activeEntryRef) ?? null,
    [systemic, activeEntryRef],
  )
  const activeScenario = useMemo(
    () => scenarios.find((s) => s.reference === activeScenarioRef || s.id === activeScenarioRef) ?? null,
    [scenarios, activeScenarioRef],
  )

  const openEntry = (ref: string | null) => {
    setActiveEntryRef(ref)
    setSearchParams(ref ? { entry: ref } : {}, { replace: true })
  }
  const openScenario = (ref: string | null) => {
    setActiveScenarioRef(ref)
    setSearchParams(ref ? { scenario: ref } : {}, { replace: true })
  }

  const columns = useMemo<Array<ColumnDef<SystemicRiskEntry, unknown>>>(
    () => [
      {
        accessorKey: 'reference',
        header: 'Ref',
        cell: ({ row }) => <span className="font-mono text-[11px] font-semibold text-primary">{row.original.reference}</span>,
      },
      {
        accessorKey: 'title',
        header: 'Systemic risk entry',
        cell: ({ row }) => <span className="line-clamp-2 max-w-96 text-[13px] text-ink">{row.original.title}</span>,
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

  const entries = systemic ?? []

  return (
    <div>
      <PageHeader
        title="Systemic Risk"
        subtitle={
          <span className="flex flex-wrap items-center gap-x-2">
            <span>Systemic-risk watchlist and macroprudential scenarios over the demo portfolio (Spec §13.2)</span>
            <DemoPill label="Illustrative demo data — never official analysis" />
          </span>
        }
        actions={
          <Button variant="outline" iconLeft={<Globe className="h-3.5 w-3.5" />} onClick={() => navigate('/app/intelligence?tab=systemic-risk')}>
            Industry Intelligence
          </Button>
        }
      />

      {systemic === null ? (
        <LoadingSkeleton rows={6} className="rounded-xl border border-line bg-card" />
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Watchlist entries" value={entries.length} icon={Share2} tone="blue" footer="§13.2 systemic-risk watchlist" />
            <StatCard
              label="Critical / High severity"
              value={entries.filter((s) => s.severity === 'Critical' || s.severity === 'High').length}
              icon={TriangleAlert}
              tone="red"
              footer="Illustrative demo severities"
            />
            <StatCard
              label="Escalated entries"
              value={entries.filter((s) => s.status === 'Escalated').length}
              icon={Activity}
              tone="orange"
              footer="Escalated for supervisory attention"
            />
            <StatCard label="Macroprudential scenarios" value={scenarios.length} icon={FlaskConical} tone="purple" footer="Simulated runs (demo) — never official" />
          </div>

          <DataTable<SystemicRiskEntry>
            columns={columns}
            data={entries}
            title="Systemic-risk watchlist"
            headerAction={<span className="text-xs text-ink-secondary">{entries.length} entries · fictional demo story-world</span>}
            getRowId={(row) => row.id}
            onRowClick={(row) => openEntry(row.reference)}
            onRetry={() => void load()}
            initialPageSize={10}
            emptyTitle="No systemic-risk entries"
            emptyDescription="The demo watchlist seeds four entries (SR-2026-001…004)."
          />

          <Card>
            <CardHeader
              title="Macroprudential scenarios (Journey E step 5)"
              subtitle={<span className="flex items-center gap-2">Simulated portfolio scenarios over the demo story-world <DemoPill label="Simulated — never official results" /></span>}
              action={
                <button type="button" className="cursor-pointer text-xs font-semibold text-primary-surface hover:underline" onClick={() => navigate('/app/prudential/stress-testing')}>
                  Institution stress runs (§8.4) →
                </button>
              }
            />
            <CardBody>
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                {scenarios.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className={cx(
                      'cursor-pointer rounded-lg border border-line p-4 text-left transition-colors hover:border-primary-surface hover:bg-tint-blue',
                    )}
                    onClick={() => openScenario(s.reference)}
                  >
                    <span className="mb-2 flex flex-wrap items-center gap-2">
                      <StatusBadge status={s.severity} tone={s.severity === 'Severe' ? 'overdue' : s.severity === 'Adverse' ? 'fieldwork' : 'planning'} />
                      <StatusBadge status={s.status} tone={SCENARIO_STATUS_TONES[s.status]} />
                      <span className="ml-auto font-mono text-[10px] font-semibold text-ink-tertiary">{s.reference}</span>
                    </span>
                    <span className="block text-sm font-semibold text-ink">{s.name}</span>
                    <span className="mt-1 block text-xs leading-relaxed text-ink-secondary line-clamp-3">{s.description}</span>
                  </button>
                ))}
              </div>
            </CardBody>
          </Card>
        </div>
      )}

      <Drawer open={Boolean(activeEntry)} onClose={() => openEntry(null)} title={activeEntry ? `${activeEntry.reference} — ${activeEntry.title}` : ''} width="560px">
        {activeEntry && <SystemicEntryDetail entry={activeEntry} />}
      </Drawer>

      <Drawer open={Boolean(activeScenario)} onClose={() => openScenario(null)} title={activeScenario ? `${activeScenario.reference} — ${activeScenario.name}` : ''} width="560px">
        {activeScenario && <ScenarioDetail scenario={activeScenario} />}
      </Drawer>
    </div>
  )
}

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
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
import { Download, EyeOff, Globe, Layers, Lock, TrendingUp } from 'lucide-react'
import { CHART_COLORS, tooltipStyle } from '@/components/charts/chartTheme'
import { LoadingSkeleton } from '@/components/feedback/States'
import { toast } from '@/components/feedback/toastStore'
import { Select } from '@/components/forms/FormControls'
import { Button } from '@/components/ui/Button'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { can } from '@/config/roles'
import { useActor } from '@/hooks/useActor'
import { DemoPill } from '@/features/intelligence/panels'
import { intelligenceService } from '@/services/mock/MockIntelligenceService'
import type { BenchmarkComparison, BenchmarkIndicatorSpec, PeerGroup } from '@/types/intelligence'
import { exportCsv } from '@/utils/exportCsv'
import { cx } from '@/utils/cx'

/**
 * Peer Benchmarking (Spec §13.3, Phase 5B) — /app/peer-benchmarking.
 * Define peer groups (category/size/business model/jurisdiction/systemic
 * importance — the §13.2 groups, one dataset), select indicators, compare
 * institutions against median/quartiles/distribution and review period
 * trends. Statistics are DERIVED from the same institution snapshots the
 * whole prototype uses; every figure is illustrative demo data.
 *
 * CONFIDENTIALITY (§13.3): groups with fewer than three members mask
 * institution names and suppress distribution statistics so identifiable
 * institution data is never exposed through small-group comparisons; the
 * page states the rule wherever it bites.
 */

const CHART_LINE_COLORS = [CHART_COLORS.primary, CHART_COLORS.error, CHART_COLORS.info, CHART_COLORS.warning, CHART_COLORS.purple, CHART_COLORS.accent]

export function PeerBenchmarkingPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const actor = useActor()

  const [groups, setGroups] = useState<PeerGroup[] | null>(null)
  const [indicators, setIndicators] = useState<BenchmarkIndicatorSpec[]>([])
  const [periods, setPeriods] = useState<string[]>([])
  const [groupRef, setGroupRef] = useState<string>(searchParams.get('group') ?? 'PG-LARGE')
  const [period, setPeriod] = useState<string>('')
  const [selected, setSelected] = useState<string[]>(['CAR', 'NPL', 'LCR'])
  const [comparison, setComparison] = useState<BenchmarkComparison | null>(null)

  const loadStatic = useCallback(async () => {
    const [g, ind, p] = await Promise.all([
      intelligenceService.listPeerGroups(),
      intelligenceService.benchmarkIndicators(),
      intelligenceService.periodLabels(),
    ])
    setGroups(g)
    setIndicators(ind)
    setPeriods(p)
    setPeriod((prev) => prev || p[p.length - 1] || '')
  }, [])

  useEffect(() => {
    void loadStatic()
  }, [loadStatic])

  const compute = useCallback(async () => {
    if (!groupRef || selected.length === 0) {
      setComparison(null)
      return
    }
    const result = await intelligenceService.benchmark(groupRef, selected, period || undefined)
    setComparison(result ?? null)
  }, [groupRef, selected, period])

  useEffect(() => {
    void compute()
  }, [compute])

  const pickGroup = (ref: string) => {
    setGroupRef(ref)
    setSearchParams(ref === 'PG-LARGE' ? {} : { group: ref }, { replace: true })
  }

  const toggleIndicator = (code: string) => {
    setSelected((prev) => (prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]))
  }

  const indicatorByCode = useMemo(
    () => new Map<string, BenchmarkIndicatorSpec>(indicators.map((i) => [i.code, i])),
    [indicators],
  )

  const barData = useMemo(() => {
    if (!comparison) return []
    return comparison.institutions.map((inst) => {
      const row: Record<string, string | number> = { name: inst.displayName }
      comparison.indicatorCodes.forEach((code) => {
        row[indicatorByCode.get(code)?.label ?? code] = inst.values[code] ?? 0
      })
      return row
    })
  }, [comparison, indicatorByCode])

  const trendData = useMemo(() => {
    if (!comparison) return []
    const labels = comparison.trend[comparison.indicatorCodes[0]]?.map((p) => p.periodLabel) ?? []
    return labels.map((label, i) => {
      const row: Record<string, string | number> = { periodLabel: label }
      comparison.indicatorCodes.forEach((code) => {
        const series = comparison.trend[code]
        row[`${code} median`] = series?.[i]?.median ?? 0
      })
      return row
    })
  }, [comparison])

  const handleExport = () => {
    if (!can(actor.actorRole, 'export')) {
      toast.warning('Export not permitted', `The "${actor.actorRole}" demo role cannot export (Spec §19).`)
      return
    }
    if (!comparison) return
    exportCsv(
      'atheris-reg-peer-benchmarking-demo.csv',
      ['Peer group', 'Period', 'Institution', ...comparison.indicatorCodes.map((c) => indicatorByCode.get(c)?.label ?? c)],
      comparison.institutions.map((inst) => [
        comparison.peerGroupName,
        comparison.periodLabel,
        inst.suppressed ? inst.displayName : inst.displayName,
        ...comparison.indicatorCodes.map((c) => inst.values[c] ?? ''),
      ]),
    )
    toast.success('Export ready', 'Authorised comparison exported — prototype CSV, fictional demo data (masked rows stay masked).')
  }

  return (
    <div>
      <PageHeader
        title="Peer Benchmarking"
        subtitle={
          <span className="flex flex-wrap items-center gap-x-2">
            <span>Compare institutions by peer group and indicator with median/quartile statistics (Spec §13.3)</span>
            <DemoPill />
          </span>
        }
        actions={
          <>
            <Button variant="outline" iconLeft={<Globe className="h-3.5 w-3.5" />} onClick={() => navigate('/app/intelligence?tab=peer-groups')}>
              Industry Intelligence
            </Button>
            <Button variant="outline" iconLeft={<Download className="h-3.5 w-3.5" />} onClick={handleExport}>
              Export comparison
            </Button>
          </>
        }
      />

      {groups === null ? (
        <LoadingSkeleton rows={8} className="rounded-xl border border-line bg-card" />
      ) : (
        <div className="space-y-5">
          {/* Controls */}
          <Card>
            <CardBody>
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                <Select
                  label="Peer group (§13.3 definition)"
                  aria-label="Peer group"
                  options={groups.map((g) => ({ value: g.reference, label: `${g.name} (${g.basis}, ${g.memberInstitutionIds.length})` }))}
                  value={groupRef}
                  onChange={(e) => pickGroup(e.target.value)}
                />
                <Select
                  label="Reporting period"
                  aria-label="Benchmarking period"
                  options={[...periods].reverse().map((p) => ({ value: p, label: p }))}
                  value={period}
                  onChange={(e) => setPeriod(e.target.value)}
                />
                <div>
                  <p className="text-sm font-medium text-gray-700">Indicators</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {indicators.map((ind) => {
                      const on = selected.includes(ind.code)
                      return (
                        <button
                          key={ind.code}
                          type="button"
                          aria-pressed={on}
                          title={ind.description}
                          className={cx(
                            'cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors',
                            on ? 'border-primary bg-primary text-white' : 'border-line bg-card text-ink-secondary hover:border-primary-surface',
                          )}
                          onClick={() => toggleIndicator(ind.code)}
                        >
                          {ind.code}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>
              {comparison && (
                <p
                  className={cx(
                    'mt-3 flex items-start gap-1.5 rounded-lg p-2.5 text-[11px] leading-relaxed',
                    comparison.institutions.some((i) => i.suppressed) ? 'bg-tint-orange text-warning' : 'bg-page text-ink-secondary',
                  )}
                >
                  {comparison.institutions.some((i) => i.suppressed) ? (
                    <EyeOff className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  )}
                  {comparison.confidentialityNote}
                </p>
              )}
            </CardBody>
          </Card>

          {comparison === null ? (
            <Card>
              <CardBody>
                <p className="py-8 text-center text-sm text-ink-secondary">
                  Select at least one indicator to compute the demo comparison.
                </p>
              </CardBody>
            </Card>
          ) : (
            <>
              {/* Comparison table with median/quartile rows */}
              <Card>
                <CardHeader
                  title={`${comparison.peerGroupName} — ${comparison.periodLabel}`}
                  subtitle={<span className="flex items-center gap-2">Values derived from the shared demo snapshots <DemoPill /></span>}
                  action={<span className="text-[11px] text-ink-secondary">{comparison.institutions.length} institutions</span>}
                />
                <CardBody className="p-0">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-line text-[10px] uppercase tracking-wide text-ink-tertiary">
                        <th className="px-5 py-2 font-semibold">Institution</th>
                        {comparison.indicatorCodes.map((code) => (
                          <th key={code} className="px-3 py-2 font-semibold">
                            {indicatorByCode.get(code)?.label ?? code}
                            <span className="ml-1 font-normal normal-case">({indicatorByCode.get(code)?.unit})</span>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {comparison.institutions.map((inst) => (
                        <tr key={inst.institutionId} className="border-b border-line-light">
                          <td className="px-5 py-2">
                            <span className={cx('font-medium', inst.suppressed ? 'text-ink-secondary italic' : 'text-ink')}>
                              {inst.displayName}
                            </span>
                            {inst.suppressed && <span className="ml-2 rounded-full bg-tint-orange px-1.5 py-0.5 text-[9px] font-semibold text-warning">masked (§13.3)</span>}
                          </td>
                          {comparison.indicatorCodes.map((code) => (
                            <td key={code} className="px-3 py-2 font-mono text-ink-secondary">
                              {inst.values[code] ?? '—'}
                            </td>
                          ))}
                        </tr>
                      ))}
                      {(['median', 'q1', 'q3', 'min', 'max'] as const).map((stat) => (
                        <tr key={stat} className={cx('border-b border-line-light', stat === 'median' && 'bg-tint-blue/60 font-semibold')}>
                          <td className="px-5 py-2 text-[11px] uppercase tracking-wide text-ink-secondary">
                            {stat === 'median' ? 'Median' : stat === 'q1' ? 'Lower quartile (Q1)' : stat === 'q3' ? 'Upper quartile (Q3)' : stat === 'min' ? 'Minimum' : 'Maximum'}
                          </td>
                          {comparison.indicatorCodes.map((code) => {
                            const s = comparison.stats.find((x) => x.code === code)
                            return (
                              <td key={code} className="px-3 py-2 font-mono text-ink-secondary">
                                {s?.suppressed ? 'Suppressed (§13.3)' : (s?.[stat] ?? '—')}
                              </td>
                            )
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </CardBody>
              </Card>

              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                {/* Institution comparison bars */}
                <Card>
                  <CardHeader title="Institution comparison" subtitle={<span className="flex items-center gap-2">Selected indicators, {comparison.periodLabel} <DemoPill /></span>} />
                  <CardBody>
                    <div className="h-72">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={barData} role="img" aria-label={`Peer comparison bars for ${comparison.peerGroupName}. Illustrative demo data.`}>
                          <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} />
                          <XAxis dataKey="name" tick={{ fontSize: 10, fill: CHART_COLORS.axis }} interval={0} angle={-12} textAnchor="end" height={56} />
                          <YAxis tick={{ fontSize: 11, fill: CHART_COLORS.axis }} />
                          <Tooltip {...tooltipStyle} />
                          <Legend wrapperStyle={{ fontSize: 11 }} />
                          {comparison.indicatorCodes.map((code, i) => (
                            <Bar
                              key={code}
                              dataKey={indicatorByCode.get(code)?.label ?? code}
                              fill={CHART_LINE_COLORS[i % CHART_LINE_COLORS.length]}
                              radius={[3, 3, 0, 0]}
                            />
                          ))}
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </CardBody>
                </Card>

                {/* Period trends of group medians */}
                <Card>
                  <CardHeader
                    title="Period trends (group medians)"
                    subtitle={<span className="flex items-center gap-2">Eight demo quarters, median per period <DemoPill /></span>}
                    action={
                      <button type="button" className="cursor-pointer text-xs font-semibold text-primary-surface hover:underline" onClick={() => navigate('/app/prudential/indicators')}>
                        Prudential indicators →
                      </button>
                    }
                  />
                  <CardBody>
                    <div className="h-72">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={trendData} role="img" aria-label={`Group median trends for ${comparison.peerGroupName}. Illustrative demo data.`}>
                          <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} />
                          <XAxis dataKey="periodLabel" tick={{ fontSize: 10, fill: CHART_COLORS.axis }} />
                          <YAxis tick={{ fontSize: 11, fill: CHART_COLORS.axis }} />
                          <Tooltip {...tooltipStyle} />
                          <Legend wrapperStyle={{ fontSize: 11 }} />
                          {comparison.indicatorCodes.map((code, i) => (
                            <Line
                              key={code}
                              type="monotone"
                              dataKey={`${code} median`}
                              stroke={CHART_LINE_COLORS[i % CHART_LINE_COLORS.length]}
                              strokeWidth={2}
                              dot={{ r: 2 }}
                            />
                          ))}
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </CardBody>
                </Card>
              </div>

              {/* Distribution cards */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {comparison.stats.map((s) => {
                  const ind = indicatorByCode.get(s.code)
                  return (
                    <Card key={s.code} className="p-5">
                      <div className="mb-2 flex items-center gap-2">
                        <Layers className="h-4 w-4 text-primary-surface" aria-hidden="true" />
                        <p className="text-sm font-semibold text-ink">{ind?.label ?? s.code}</p>
                        <span className="ml-auto text-[10px] text-ink-tertiary">n = {s.count}</span>
                      </div>
                      {s.suppressed ? (
                        <p className="flex items-start gap-1.5 rounded-lg bg-tint-orange p-2.5 text-[11px] leading-relaxed text-warning">
                          <EyeOff className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          Distribution suppressed — fewer than three members; publishing median/quartiles could
                          expose identifiable institution data (§13.3 confidentiality).
                        </p>
                      ) : (
                        <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                          <div className="flex justify-between"><dt className="text-ink-secondary">Median</dt><dd className="font-mono font-semibold text-ink">{s.median}{ind?.unit === '%' ? '%' : ''}</dd></div>
                          <div className="flex justify-between"><dt className="text-ink-secondary">Q1</dt><dd className="font-mono text-ink-secondary">{s.q1}</dd></div>
                          <div className="flex justify-between"><dt className="text-ink-secondary">Q3</dt><dd className="font-mono text-ink-secondary">{s.q3}</dd></div>
                          <div className="flex justify-between"><dt className="text-ink-secondary">Range</dt><dd className="font-mono text-ink-secondary">{s.min} – {s.max}</dd></div>
                        </dl>
                      )}
                      {ind && <p className="mt-2 text-[10px] leading-relaxed text-ink-tertiary">{ind.description} {ind.higherIsBetter ? 'Higher is better.' : 'Lower is better.'} Illustrative demo data.</p>}
                    </Card>
                  )
                })}
              </div>

              <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-ink-tertiary">
                <TrendingUp className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                All benchmarking figures are illustrative demo data derived from the fictional §17.5
                story-world snapshots — never real statistics. Export is limited to authorised demo roles
                (Spec §19) and masked rows stay masked in the export.
              </p>
            </>
          )}
        </div>
      )}
    </div>
  )
}

import type { ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { Lock } from 'lucide-react'
import { StatusBadge, RiskBadge, type StatusTone } from '@/components/ui/Badges'
import type {
  IntelligenceReport,
  MacroprudentialScenario,
  ReportSourceRef,
  ReportStatus,
  SystemicRiskEntry,
} from '@/types/intelligence'
import { formatDate } from '@/utils/datetime'
import { cx } from '@/utils/cx'

/**
 * Shared panels for the §13 intelligence screens (Phase 5B). Keeps the
 * honesty labelling in one place: every demo figure carries the
 * "Illustrative demo data" pill, every simulated generation the
 * "(demo)" label, and unresolved references render as labelled chips —
 * never broken links.
 */

/** Small uppercase honesty pill (Spec §17.5). */
export function DemoPill({ label = 'Illustrative demo data' }: { label?: string }) {
  return (
    <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-accent-dark">
      {label}
    </span>
  )
}

export const REPORT_STATUS_TONES: Record<ReportStatus, StatusTone> = {
  Draft: 'draft',
  'In Review': 'fieldwork',
  Approved: 'active',
  Returned: 'overdue',
  'Generated (demo)': 'reporting',
}

export const INTEL_REPORT_TONES: Record<IntelligenceReport['status'], StatusTone> = {
  Draft: 'draft',
  'Generated (demo)': 'reporting',
  'Published (demo)': 'completed',
}

export const SCENARIO_STATUS_TONES: Record<MacroprudentialScenario['status'], StatusTone> = {
  Draft: 'draft',
  'Run (demo)': 'reporting',
  'Approved (demo)': 'completed',
}

export const SYSTEMIC_STATUS_TONES: Record<SystemicRiskEntry['status'], StatusTone> = {
  Monitoring: 'planning',
  Escalated: 'overdue',
  Mitigating: 'fieldwork',
  Closed: 'closed',
}

/** A single story-reference chip: navigates when a live route exists. */
export function SourceRefChip({ source }: { source: ReportSourceRef }) {
  const navigate = useNavigate()
  if (source.link) {
    const link = source.link
    return (
      <button
        type="button"
        title={`${source.kind}: ${source.label}`}
        className="cursor-pointer rounded-full bg-page px-2 py-0.5 font-mono text-[10px] font-semibold text-primary-surface transition-colors hover:bg-tint-blue"
        onClick={(e) => {
          e.stopPropagation()
          navigate(link)
        }}
      >
        {source.ref} →
      </button>
    )
  }
  return (
    <span
      title={`${source.kind}: ${source.label} — reference label only (no demo route)`}
      className="inline-flex cursor-help items-center gap-1 rounded-full bg-gray-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-gray-600"
    >
      <Lock className="h-2.5 w-2.5" aria-hidden="true" />
      {source.ref}
    </span>
  )
}

export function SourceLinks({ links, title }: { links: ReportSourceRef[]; title?: string }) {
  if (links.length === 0) return null
  return (
    <div>
      {title && <h4 className="mb-1.5 text-xs font-semibold text-ink">{title}</h4>}
      <div className="flex flex-wrap gap-1.5">
        {links.map((s) => (
          <SourceRefChip key={s.id} source={s} />
        ))}
      </div>
    </div>
  )
}

/** Systemic-risk watchlist entry detail (shared by the intelligence
 *  Systemic Risk tab and the /app/systemic-risk page). */
export function SystemicEntryDetail({ entry }: { entry: SystemicRiskEntry }) {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <RiskBadge rating={entry.severity} />
        <StatusBadge status={entry.status} tone={SYSTEMIC_STATUS_TONES[entry.status]} />
        <span className="rounded-full bg-page px-2 py-0.5 text-[10px] font-semibold text-ink-secondary">
          {entry.domain}
        </span>
        <DemoPill />
      </div>

      <div className="grid grid-cols-2 gap-3 text-xs">
        <div>
          <p className="text-[10px] uppercase tracking-wide text-ink-tertiary">Likelihood</p>
          <p className="mt-0.5 font-semibold text-ink">{entry.likelihood}</p>
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-wide text-ink-tertiary">Impact</p>
          <p className="mt-0.5 font-semibold text-ink">{entry.impact}</p>
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-wide text-ink-tertiary">Raised</p>
          <p className="mt-0.5 text-ink-secondary">{formatDate(entry.raisedDate)}</p>
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-wide text-ink-tertiary">Last reviewed</p>
          <p className="mt-0.5 text-ink-secondary">{formatDate(entry.lastReviewed)}</p>
        </div>
      </div>

      <section>
        <h4 className="mb-1 text-xs font-semibold text-ink">Assessment</h4>
        <p className="rounded-lg bg-page p-3 text-xs leading-relaxed text-ink-secondary">{entry.description}</p>
      </section>

      <section>
        <h4 className="mb-1.5 text-xs font-semibold text-ink">Early-warning indicators watched</h4>
        <ul className="space-y-1">
          {entry.indicators.map((ind) => (
            <li key={ind} className="flex items-start gap-1.5 text-xs text-ink-secondary">
              <span aria-hidden="true" className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
              {ind}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h4 className="mb-1 text-xs font-semibold text-ink">Mitigation posture</h4>
        <p className="rounded-lg bg-page p-3 text-xs leading-relaxed text-ink-secondary">{entry.mitigation}</p>
      </section>

      <SourceLinks links={entry.sourceLinks} title="Linked demo records (§13.2 story anchors)" />
    </div>
  )
}

/** Macroprudential scenario detail (Journey E step 5). */
export function ScenarioDetail({ scenario }: { scenario: MacroprudentialScenario }) {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge
          status={scenario.severity}
          tone={scenario.severity === 'Severe' ? 'overdue' : scenario.severity === 'Adverse' ? 'fieldwork' : 'planning'}
        />
        <StatusBadge status={scenario.status} tone={SCENARIO_STATUS_TONES[scenario.status]} />
        {scenario.lastRunAt && (
          <span className="text-[10px] text-ink-tertiary">Last demo run {formatDate(scenario.lastRunAt)}</span>
        )}
        <DemoPill label="Simulated — never official results" />
      </div>

      <p className="rounded-lg bg-page p-3 text-xs leading-relaxed text-ink-secondary">{scenario.description}</p>

      <section>
        <h4 className="mb-1.5 text-xs font-semibold text-ink">Assumptions (demo)</h4>
        <ul className="space-y-1">
          {scenario.assumptions.map((a) => (
            <li key={a} className="flex items-start gap-1.5 text-xs text-ink-secondary">
              <span aria-hidden="true" className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-primary-surface" />
              {a}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h4 className="mb-1.5 text-xs font-semibold text-ink">Illustrative simulated impacts</h4>
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-line text-[10px] uppercase tracking-wide text-ink-tertiary">
              <th className="py-1.5 pr-2 font-semibold">Metric</th>
              <th className="py-1.5 pr-2 font-semibold">Baseline</th>
              <th className="py-1.5 pr-2 font-semibold">Stressed</th>
              <th className="py-1.5 font-semibold">Delta</th>
            </tr>
          </thead>
          <tbody>
            {scenario.impacts.map((i) => (
              <tr key={i.metric} className="border-b border-line-light">
                <td className="py-1.5 pr-2 text-ink">{i.metric}</td>
                <td className="py-1.5 pr-2 text-ink-secondary">{i.baseline}</td>
                <td className="py-1.5 pr-2 font-semibold text-ink">{i.stressed}</td>
                <td className={cx('py-1.5 font-semibold', i.delta.startsWith('-') || i.delta.startsWith('+') ? 'text-error' : 'text-warning')}>
                  {i.delta}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2 text-[10px] text-ink-tertiary">
          All figures are illustrative demo data simulated in the prototype session (§17.4) — never official
          macroprudential results.
        </p>
      </section>

      <SourceLinks links={scenario.sourceLinks} title="Linked demo records" />
    </div>
  )
}

/** Intelligence report detail drawer content. */
export function IntelligenceReportDetail({ report }: { report: IntelligenceReport }) {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={report.status} tone={INTEL_REPORT_TONES[report.status]} />
        <span className="rounded-full bg-page px-2 py-0.5 text-[10px] font-semibold text-ink-secondary">
          {report.theme} · {report.period}
        </span>
        <DemoPill />
      </div>

      <section>
        <h4 className="mb-1 text-xs font-semibold text-ink">Summary</h4>
        <p className="rounded-lg bg-page p-3 text-xs leading-relaxed text-ink-secondary">{report.summary}</p>
      </section>

      {report.highlights.length > 0 && (
        <section>
          <h4 className="mb-1.5 text-xs font-semibold text-ink">Highlights</h4>
          <ul className="space-y-1">
            {report.highlights.map((h) => (
              <li key={h} className="flex items-start gap-1.5 text-xs text-ink-secondary">
                <span aria-hidden="true" className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                {h}
              </li>
            ))}
          </ul>
        </section>
      )}

      {report.generatedByName && (
        <p className="text-[11px] text-ink-tertiary">
          {report.status === 'Draft' ? 'Drafted' : 'Generated'} by {report.generatedByName}
          {report.generatedAt ? ` · ${formatDate(report.generatedAt)}` : ''}
        </p>
      )}

      {report.generationNote && (
        <p className="rounded-lg border border-accent/40 bg-accent/10 p-3 text-[11px] leading-relaxed text-ink-secondary">
          {report.generationNote}
        </p>
      )}

      <SourceLinks links={report.sourceLinks} title="Simulated source references" />
    </div>
  )
}

export function SectionNote({ children }: { children: ReactNode }) {
  return <p className="mt-2 text-[10px] leading-relaxed text-ink-tertiary">{children}</p>
}

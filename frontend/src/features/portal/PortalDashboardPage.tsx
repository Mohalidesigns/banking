import { useCallback, useState } from 'react'
import { useLoadEffect } from '@/hooks/useLoadEffect'
import { Link, useNavigate } from 'react-router'
import {
  Activity,
  CalendarDays,
  FileSpreadsheet,
  Inbox,
  Mail,
  MessageSquare,
  Repeat,
} from 'lucide-react'
import { EmptyState, LoadingSkeleton } from '@/components/feedback/States'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { ProgressBar } from '@/components/ui/Progress'
import { StatCard } from '@/components/ui/StatCard'
import { PortalHonestyFooter, PortalPill, PortalSignInRequired, PortalStatusBadge } from '@/features/portal/panels'
import { usePortalSession } from '@/features/portal/usePortalSession'
import { portalService } from '@/services/registry'
import type { PortalDashboard } from '@/types/portal'
import { formatDate } from '@/utils/datetime'

/**
 * Institution Dashboard (Spec §15) — the portal landing screen. Five KPI
 * cards (returns due, returns submitted, information requests outstanding,
 * remediation actions due, new regulator communications) and five panels
 * (submission calendar, outstanding requests, corrective action progress,
 * recent correspondence, portal activity). Everything is projected from the
 * SAME repositories the regulator screens read, scoped to the signed-in
 * demo institution only; all figures are illustrative demo data (§17.5).
 */

const KIND_LABELS: Record<PortalDashboard['calendar'][number]['kind'], string> = {
  'return-due': 'Return due',
  'return-submitted': 'Return submitted',
  'request-due': 'Request response due',
  'remediation-due': 'Remediation target',
}

export function PortalDashboardPage() {
  const session = usePortalSession()
  const navigate = useNavigate()
  const [data, setData] = useState<PortalDashboard | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!session) return
    try {
      setError(null)
      setData(await portalService.dashboard(session))
    } catch {
      setError('The portal dashboard could not load in this demo session.')
    }
  }, [session])

  useLoadEffect(load)

  if (!session) return <PortalSignInRequired />

  const institution = session.portal

  return (
    <div>
      <PageHeader
        title="Institution Dashboard"
        subtitle={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>
              {institution.institutionName} · <span className="font-mono">{institution.institutionCode}</span> — regulatory
              obligations at a glance
            </span>
            <PortalPill label="Illustrative demo data" />
          </span>
        }
      />

      {error && (
        <div className="mb-4 rounded-lg border border-error/40 bg-tint-red p-3 text-xs text-error" role="alert">
          {error}
        </div>
      )}

      {!data ? (
        <div className="space-y-4">
          <LoadingSkeleton variant="cards" rows={4} />
          <LoadingSkeleton variant="table" rows={6} />
        </div>
      ) : (
        <>
          {/* §15 KPI cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <StatCard
              label="Returns due"
              value={data.kpis.returnsDue}
              icon={FileSpreadsheet}
              tone={data.kpis.returnsDue > 0 ? 'orange' : 'green'}
              footer="Outstanding submissions"
              onClick={() => navigate('/portal/returns?filter=due')}
            />
            <StatCard
              label="Returns submitted"
              value={data.kpis.returnsSubmitted}
              icon={Inbox}
              tone="blue"
              footer="Lodged with the Authority"
              onClick={() => navigate('/portal/returns?filter=submitted')}
            />
            <StatCard
              label="Requests outstanding"
              value={data.kpis.requestsOutstanding}
              icon={Mail}
              tone={data.kpis.requestsOutstanding > 0 ? 'red' : 'green'}
              footer="Information requests to answer"
              onClick={() => navigate('/portal/requests')}
            />
            <StatCard
              label="Remediation due"
              value={data.kpis.remediationDue}
              icon={Repeat}
              tone={data.kpis.remediationDue > 0 ? 'orange' : 'green'}
              footer="Actions due within 30 days"
              onClick={() => navigate('/portal/remediation')}
            />
            <StatCard
              label="New communications"
              value={data.kpis.newCommunications}
              icon={MessageSquare}
              tone="purple"
              footer="Messages & letters this week"
              onClick={() => navigate('/portal/messages')}
            />
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 xl:grid-cols-2">
            {/* Submission calendar */}
            <Card>
              <CardHeader
                title="Submission calendar"
                subtitle="Deadlines and submissions for the next 60 days"
                action={<CalendarDays className="h-4 w-4 text-ink-tertiary" aria-hidden="true" />}
              />
              <CardBody>
                {data.calendar.length === 0 ? (
                  <EmptyState title="Nothing scheduled" description="No return, request or remediation deadlines fall in the next 60 days (demo data)." />
                ) : (
                  <ul className="divide-y divide-line">
                    {data.calendar.slice(0, 8).map((entry) => (
                      <li key={`${entry.kind}-${entry.reference}-${entry.date}`}>
                        <Link
                          to={entry.link}
                          className="flex items-center justify-between gap-3 py-2.5 transition-colors hover:bg-page"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-ink">{entry.label}</p>
                            <p className="mt-0.5 text-[11px] text-ink-secondary">
                              {KIND_LABELS[entry.kind]} · <span className="font-mono">{entry.reference}</span>
                            </p>
                          </div>
                          <span className="shrink-0 rounded-lg bg-tint-blue px-2 py-1 text-[11px] font-semibold text-primary">
                            {formatDate(entry.date)}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </CardBody>
            </Card>

            {/* Outstanding requests */}
            <Card>
              <CardHeader
                title="Outstanding requests"
                subtitle="Information requests awaiting your response"
                action={<Mail className="h-4 w-4 text-ink-tertiary" aria-hidden="true" />}
              />
              <CardBody>
                {data.outstandingRequests.length === 0 ? (
                  <EmptyState title="No outstanding requests" description="Every information request currently has a response on file (demo data)." />
                ) : (
                  <ul className="divide-y divide-line">
                    {data.outstandingRequests.map((r) => (
                      <li key={r.id}>
                        <Link
                          to={`/portal/requests?ref=${r.reference}`}
                          className="flex items-center justify-between gap-3 py-2.5 transition-colors hover:bg-page"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-ink">{r.subject}</p>
                            <p className="mt-0.5 font-mono text-[11px] text-ink-secondary">{r.reference}</p>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            {r.overdue && (
                              <span className="rounded-full bg-tint-red px-2 py-0.5 text-[9px] font-semibold uppercase text-error">
                                Overdue
                              </span>
                            )}
                            <span className="text-[11px] text-ink-secondary">{r.dueDate ? formatDate(r.dueDate) : '—'}</span>
                          </div>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </CardBody>
            </Card>

            {/* Corrective action progress */}
            <Card>
              <CardHeader
                title="Corrective action progress"
                subtitle="Open remediation actions agreed with the Authority"
                action={<Repeat className="h-4 w-4 text-ink-tertiary" aria-hidden="true" />}
              />
              <CardBody>
                {data.remediationProgress.length === 0 ? (
                  <EmptyState title="No open corrective actions" description="There are no open remediation actions for this institution (demo data)." />
                ) : (
                  <ul className="space-y-4">
                    {data.remediationProgress.slice(0, 5).map((c) => (
                      <li key={c.id}>
                        <Link to={`/portal/remediation?ref=${c.reference}`} className="block transition-opacity hover:opacity-90">
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate text-xs font-semibold text-ink">
                              <span className="font-mono text-ink-secondary">{c.reference}</span>
                              {c.findingRef && <span className="font-mono text-ink-secondary"> · {c.findingRef}</span>} — {c.title}
                            </p>
                            <PortalStatusBadge status={c.status} />
                          </div>
                          <div className="mt-1.5 flex items-center gap-3">
                            <ProgressBar
                              value={c.progressPct}
                              tone={c.overdue ? 'error' : c.progressPct >= 100 ? 'success' : 'primary'}
                              className="flex-1"
                            />
                            <span className="w-20 shrink-0 text-right text-[10px] text-ink-secondary">
                              due {formatDate(c.dueDate)}
                            </span>
                          </div>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </CardBody>
            </Card>

            <div className="space-y-4">
              {/* Recent correspondence */}
              <Card>
                <CardHeader
                  title="Recent correspondence"
                  subtitle="Letters and notices issued to your institution"
                  action={<Inbox className="h-4 w-4 text-ink-tertiary" aria-hidden="true" />}
                />
                <CardBody>
                  {data.recentCorrespondence.length === 0 ? (
                    <EmptyState title="No correspondence" description="No regulator correspondence is on file for this institution (demo data)." />
                  ) : (
                    <ul className="divide-y divide-line">
                      {data.recentCorrespondence.map((c) => (
                        <li key={c.id} className="flex items-center justify-between gap-3 py-2.5">
                          <Link to="/portal/directives" className="min-w-0 transition-opacity hover:opacity-90">
                            <p className="truncate text-xs font-semibold text-ink">{c.subject}</p>
                            <p className="mt-0.5 text-[11px] text-ink-secondary">
                              {c.type} · <span className="font-mono">{c.reference}</span> · {formatDate(c.date)}
                            </p>
                          </Link>
                          <PortalStatusBadge status={c.status} />
                        </li>
                      ))}
                    </ul>
                  )}
                </CardBody>
              </Card>

              {/* Portal activity */}
              <Card>
                <CardHeader
                  title="Portal activity"
                  subtitle="Recent submissions, responses and updates from your institution"
                  action={<Activity className="h-4 w-4 text-ink-tertiary" aria-hidden="true" />}
                />
                <CardBody>
                  {data.activity.length === 0 ? (
                    <EmptyState title="No activity yet" description="Actions taken in this portal will appear here (prototype session)." />
                  ) : (
                    <ul className="space-y-3">
                      {data.activity.map((a) => (
                        <li key={a.id} className="flex gap-3">
                          <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-accent" aria-hidden="true" />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-ink">{a.label}</p>
                            <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-ink-secondary">{a.detail}</p>
                            <p className="mt-0.5 text-[10px] text-ink-tertiary">{formatDate(a.at)}</p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardBody>
              </Card>
            </div>
          </div>
        </>
      )}

      <PortalHonestyFooter />
    </div>
  )
}

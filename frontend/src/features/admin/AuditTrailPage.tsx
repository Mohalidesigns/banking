import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { useLoadEffect , useSyncEffect } from '@/hooks/useLoadEffect'
import { useNavigate, useSearchParams } from 'react-router'
import type { ColumnDef } from '@tanstack/react-table'
import { Activity, CircleSlash, FileSearch, ScrollText } from 'lucide-react'
import { DataTable } from '@/components/data-display/DataTable'
import { LoadingSkeleton } from '@/components/feedback/States'
import { Select, TextInput } from '@/components/forms/FormControls'
import { Button } from '@/components/ui/Button'
import { Drawer } from '@/components/ui/Drawer'
import { PageHeader } from '@/components/ui/PageHeader'
import { StatCard } from '@/components/ui/StatCard'
import { AdminHonestyFooter, AdminPill, AuditOutcomeBadge, PermissionNote } from '@/features/admin/panels'
import { can } from '@/config/roles'
import { useActor } from '@/hooks/useActor'
import { adminService } from '@/services/registry'
import { DemoPermissionError } from '@/services/contracts/errors'
import { isInstitutionRole } from '@/types/auth'
import type { AuditEvent } from '@/types/admin'
import { formatDate } from '@/utils/datetime'

/**
 * Audit Trail (Spec §14.9). An illustrative prototype audit register seeded
 * over the story-world (ENF-2026-001 authorisation, RPT-2026-014 review,
 * CAP-2026-003 closure, provisioning events) and appended live by every
 * admin action performed during the session. Columns: timestamp, user,
 * action, module, record, IP/device (mock), outcome, event reference.
 * Filters: user, action, module, date range, outcome, institution. Detail
 * drawer: metadata, before/after values, related record, actor & role and
 * the event correlation id. Restricted to view-audit-trail (§19: system
 * administrator + director). `?user=` deep-links from the user detail page.
 */
export function AuditTrailPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const actor = useActor()
  const canView = can(actor.actorRole, 'view-audit-trail')
  const institutionActor = isInstitutionRole(actor.actorRole)

  const [todayIso] = useState(() => new Date().toISOString().slice(0, 10))
  const [events, setEvents] = useState<AuditEvent[] | null>(null)
  const [denied, setDenied] = useState(false)
  const [search, setSearch] = useState('')
  const [fUser, setFUser] = useState(searchParams.get('user') ?? '')
  const [fAction, setFAction] = useState('')
  const [fModule, setFModule] = useState('')
  const [fOutcome, setFOutcome] = useState('')
  const [fInstitution, setFInstitution] = useState('')
  const [fFrom, setFFrom] = useState('')
  const [fTo, setFTo] = useState('')
  const [activeId, setActiveId] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const list = await adminService.listAudit({}, actor)
      setEvents(list)
      setDenied(false)
    } catch (err) {
      if (err instanceof DemoPermissionError) {
        setDenied(true)
        setEvents([])
      }
    }
  }, [actor])

  useLoadEffect(load)

  useSyncEffect(() => {
    const u = searchParams.get('user')
    if (u) setFUser(u)
  }, [searchParams])

  const active = useMemo(() => events?.find((e) => e.id === activeId) ?? null, [events, activeId])

  const users = useMemo(() => [...new Set((events ?? []).map((e) => e.actorName))].sort(), [events])
  const actions = useMemo(() => [...new Set((events ?? []).map((e) => e.action))].sort(), [events])
  const modules = useMemo(() => [...new Set((events ?? []).map((e) => e.module))].sort(), [events])
  const institutions = useMemo(
    () => [...new Set((events ?? []).map((e) => e.institutionName).filter(Boolean))].sort() as string[],
    [events],
  )

  const rows = useMemo(() => {
    if (!events) return []
    const q = search.trim().toLowerCase()
    return events
      .filter((e) => !fUser || e.actorName === fUser)
      .filter((e) => !fAction || e.action === fAction)
      .filter((e) => !fModule || e.module === fModule)
      .filter((e) => !fOutcome || e.outcome === fOutcome)
      .filter((e) => !fInstitution || e.institutionName === fInstitution)
      .filter((e) => !fFrom || e.timestamp.slice(0, 10) >= fFrom)
      .filter((e) => !fTo || e.timestamp.slice(0, 10) <= fTo)
      .filter(
        (e) =>
          !q ||
          `${e.reference} ${e.actorName} ${e.action} ${e.module} ${e.recordRef} ${e.detail ?? ''}`
            .toLowerCase()
            .includes(q),
      )
  }, [events, search, fUser, fAction, fModule, fOutcome, fInstitution, fFrom, fTo])

  const stats = useMemo(() => {
    const all = events ?? []
    return {
      total: all.length,
      today: all.filter((e) => e.timestamp.slice(0, 10) === todayIso).length,
      simulated: all.filter((e) => e.outcome === 'Simulated').length,
      deniedOrFailed: all.filter((e) => e.outcome === 'Denied' || e.outcome === 'Failure').length,
    }
  }, [events, todayIso])

  const clearFilters = () => {
    setSearch('')
    setFUser('')
    setFAction('')
    setFModule('')
    setFOutcome('')
    setFInstitution('')
    setFFrom('')
    setFTo('')
    setSearchParams({}, { replace: true })
  }

  const columns = useMemo<Array<ColumnDef<AuditEvent, unknown>>>(
    () => [
      {
        accessorKey: 'timestamp',
        header: 'Timestamp',
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-xs text-ink-secondary">
            {formatDate(row.original.timestamp)}
            <span className="ml-1 font-mono text-[10px] text-ink-tertiary">
              {row.original.timestamp.slice(11, 16)}
            </span>
          </span>
        ),
      },
      {
        accessorKey: 'actorName',
        header: 'User',
        cell: ({ row }) => (
          <span className="text-[13px] font-medium text-ink">
            {row.original.actorName}
            <span className="block text-[10px] font-normal text-ink-tertiary">{row.original.actorRole}</span>
          </span>
        ),
      },
      {
        accessorKey: 'action',
        header: 'Action',
        cell: ({ row }) => <span className="text-xs text-ink">{row.original.action}</span>,
      },
      {
        accessorKey: 'module',
        header: 'Module',
        cell: ({ row }) => <span className="text-xs text-ink-secondary">{row.original.module}</span>,
      },
      {
        accessorKey: 'recordRef',
        header: 'Record',
        cell: ({ row }) => (
          <span className="font-mono text-[11px] font-semibold text-primary">{row.original.recordRef}</span>
        ),
      },
      {
        id: 'device',
        accessorFn: (e) => e.ip,
        header: 'IP / device (mock)',
        cell: ({ row }) => (
          <span className="text-[11px] text-ink-secondary">
            <span className="font-mono">{row.original.ip}</span>
            <span className="block text-[10px] text-ink-tertiary">{row.original.device}</span>
          </span>
        ),
      },
      {
        accessorKey: 'outcome',
        header: 'Outcome',
        cell: ({ row }) => <AuditOutcomeBadge outcome={row.original.outcome} />,
      },
      {
        accessorKey: 'reference',
        header: 'Event ref',
        cell: ({ row }) => <span className="font-mono text-[10px] text-ink-tertiary">{row.original.reference}</span>,
      },
    ],
    [],
  )

  if (institutionActor) {
    return (
      <div>
        <PageHeader title="Audit Trail" subtitle="Regulator-only administration screen (Spec §14.9)" />
        <PermissionNote action="view-audit-trail" hint="Institution portal roles are refused the regulator audit trail in the prototype (§19)." />
      </div>
    )
  }

  if (denied || (!canView && events !== null)) {
    return (
      <div>
        <PageHeader title="Audit Trail" subtitle="Restricted administration screen (Spec §14.9)" />
        <PermissionNote
          action="view-audit-trail"
          hint="The audit trail is restricted to the System Administrator and Director of Supervision demo roles. Switch demo role from the topbar avatar menu to view it."
        />
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        title="Audit Trail"
        subtitle={
          <span className="flex flex-wrap items-center gap-x-2">
            <span>Illustrative prototype audit register — seeded over the demo story-world and appended live by session admin actions</span>
            <AdminPill label="Illustrative — not a production audit log" />
          </span>
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Audit events" value={stats.total} icon={ScrollText} tone="blue" footer="Seeded + session-generated" />
        <StatCard label="Recorded today" value={stats.today} icon={Activity} tone="green" footer="Live during this prototype session" />
        <StatCard label="Simulated outcomes" value={stats.simulated} icon={FileSearch} tone="purple" footer="Demo provisioning / configuration events" />
        <StatCard label="Denied / failed" value={stats.deniedOrFailed} icon={CircleSlash} tone="red" footer="Blocked or refused attempts (illustrative)" />
      </div>

      {events === null ? (
        <LoadingSkeleton rows={8} className="rounded-xl border border-line bg-card" />
      ) : (
        <DataTable<AuditEvent>
          columns={columns}
          data={rows}
          title="Audit register"
          headerAction={
            <span className="flex items-center gap-3 text-xs text-ink-secondary">
              {rows.length} events · demo data
              {(fUser || fAction || fModule || fOutcome || fInstitution || fFrom || fTo || search) && (
                <Button variant="ghost" size="sm" onClick={clearFilters}>Clear filters</Button>
              )}
            </span>
          }
          getRowId={(row) => row.id}
          onRowClick={(row) => setActiveId(row.id)}
          onRetry={() => void load()}
          initialPageSize={10}
          emptyTitle="No audit events match"
          emptyDescription="Adjust the filters — the seeded trail covers the enforcement, report and remediation story anchors plus provisioning events."
          toolbar={
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <TextInput
                aria-label="Search audit events"
                placeholder="Search reference, action, record or detail…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <Select aria-label="Filter by user" placeholder="All users" options={users.map((u) => ({ value: u, label: u }))} value={fUser} onChange={(e) => setFUser(e.target.value)} />
              <Select aria-label="Filter by action" placeholder="All actions" options={actions.map((a) => ({ value: a, label: a }))} value={fAction} onChange={(e) => setFAction(e.target.value)} />
              <Select aria-label="Filter by module" placeholder="All modules" options={modules.map((m) => ({ value: m, label: m }))} value={fModule} onChange={(e) => setFModule(e.target.value)} />
              <Select aria-label="Filter by outcome" placeholder="All outcomes" options={['Success', 'Failure', 'Denied', 'Simulated'].map((o) => ({ value: o, label: o }))} value={fOutcome} onChange={(e) => setFOutcome(e.target.value)} />
              <Select aria-label="Filter by institution" placeholder="All institutions" options={institutions.map((i) => ({ value: i, label: i }))} value={fInstitution} onChange={(e) => setFInstitution(e.target.value)} />
              <TextInput aria-label="From date" type="date" value={fFrom} onChange={(e) => setFFrom(e.target.value)} />
              <TextInput aria-label="To date" type="date" value={fTo} onChange={(e) => setFTo(e.target.value)} />
            </div>
          }
        />
      )}

      <AdminHonestyFooter>
        The prototype audit trail is illustrative (§14.9). Production audit events must be generated and protected by
        backend services — this register records demo activity for the current prototype session and resets via
        Command Centre → Refresh demo data.
      </AdminHonestyFooter>

      <Drawer
        open={Boolean(active)}
        onClose={() => setActiveId(null)}
        title={active ? `${active.reference} — ${active.action}` : ''}
        width="520px"
      >
        {active && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <AuditOutcomeBadge outcome={active.outcome} />
              <span className="rounded-full bg-page px-2 py-0.5 text-[10px] font-semibold text-ink-secondary">{active.module}</span>
              {active.fromSession && <AdminPill label="Recorded this session" />}
            </div>

            <dl className="grid grid-cols-2 gap-3 text-xs">
              <Term label="Timestamp">{formatDate(active.timestamp)} · {active.timestamp.slice(11, 19)} UTC</Term>
              <Term label="Actor & role">{active.actorName} — {active.actorRole}</Term>
              <Term label="Record ref"><span className="font-mono font-semibold text-primary">{active.recordRef}</span></Term>
              <Term label="Institution">{active.institutionName ?? '—'}</Term>
              <Term label="IP (mock)"><span className="font-mono">{active.ip}</span></Term>
              <Term label="Device (mock)">{active.device}</Term>
              <Term label="Event reference"><span className="font-mono">{active.reference}</span></Term>
              <Term label="Correlation ID"><span className="font-mono">{active.correlationId}</span></Term>
            </dl>

            {active.detail && (
              <section>
                <h4 className="mb-1 text-xs font-semibold text-ink">Event detail</h4>
                <p className="rounded-lg bg-page p-3 text-xs leading-relaxed text-ink-secondary">{active.detail}</p>
              </section>
            )}

            {active.changes && active.changes.length > 0 && (
              <section>
                <h4 className="mb-1.5 text-xs font-semibold text-ink">Before / after values</h4>
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-line text-[10px] uppercase tracking-wide text-ink-tertiary">
                      <th className="py-1.5 pr-2 font-semibold">Field</th>
                      <th className="py-1.5 pr-2 font-semibold">Before</th>
                      <th className="py-1.5 font-semibold">After</th>
                    </tr>
                  </thead>
                  <tbody>
                    {active.changes.map((c) => (
                      <tr key={c.field} className="border-b border-line-light">
                        <td className="py-1.5 pr-2 font-semibold text-ink">{c.field}</td>
                        <td className="py-1.5 pr-2 text-ink-secondary">{c.before}</td>
                        <td className="py-1.5 text-ink">{c.after}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            )}

            <section>
              <h4 className="mb-1.5 text-xs font-semibold text-ink">Related record</h4>
              {active.recordLink ? (
                <Button variant="outline" size="sm" onClick={() => { setActiveId(null); navigate(active.recordLink!) }}>
                  Open {active.recordRef} →
                </Button>
              ) : (
                <p className="text-xs text-ink-secondary">No demo route for this record — reference label only.</p>
              )}
            </section>

            {events && events.filter((e) => e.correlationId === active.correlationId && e.id !== active.id).length > 0 && (
              <section>
                <h4 className="mb-1.5 text-xs font-semibold text-ink">Correlated events ({active.correlationId})</h4>
                <ul className="space-y-1.5">
                  {events
                    .filter((e) => e.correlationId === active.correlationId && e.id !== active.id)
                    .map((e) => (
                      <li key={e.id}>
                        <button
                          type="button"
                          className="cursor-pointer text-left text-[11px] text-primary hover:underline"
                          onClick={() => setActiveId(e.id)}
                        >
                          {e.reference} — {e.action} · {e.actorName} · {formatDate(e.timestamp)}
                        </button>
                      </li>
                    ))}
                </ul>
              </section>
            )}
          </div>
        )}
      </Drawer>
    </div>
  )
}

function Term({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-[10px] uppercase tracking-wide text-ink-tertiary">{label}</dt>
      <dd className="mt-0.5 text-ink">{children}</dd>
    </div>
  )
}

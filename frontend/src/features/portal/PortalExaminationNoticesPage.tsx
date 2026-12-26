import { useCallback, useState } from 'react'
import { useLoadEffect } from '@/hooks/useLoadEffect'
import { CalendarRange, CheckCircle, ClipboardList, Paperclip } from 'lucide-react'
import { EmptyState } from '@/components/feedback/States'
import { toast } from '@/components/feedback/toastStore'
import { Button } from '@/components/ui/Button'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import {
  DemoActionPill,
  PortalHonestyFooter,
  PortalPermissionNote,
  PortalPill,
  PortalSignInRequired,
  RefChip,
} from '@/features/portal/panels'
import { usePortalSession } from '@/features/portal/usePortalSession'
import { can } from '@/config/roles'
import { portalService } from '@/services/registry'
import type { PortalExaminationNotice } from '@/types/portal'
import { formatDate } from '@/utils/datetime'

/**
 * Examination Notices — institution side (Spec §15). Read-only projection of
 * the Authority's ISSUED examination-notice letters for the signed-in
 * institution, joined with the shared examination register for scope and
 * fieldwork dates. A designed acknowledgement (session-only, labelled
 * 'Acknowledged (demo)') is mirrored into the shared correspondence thread.
 * Fieldwork detail, procedures and supervisory internals stay regulator-side.
 */
export function PortalExaminationNoticesPage() {
  const session = usePortalSession()
  const [notices, setNotices] = useState<PortalExaminationNotice[] | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  const canAcknowledge = session ? can(session.actorRole, 'acknowledge-communication') : false

  const load = useCallback(async () => {
    if (!session) return
    setNotices(await portalService.listExaminationNotices(session))
  }, [session])

  useLoadEffect(load)

  if (!session) return <PortalSignInRequired />

  const acknowledge = async (notice: PortalExaminationNotice) => {
    setBusyId(notice.id)
    try {
      const updated = await portalService.acknowledgeExaminationNotice(session, notice.id)
      if (!updated) {
        toast.error('Acknowledgement failed', 'This notice could not be acknowledged in the demo session.')
        return
      }
      await load()
      toast.success('Acknowledged (demo)', `${updated.reference} acknowledged on behalf of your institution. Saved in prototype session.`)
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div>
      <PageHeader
        title="Examination Notices"
        subtitle={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>Formal notices of examinations issued to your institution by the Authority</span>
            <PortalPill label="Illustrative demo data" />
          </span>
        }
      />

      {!canAcknowledge && (
        <div className="mb-4">
          <PortalPermissionNote
            action="acknowledge-communication"
            hint="Your demo role can read notices but not acknowledge them. The Institution Administrator or Submitter identities can acknowledge on behalf of the institution."
          />
        </div>
      )}

      {notices === null ? (
        <div className="space-y-3" aria-hidden="true">
          {[0, 1].map((i) => (
            <div key={i} className="h-40 animate-pulse rounded-xl border border-line bg-card" />
          ))}
        </div>
      ) : notices.length === 0 ? (
        <Card>
          <CardBody>
            <EmptyState
              icon={<ClipboardList className="h-7 w-7" aria-hidden="true" />}
              title="No examination notices"
              description="The Authority has not issued any examination notices to your institution in the demo dataset."
            />
          </CardBody>
        </Card>
      ) : (
        <div className="space-y-4">
          {notices.map((n) => (
            <Card key={n.id}>
              <CardHeader
                title={
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-primary">{n.reference}</span>
                    <span>{n.subject}</span>
                  </span>
                }
                subtitle={`Issued ${formatDate(n.issuedDate)} by ${n.issuedByName}, ${n.issuedByRole}`}
                action={<ClipboardList className="h-4 w-4 text-ink-tertiary" aria-hidden="true" />}
              />
              <CardBody>
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                  <div className="space-y-3 lg:col-span-2">
                    {n.examinationRef && (
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <RefChip reference={n.examinationRef} label={n.examinationType} />
                        {n.startDate && (
                          <span className="inline-flex items-center gap-1 text-ink-secondary">
                            <CalendarRange className="h-3 w-3" aria-hidden="true" />
                            Fieldwork {formatDate(n.startDate)}
                            {n.plannedEndDate && ` → ${formatDate(n.plannedEndDate)}`}
                          </span>
                        )}
                      </div>
                    )}
                    {n.scopeAreas.length > 0 && (
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-tertiary">Examination scope</p>
                        <ul className="mt-1 flex flex-wrap gap-1.5">
                          {n.scopeAreas.map((s) => (
                            <li key={s} className="rounded-full bg-tint-blue px-2 py-0.5 text-[10px] font-semibold text-primary">
                              {s}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    <p className="text-xs leading-relaxed whitespace-pre-line text-ink-secondary">{n.body}</p>
                    {n.attachments.length > 0 && (
                      <ul className="space-y-1">
                        {n.attachments.map((a) => (
                          <li key={a.id} className="flex items-center gap-2 text-[11px] text-ink-secondary">
                            <Paperclip className="h-3 w-3 text-ink-tertiary" aria-hidden="true" />
                            <span className="font-mono">{a.fileName}</span>
                            <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[9px] font-semibold uppercase text-gray-700">
                              {a.confidentiality}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-line bg-page p-4">
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-tertiary">Acknowledgement</p>
                      {n.acknowledgement ? (
                        <div className="mt-2">
                          <p className="flex items-center gap-1.5 text-xs font-semibold text-success">
                            <CheckCircle className="h-4 w-4" aria-hidden="true" />
                            Acknowledged
                          </p>
                          <p className="mt-1 text-[11px] text-ink-secondary">
                            {n.acknowledgement.byName} · {formatDate(n.acknowledgement.at)}
                          </p>
                          <div className="mt-1.5">
                            <DemoActionPill label={n.acknowledgement.label} />
                          </div>
                        </div>
                      ) : (
                        <p className="mt-2 text-[11px] leading-relaxed text-ink-secondary">
                          Acknowledging records receipt on behalf of the institution and is mirrored into the
                          Authority's correspondence thread (demo).
                        </p>
                      )}
                    </div>
                    {!n.acknowledgement && canAcknowledge && (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => void acknowledge(n)}
                        disabled={busyId === n.id}
                        loading={busyId === n.id}
                      >
                        Acknowledge notice (demo)
                      </Button>
                    )}
                  </div>
                </div>
              </CardBody>
            </Card>
          ))}
        </div>
      )}

      <PortalHonestyFooter>
        Notices are projected from the Authority's issued correspondence and the shared examination register —
        internal fieldwork detail, procedures and examiner notes are never exposed to the portal (Spec §11.4).
        Acknowledgements are simulated and persist only for this prototype session (§17.4).
      </PortalHonestyFooter>
    </div>
  )
}

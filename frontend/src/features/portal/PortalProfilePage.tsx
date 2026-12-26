import { useCallback, useState } from 'react'
import { useLoadEffect } from '@/hooks/useLoadEffect'
import { Building2, Landmark, Save, ShieldAlert, UserCog } from 'lucide-react'
import { toast } from '@/components/feedback/toastStore'
import { TextInput } from '@/components/forms/FormControls'
import { Button } from '@/components/ui/Button'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { UserAvatar } from '@/components/ui/UserAvatar'
import {
  DemoActionPill,
  PortalHonestyFooter,
  PortalPermissionNote,
  PortalPill,
  PortalSignInRequired,
} from '@/features/portal/panels'
import { usePortalSession } from '@/features/portal/usePortalSession'
import { can } from '@/config/roles'
import { portalService } from '@/services/registry'
import type { PortalProfilePage as PortalProfileData } from '@/types/portal'
import { formatDate } from '@/utils/datetime'

/**
 * Profile (Spec §15) — the organisation's profile as the Authority holds it
 * (institution-facing projection ONLY: internal supervisory ratings, risk
 * scores, watchlist flags and supervisory notes are never exposed, §11.4),
 * plus portal contact preferences (administrator-editable, session-only)
 * and the signed-in demo identity with its §19 restricted areas under the
 * persistent DEMO ROLE indicator.
 */
export function PortalProfilePage() {
  const session = usePortalSession()
  const [data, setData] = useState<PortalProfileData | null>(null)
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState({ notificationEmail: '', primaryContactName: '', primaryContactPhone: '', returnReminderDays: '5' })

  const canEdit = session ? can(session.actorRole, 'manage-organisation-profile') : false

  const load = useCallback(async () => {
    if (!session) return
    const loaded = await portalService.getProfile(session)
    setData(loaded)
    setForm({
      notificationEmail: loaded.preferences.notificationEmail,
      primaryContactName: loaded.preferences.primaryContactName,
      primaryContactPhone: loaded.preferences.primaryContactPhone,
      returnReminderDays: String(loaded.preferences.returnReminderDays),
    })
  }, [session])

  useLoadEffect(load)

  if (!session) return <PortalSignInRequired />

  const save = async () => {
    setBusy(true)
    try {
      await portalService.savePreferences(session, {
        notificationEmail: form.notificationEmail.trim(),
        primaryContactName: form.primaryContactName.trim(),
        primaryContactPhone: form.primaryContactPhone.trim(),
        returnReminderDays: Number(form.returnReminderDays) || 5,
      })
      await load()
      toast.success('Saved in prototype session', 'Portal preferences updated for this demo session only (§17.4).')
    } finally {
      setBusy(false)
    }
  }

  const org = data?.organisation

  return (
    <div>
      <PageHeader
        title="Profile"
        subtitle={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>
              {session.portal.institutionName} · <span className="font-mono">{session.portal.institutionCode}</span>
            </span>
            <PortalPill label="Fictional demo institution" />
          </span>
        }
      />

      {!data ? (
        <div className="space-y-4" aria-hidden="true">
          <div className="h-40 animate-pulse rounded-xl border border-line bg-card" />
          <div className="h-40 animate-pulse rounded-xl border border-line bg-card" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {/* Organisation profile */}
          <Card className="xl:col-span-2">
            <CardHeader
              title="Organisation profile"
              subtitle="As recorded in the Authority's register — institution-facing fields only"
              action={<Building2 className="h-4 w-4 text-ink-tertiary" aria-hidden="true" />}
            />
            <CardBody>
              {org && (
                <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
                  <Field label="Legal name" value={org.legalName} />
                  <Field label="Trading name" value={org.tradingName} />
                  <Field label="Institution code" value={org.code} mono />
                  <Field label="Licence category" value={org.category} />
                  <Field label="Licence type" value={org.licenceType} />
                  <Field label="Licence status" value={org.licenceStatus} />
                  <Field label="Licence number" value={org.licenceNumber} mono />
                  <Field label="Registration number" value={org.registrationNumber || '—'} mono />
                  <Field
                    label="Region / country"
                    value={[org.region, org.country].filter((v) => v && v !== '—').join(', ') || '—'}
                  />
                  <Field label="Incorporated" value={org.incorporatedOn && org.incorporatedOn !== '—' ? formatDate(org.incorporatedOn) : '—'} />
                  <Field label="Licence issued" value={org.licencedOn && org.licencedOn !== '—' ? formatDate(org.licencedOn) : '—'} />
                  <Field label="Commenced operations" value={org.commencedOn && org.commencedOn !== '—' ? formatDate(org.commencedOn) : '—'} />
                  <Field label="Registered address" value={org.registeredAddress} />
                  <Field label="Website" value={org.website} />
                  <Field label="Branches" value={String(org.branchCount)} />
                </dl>
              )}
              <div className="mt-4 grid grid-cols-1 gap-4 border-t border-line pt-4 sm:grid-cols-3">
                <ContactBlock title="Official contact" contact={org?.officialContact} />
                <ContactBlock title="Regulatory liaison" contact={org?.regulatoryLiaison} />
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-tertiary">Supervisory team of record</p>
                  <p className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-ink">
                    <Landmark className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    {org?.supervisoryTeam.teamName ?? '—'}
                  </p>
                  <p className="mt-0.5 text-[11px] text-ink-secondary">
                    {org?.supervisoryTeam.department} · lead supervisor {org?.supervisoryTeam.leadSupervisorName}
                  </p>
                </div>
              </div>
              <p className="mt-4 flex items-start gap-2 rounded-lg bg-page p-3 text-[10px] leading-relaxed text-ink-tertiary">
                <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Internal supervisory ratings, risk scores and watchlist status are regulator-only information and are
                deliberately not shown in the institution portal (Spec §11.4).
              </p>
            </CardBody>
          </Card>

          {/* Portal preferences */}
          <Card>
            <CardHeader
              title="Portal preferences"
              subtitle="Contact details for regulator notifications (simulated)"
              action={<Save className="h-4 w-4 text-ink-tertiary" aria-hidden="true" />}
            />
            <CardBody>
              {canEdit ? (
                <div className="space-y-3">
                  <TextInput
                    label="Notification email"
                    type="email"
                    value={form.notificationEmail}
                    onChange={(e) => setForm((f) => ({ ...f, notificationEmail: e.target.value }))}
                    help="Fictional address — no real email is ever sent (§17.4)."
                  />
                  <TextInput
                    label="Primary contact name"
                    value={form.primaryContactName}
                    onChange={(e) => setForm((f) => ({ ...f, primaryContactName: e.target.value }))}
                  />
                  <TextInput
                    label="Primary contact phone"
                    value={form.primaryContactPhone}
                    onChange={(e) => setForm((f) => ({ ...f, primaryContactPhone: e.target.value }))}
                  />
                  <TextInput
                    label="Return deadline reminders (days before due date)"
                    type="number"
                    min={1}
                    max={30}
                    value={form.returnReminderDays}
                    onChange={(e) => setForm((f) => ({ ...f, returnReminderDays: e.target.value }))}
                  />
                  <Button variant="primary" size="sm" onClick={() => void save()} disabled={busy} loading={busy}>
                    Save preferences (demo)
                  </Button>
                </div>
              ) : (
                <PortalPermissionNote
                  action="manage-organisation-profile"
                  hint="Only the Institution Administrator demo role edits portal preferences (Spec §19)."
                />
              )}
            </CardBody>
          </Card>

          {/* Signed-in identity */}
          <Card>
            <CardHeader
              title="Your access"
              subtitle="Signed-in demo identity and its portal permissions"
              action={<UserCog className="h-4 w-4 text-ink-tertiary" aria-hidden="true" />}
            />
            <CardBody>
              <div className="flex items-center gap-3">
                <UserAvatar
                  initials={data.signedInUser.fullName.split(' ').map((p) => p[0]).slice(0, 2).join('')}
                  name={data.signedInUser.fullName}
                  size={44}
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">{data.signedInUser.fullName}</p>
                  <p className="truncate text-[11px] text-ink-secondary">{data.signedInUser.email}</p>
                  <p className="text-[11px] text-ink-secondary">{data.signedInUser.jobTitle}</p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <DemoActionPill label={`Portal role: ${data.signedInUser.role}`} />
                <span className="rounded-full bg-tint-red px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-error">
                  Demo role — not secure authentication
                </span>
              </div>
              {data.restrictedAreas.length > 0 && (
                <div className="mt-4 border-t border-line pt-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-tertiary">Restricted for your role (§19)</p>
                  <ul className="mt-1.5 space-y-1">
                    {data.restrictedAreas.map((r) => (
                      <li key={r} className="text-[11px] text-ink-secondary">• {r}</li>
                    ))}
                  </ul>
                </div>
              )}
            </CardBody>
          </Card>
        </div>
      )}

      <PortalHonestyFooter />
    </div>
  )
}

function Field({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <dt className="text-[10px] font-semibold uppercase tracking-wide text-ink-tertiary">{label}</dt>
      <dd className={`mt-0.5 text-ink ${mono ? 'font-mono' : ''}`}>{value}</dd>
    </div>
  )
}

function ContactBlock({ title, contact }: { title: string; contact?: { name: string; email: string; phone: string } }) {
  return (
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-tertiary">{title}</p>
      <p className="mt-1 text-xs font-semibold text-ink">{contact?.name ?? '—'}</p>
      <p className="mt-0.5 text-[11px] text-ink-secondary">{contact?.email}</p>
      <p className="text-[11px] text-ink-secondary">{contact?.phone}</p>
    </div>
  )
}

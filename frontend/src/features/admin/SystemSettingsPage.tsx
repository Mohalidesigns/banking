import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import {
  BellRing,
  Database,
  Lock,
  Mail,
  RefreshCw,
  Server,
  Settings,
  Sliders,
  Upload,
} from 'lucide-react'
import { LoadingSkeleton } from '@/components/feedback/States'
import { toast } from '@/components/feedback/toastStore'
import { Select, TextInput, Toggle } from '@/components/forms/FormControls'
import { Button } from '@/components/ui/Button'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { PageHeader } from '@/components/ui/PageHeader'
import { AdminHonestyFooter, AdminPill, PermissionNote } from '@/features/admin/panels'
import { can } from '@/config/roles'
import { useActor } from '@/hooks/useActor'
import { adminService } from '@/services/mock/MockAdminService'
import { notificationService } from '@/services/mock/MockNotificationService'
import { DemoPermissionError } from '@/services/contracts/errors'
import { isInstitutionRole } from '@/types/auth'
import type { SystemSettings } from '@/types/admin'

/**
 * System Settings (Spec §14.10). General, brand & appearance (design-system
 * locked — arbitrary theme drift is not permitted), notification preferences
 * (links to the admin notification-settings screen), date/time and
 * number/currency formats, upload limits, session policy, retention, email
 * templates (simulated), integrations (disconnected demo), feature flags and
 * the Prototype Data Reset action (§17.4). Editing requires
 * manage-system-settings; all changes are session-only.
 */
export function SystemSettingsPage() {
  const actor = useActor()
  const canManage = can(actor.actorRole, 'manage-system-settings')
  const institutionActor = isInstitutionRole(actor.actorRole)

  const [settings, setSettings] = useState<SystemSettings | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)

  const load = useCallback(async () => {
    const s = await adminService.getSettings()
    setSettings(s)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const patch = async (label: string, next: Partial<SystemSettings>) => {
    setBusy(true)
    try {
      const saved = await adminService.saveSettings(next, actor)
      setSettings(saved)
      setBusy(false)
      toast.success('Saved in prototype session', `${label} updated — session-only (§17.4).`)
    } catch (err) {
      setBusy(false)
      if (err instanceof DemoPermissionError) toast.error('Demo permission denied', err.message)
      else toast.error('Demo action failed', err instanceof Error ? err.message : 'prototype error')
    }
  }

  const toggleFlag = async (flagId: string) => {
    setBusy(true)
    try {
      const saved = await adminService.toggleFeatureFlag(flagId, actor)
      setSettings(saved)
      setBusy(false)
    } catch (err) {
      setBusy(false)
      if (err instanceof DemoPermissionError) toast.error('Demo permission denied', err.message)
      else toast.error('Demo action failed', err instanceof Error ? err.message : 'prototype error')
    }
  }

  const resetDemoData = async () => {
    setBusy(true)
    await notificationService.resetDemoData()
    await load()
    setBusy(false)
    toast.success('Demo data refreshed', 'Every prototype-session repository — including admin users, overrides and the audit trail — was restored to the initial fictional dataset (§17.4).')
  }

  if (institutionActor) {
    return (
      <div>
        <PageHeader title="System Settings" subtitle="Regulator-only administration screen (Spec §14.10)" />
        <PermissionNote action="manage-system-settings" />
      </div>
    )
  }

  if (settings === null) {
    return (
      <div>
        <PageHeader title="System Settings" subtitle="Prototype platform configuration (Spec §14.10)" />
        <LoadingSkeleton rows={10} className="rounded-xl border border-line bg-card" />
      </div>
    )
  }

  const ro = !canManage

  return (
    <div>
      <PageHeader
        title="System Settings"
        subtitle={
          <span className="flex flex-wrap items-center gap-x-2">
            <span>Prototype platform configuration — display/configuration prototype only (Spec §14.10)</span>
            <AdminPill />
          </span>
        }
      />

      {ro && (
        <div className="mb-4">
          <PermissionNote
            action="manage-system-settings"
            hint="System settings are reserved for the System Administrator demo role (§14.3). You can review the current configuration below."
          />
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {/* General */}
        <Card>
          <CardHeader title="General settings" subtitle="Organisation identity and prototype behaviour" action={<Settings className="h-4 w-4 text-ink-tertiary" aria-hidden="true" />} />
          <CardBody className="space-y-3">
            <TextInput
              label="Organisation name"
              value={settings.general.organisationName}
              disabled={ro || busy}
              onChange={(e) => setSettings({ ...settings, general: { ...settings.general, organisationName: e.target.value } })}
              onBlur={() => void patch('Organisation name', { general: settings.general })}
            />
            <Select
              label="Default landing route"
              options={[
                { value: '/app/dashboard', label: 'Supervisory Command Centre' },
                { value: '/app/my-work', label: 'My Work' },
                { value: '/app/notifications', label: 'Notifications' },
              ]}
              value={settings.general.defaultLandingRoute}
              disabled={ro || busy}
              onChange={(e) => void patch('Default landing route', { general: { ...settings.general, defaultLandingRoute: e.target.value } })}
            />
            <TextInput
              label="Session timeout (minutes)"
              type="number"
              min={1}
              value={String(settings.general.sessionTimeoutMinutes)}
              disabled={ro || busy}
              onChange={(e) => setSettings({ ...settings, general: { ...settings.general, sessionTimeoutMinutes: Number(e.target.value) || 0 } })}
              onBlur={() => void patch('Session timeout', { general: settings.general })}
            />
            <Toggle
              label="Prototype honesty banner"
              help="Keeps the DEMO indicators visible across the shell (never disableable in practice — §17.4)."
              checked={settings.general.prototypeBanner}
              disabled
              onCheckedChange={() => {}}
            />
          </CardBody>
        </Card>

        {/* Brand */}
        <Card>
          <CardHeader title="Brand & appearance" subtitle="Design-system locked — arbitrary theme drift is not permitted (§14.10)" action={<Lock className="h-4 w-4 text-ink-tertiary" aria-hidden="true" />} />
          <CardBody className="space-y-3">
            <div className="rounded-lg bg-page p-3 text-xs">
              <p className="font-semibold text-ink">{settings.brand.productName} · {settings.brand.subtitle}</p>
              <p className="mt-1 text-ink-secondary">
                Accent preset: <span className="font-semibold">{settings.brand.accentPreset}</span> — navy #1A365D /
                gold #D4AF37 with the full thirdLine token set. Colours, type scale and spacing come from
                tokens.css and are not editable here.
              </p>
            </div>
            <p className="flex items-start gap-2 rounded-lg border border-line bg-card p-3 text-[11px] text-ink-secondary">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-tertiary" aria-hidden="true" />
              Theme configuration is intentionally locked in the prototype: the Design System is the visual source of
              truth and deviation requires documented approval.
            </p>
          </CardBody>
        </Card>

        {/* Notification preferences */}
        <Card>
          <CardHeader title="Notification preferences" subtitle="Authority-wide demo subscriptions (§16)" action={<BellRing className="h-4 w-4 text-ink-tertiary" aria-hidden="true" />} />
          <CardBody>
            <p className="text-xs text-ink-secondary">
              Category subscriptions, channels and quiet hours are configured on the dedicated Notification Settings
              screen (session-only, labelled).
            </p>
            <Link
              to="/app/admin/notification-settings"
              className="mt-3 inline-block text-xs font-semibold text-primary hover:underline"
            >
              Open Notification Settings →
            </Link>
          </CardBody>
        </Card>

        {/* Formats */}
        <Card>
          <CardHeader title="Date/time & number formats" subtitle="Locale presentation for the demo authority" action={<Sliders className="h-4 w-4 text-ink-tertiary" aria-hidden="true" />} />
          <CardBody className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Select
                label="Date format"
                options={['DD MMM YYYY', 'DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD'].map((f) => ({ value: f, label: f }))}
                value={settings.dateTime.dateFormat}
                disabled={ro || busy}
                onChange={(e) => void patch('Date format', { dateTime: { ...settings.dateTime, dateFormat: e.target.value } })}
              />
              <Select
                label="Week starts on"
                options={['Monday', 'Sunday'].map((f) => ({ value: f, label: f }))}
                value={settings.dateTime.weekStart}
                disabled={ro || busy}
                onChange={(e) => void patch('Week start', { dateTime: { ...settings.dateTime, weekStart: e.target.value as 'Monday' | 'Sunday' } })}
              />
              <Select
                label="Currency"
                options={['MRD', 'NSD', 'UNB', 'USD'].map((f) => ({ value: f, label: f }))}
                value={settings.numberCurrency.currency}
                disabled={ro || busy}
                onChange={(e) => void patch('Currency', { numberCurrency: { ...settings.numberCurrency, currency: e.target.value } })}
              />
              <Select
                label="Thousands separator"
                options={[',', ' ', '.'].map((f) => ({ value: f, label: f === ' ' ? 'Space' : f }))}
                value={settings.numberCurrency.thousandsSeparator}
                disabled={ro || busy}
                onChange={(e) => void patch('Thousands separator', { numberCurrency: { ...settings.numberCurrency, thousandsSeparator: e.target.value } })}
              />
            </div>
            <p className="text-[10px] text-ink-tertiary">
              Time zone: {settings.dateTime.timezone}. Formats affect presentation only — all demo data stays ISO 8601.
            </p>
          </CardBody>
        </Card>

        {/* Uploads & retention */}
        <Card>
          <CardHeader title="Uploads, session & retention policy" subtitle="Display/configuration prototype (§14.10)" action={<Upload className="h-4 w-4 text-ink-tertiary" aria-hidden="true" />} />
          <CardBody className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <TextInput
                label="Max upload size (MB)"
                type="number"
                min={1}
                value={String(settings.uploads.maxFileMb)}
                disabled={ro || busy}
                onChange={(e) => setSettings({ ...settings, uploads: { ...settings.uploads, maxFileMb: Number(e.target.value) || 0 } })}
                onBlur={() => void patch('Upload limit', { uploads: settings.uploads })}
              />
              <TextInput
                label="Allowed extensions"
                value={settings.uploads.allowedExtensions}
                disabled={ro || busy}
                onChange={(e) => setSettings({ ...settings, uploads: { ...settings.uploads, allowedExtensions: e.target.value } })}
                onBlur={() => void patch('Allowed extensions', { uploads: settings.uploads })}
              />
              <TextInput
                label="Audit retention (years)"
                type="number"
                min={1}
                value={String(settings.retention.auditRetentionYears)}
                disabled={ro || busy}
                onChange={(e) => setSettings({ ...settings, retention: { ...settings.retention, auditRetentionYears: Number(e.target.value) || 0 } })}
                onBlur={() => void patch('Audit retention', { retention: settings.retention })}
              />
              <TextInput
                label="Session log retention (days)"
                type="number"
                min={1}
                value={String(settings.retention.sessionLogRetentionDays)}
                disabled={ro || busy}
                onChange={(e) => setSettings({ ...settings, retention: { ...settings.retention, sessionLogRetentionDays: Number(e.target.value) || 0 } })}
                onBlur={() => void patch('Session log retention', { retention: settings.retention })}
              />
            </div>
            <p className="text-[10px] text-ink-tertiary">
              Uploads in the prototype are simulated — no real files are stored (§17.4). Session policy is displayed
              for configuration-review purposes only.
            </p>
          </CardBody>
        </Card>

        {/* Email templates */}
        <Card>
          <CardHeader title="Email templates (simulated)" subtitle="Every dispatch is labelled 'Sent (demo)' — nothing real is ever sent" action={<Mail className="h-4 w-4 text-ink-tertiary" aria-hidden="true" />} />
          <CardBody>
            <ul className="space-y-2">
              {settings.emailTemplates.map((t) => (
                <li key={t.id} className="rounded-lg bg-page p-3">
                  <p className="flex flex-wrap items-center gap-2 text-xs font-semibold text-ink">
                    {t.subject}
                    <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-accent-dark">
                      Sent (demo)
                    </span>
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-ink-secondary">{t.body}</p>
                  <p className="mt-1 font-mono text-[9px] text-ink-tertiary">{t.key}</p>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>

        {/* Integrations */}
        <Card>
          <CardHeader title="Integration settings" subtitle="No backend exists in this phase (Spec §1.1)" action={<Server className="h-4 w-4 text-ink-tertiary" aria-hidden="true" />} />
          <CardBody>
            <dl className="grid grid-cols-1 gap-2 text-xs">
              <div className="flex items-center justify-between rounded-lg bg-page p-3">
                <dt className="text-ink-secondary">Core banking feed</dt>
                <dd className="font-semibold text-ink-tertiary">{settings.integrations.coreBankingFeed}</dd>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-page p-3">
                <dt className="text-ink-secondary">External data provider</dt>
                <dd className="font-semibold text-ink-tertiary">{settings.integrations.externalDataProvider}</dd>
              </div>
            </dl>
            <p className="mt-2 text-[10px] text-ink-tertiary">
              Integration endpoints activate with the Spring Boot backend phase; the prototype never calls external
              systems.
            </p>
          </CardBody>
        </Card>

        {/* Feature flags */}
        <Card>
          <CardHeader title="Feature flags" subtitle="Prototype feature toggles (session-only)" action={<Database className="h-4 w-4 text-ink-tertiary" aria-hidden="true" />} />
          <CardBody className="space-y-3">
            {settings.featureFlags.map((f) => (
              <Toggle
                key={f.id}
                label={f.label}
                help={f.description}
                checked={f.enabled}
                disabled={ro || busy}
                onCheckedChange={() => void toggleFlag(f.id)}
              />
            ))}
          </CardBody>
        </Card>

        {/* Prototype data reset */}
        <Card className="xl:col-span-2 border-error/30">
          <CardHeader
            title="Prototype data reset"
            subtitle="Restore every mutable demo repository to the initial fictional dataset (§17.4)"
            action={<RefreshCw className="h-4 w-4 text-error" aria-hidden="true" />}
          />
          <CardBody>
            <p className="text-xs text-ink-secondary">
              Resets user provisioning, permission overrides, team/workflow/jurisdiction/category edits, settings,
              notification subscriptions and the audit trail — plus every supervisory module (examinations, findings,
              enforcement, reports, …). Same action as Command Centre → Refresh demo data.
            </p>
            <Button variant="danger" className="mt-3" iconLeft={<RefreshCw className="h-3.5 w-3.5" />} disabled={busy} onClick={() => setConfirmReset(true)}>
              Reset demo data
            </Button>
          </CardBody>
        </Card>
      </div>

      <AdminHonestyFooter />

      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        onConfirm={() => {
          setConfirmReset(false)
          void resetDemoData()
        }}
        title="Reset all demo data?"
        message="Every prototype-session change across all modules is discarded and the initial fictional dataset is restored. This cannot be undone within the session."
        confirmLabel="Reset demo data"
        variant="danger"
        loading={busy}
      />
    </div>
  )
}

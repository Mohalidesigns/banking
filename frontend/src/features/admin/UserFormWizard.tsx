import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Send } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { Checkbox, Select, TextInput } from '@/components/forms/FormControls'
import { ConflictWarnings } from '@/features/admin/panels'
import { adminService } from '@/services/mock/MockAdminService'
import type { SimulatedDispatch } from '@/services/contracts/AdminService'
import { DEMO_ROLE_LABELS, DEMO_ROLE_ORDER, INSTITUTION_ROLES, type DemoRole } from '@/types/auth'
import type { ActorContext } from '@/types/common'
import type {
  AdminAccountStatus,
  AdminUser,
  AdminUserType,
  DataClassification,
  MfaStatus,
  SaveAdminUserInput,
} from '@/types/admin'
import { formatDate } from '@/utils/datetime'
import { cx } from '@/utils/cx'

/**
 * Create / edit demo user wizard (Spec §14.1): Personal information →
 * Access → Security → Review. Provisioning is a prototype-session action;
 * the review step surfaces conflict / segregation-of-duties warnings and the
 * completion panel carries the §17.4 'Sent (demo)' simulated-email honesty
 * label. Never pretends a real account or communication exists.
 */

const STEPS = ['Personal information', 'Access', 'Security', 'Review'] as const

export interface UserWizardOptionSets {
  departments: string[]
  jurisdictions: Array<{ id: string; code: string; name: string }>
  teams: Array<{ id: string; name: string }>
  institutions: Array<{ id: string; name: string; code: string }>
  supervisors: string[]
}

interface DraftState extends SaveAdminUserInput {}

const emptyDraft = (): DraftState => ({
  firstName: '',
  lastName: '',
  displayName: '',
  staffId: '',
  email: '',
  phone: '',
  jobTitle: '',
  department: '',
  supervisorName: '',
  userType: 'regulator-staff',
  roles: [],
  permissionProfileId: '',
  jurisdictionIds: [],
  institutionIds: [],
  portfolioLabel: '',
  teamIds: [],
  dataClassificationClearance: 'Internal',
  mfaStatus: 'Required',
  authenticationMethod: 'Password + MFA (demo)',
  sessionPolicy: 'Standard (12h idle timeout)',
  accountStartDate: new Date().toISOString().slice(0, 10),
  accountEndDate: '',
  accountStatus: 'Pending',
})

const draftFromUser = (u: AdminUser): DraftState => ({
  firstName: u.firstName,
  lastName: u.lastName,
  displayName: u.displayName,
  staffId: u.staffId,
  email: u.email,
  phone: u.phone,
  jobTitle: u.jobTitle,
  department: u.department,
  supervisorName: u.supervisorName ?? '',
  userType: u.userType,
  roles: [...u.roles],
  permissionProfileId: u.permissionProfileId,
  jurisdictionIds: [...u.jurisdictionIds],
  institutionIds: [...u.institutionIds],
  portfolioLabel: u.portfolioLabel ?? '',
  teamIds: [...u.teamIds],
  dataClassificationClearance: u.dataClassificationClearance,
  mfaStatus: u.mfaStatus,
  authenticationMethod: u.authenticationMethod,
  sessionPolicy: u.sessionPolicy,
  accountStartDate: u.accountStartDate,
  accountEndDate: u.accountEndDate ?? '',
  accountStatus: u.accountStatus,
})

export function UserFormWizard({
  open,
  onClose,
  onSaved,
  editing,
  options,
  actor,
}: {
  open: boolean
  onClose: () => void
  onSaved: (result: { user: AdminUser; dispatch?: SimulatedDispatch; edited: boolean }) => void
  /** Present = edit mode (§14.2 "Edit profile"). */
  editing?: AdminUser | null
  options: UserWizardOptionSets
  actor: ActorContext
}) {
  const [step, setStep] = useState(0)
  const [draft, setDraft] = useState<DraftState>(emptyDraft)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [conflicts, setConflicts] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<{ user: AdminUser; dispatch?: SimulatedDispatch; edited: boolean } | null>(null)

  // Reset the wizard whenever it (re)opens — avoids stale step/draft between
  // create and edit launches without a set-state-in-effect on every render.
  useEffect(() => {
    if (open) {
      setStep(0)
      setErrors({})
      setConflicts([])
      setDone(null)
      setDraft(editing ? draftFromUser(editing) : emptyDraft())
    }
  }, [open, editing])

  const set = <K extends keyof DraftState>(key: K, value: DraftState[K]) =>
    setDraft((d) => ({ ...d, [key]: value }))

  const toggleRole = (role: DemoRole) =>
    setDraft((d) => ({
      ...d,
      roles: d.roles.includes(role) ? d.roles.filter((r) => r !== role) : [...d.roles, role],
      permissionProfileId: d.roles.includes(role)
        ? d.roles.filter((r) => r !== role)[0] ?? ''
        : role,
    }))

  const toggleInList = (key: 'jurisdictionIds' | 'institutionIds' | 'teamIds', value: string) =>
    setDraft((d) => ({
      ...d,
      [key]: d[key].includes(value) ? d[key].filter((v) => v !== value) : [...d[key], value],
    }))

  const validateStep = (s: number): boolean => {
    const next: Record<string, string> = {}
    if (s === 0) {
      if (!draft.firstName.trim()) next.firstName = 'First name is required.'
      if (!draft.lastName.trim()) next.lastName = 'Last name is required.'
      if (!draft.staffId.trim()) next.staffId = 'Staff ID is required.'
      if (!draft.email.trim()) next.email = 'Work email is required.'
      else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(draft.email)) next.email = 'Enter a valid email address.'
      if (!draft.jobTitle.trim()) next.jobTitle = 'Job title is required.'
      if (!draft.department) next.department = 'Department is required.'
    }
    if (s === 1) {
      if (draft.roles.length === 0) next.roles = 'Assign at least one role.'
    }
    if (s === 2) {
      if (!draft.accountStartDate) next.accountStartDate = 'Account start date is required.'
      if (draft.accountEndDate && draft.accountEndDate < draft.accountStartDate)
        next.accountEndDate = 'End date must be on or after the start date.'
    }
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const gotoReview = async () => {
    setBusy(true)
    const warnings = await adminService.computeConflicts(draft.roles, draft.userType)
    setConflicts(warnings)
    setBusy(false)
    setStep(3)
  }

  const next = () => {
    if (!validateStep(step)) return
    if (step === 2) {
      void gotoReview()
      return
    }
    setStep((s) => Math.min(s + 1, 3))
  }

  const save = async () => {
    setBusy(true)
    try {
      const payload: SaveAdminUserInput = {
        ...draft,
        displayName: draft.displayName.trim() || `${draft.firstName} ${draft.lastName}`.trim(),
        supervisorName: draft.supervisorName || undefined,
        accountEndDate: draft.accountEndDate || undefined,
        portfolioLabel: draft.portfolioLabel || undefined,
      }
      if (editing) {
        const user = await adminService.updateUser(editing.id, payload, actor)
        setBusy(false)
        if (user) {
          const result = { user, edited: true }
          setDone(result)
          onSaved(result)
        }
        return
      }
      const result = await adminService.createUser(payload, actor)
      setBusy(false)
      const out = { user: result.user, dispatch: result.dispatch, edited: false }
      setDone(out)
      onSaved(out)
    } catch {
      setBusy(false)
    }
  }

  const regulatorRoles = DEMO_ROLE_ORDER.filter((r) => !INSTITUTION_ROLES.includes(r))

  const summary = useMemo(
    () => [
      ['Name', `${draft.firstName} ${draft.lastName}`.trim() || '—'],
      ['Staff ID', draft.staffId || '—'],
      ['Work email', draft.email || '—'],
      ['Department', draft.department || '—'],
      ['Job title', draft.jobTitle || '—'],
      ['User type', draft.userType],
      ['Roles', draft.roles.map((r) => DEMO_ROLE_LABELS[r]).join(', ') || '—'],
      ['Jurisdictions', draft.jurisdictionIds.length ? draft.jurisdictionIds.map((id) => options.jurisdictions.find((j) => j.id === id)?.code ?? id).join(', ') : '—'],
      ['Teams', draft.teamIds.length ? draft.teamIds.map((id) => options.teams.find((t) => t.id === id)?.name ?? id).join(', ') : '—'],
      ['Institution scope', draft.institutionIds.length ? `${draft.institutionIds.length} institution(s)` : draft.userType === 'institution-portal' ? '—' : 'None (authority-wide)'],
      ['Clearance', draft.dataClassificationClearance],
      ['MFA', draft.mfaStatus],
      ['Account window', `${draft.accountStartDate}${draft.accountEndDate ? ` → ${draft.accountEndDate}` : ' → open'}`],
      ['Status', draft.accountStatus],
    ] as Array<[string, string]>,
    [draft, options],
  )

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="2xl"
      title={editing ? `Edit demo user — ${editing.displayName}` : 'Add demo user'}
      description={
        done
          ? 'Saved in prototype session (§17.4).'
          : `Step ${step + 1} of 4 — ${STEPS[step]} · session-only demo provisioning, nothing real is created`
      }
      footer={
        done ? (
          <div className="flex justify-end">
            <Button variant="primary" onClick={onClose}>Done</Button>
          </div>
        ) : (
          <div className="flex items-center justify-between">
            <Button
              variant="ghost"
              iconLeft={<ArrowLeft className="h-3.5 w-3.5" />}
              disabled={step === 0 || busy}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
            >
              Back
            </Button>
            <div className="flex items-center gap-2">
              {step < 3 ? (
                <Button variant="primary" iconRight={<ArrowRight className="h-3.5 w-3.5" />} loading={busy} onClick={next}>
                  {step === 2 ? 'Review' : 'Continue'}
                </Button>
              ) : (
                <Button variant="success" iconLeft={<Check className="h-3.5 w-3.5" />} loading={busy} onClick={() => void save()}>
                  {editing ? 'Save changes (demo)' : 'Save demo user'}
                </Button>
              )}
            </div>
          </div>
        )
      }
    >
      {done ? (
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-lg border border-success/40 bg-tint-green p-4">
            <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-success text-white">
              <Check className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-semibold text-ink">
                {done.edited ? 'Changes saved in prototype session' : 'Demo user provisioned'} — {done.user.displayName}
              </p>
              <p className="mt-0.5 text-xs text-ink-secondary">
                {done.user.staffId} · {done.user.roles.map((r) => DEMO_ROLE_LABELS[r]).join(', ')} ·{' '}
                {done.user.accountStatus}. Session-only (§17.4) — reset via Command Centre → Refresh demo data.
              </p>
            </div>
          </div>
          {done.dispatch && (
            <div className="rounded-lg border border-accent/40 bg-accent/10 p-4">
              <p className="flex items-center gap-2 text-xs font-semibold text-ink">
                <Send className="h-3.5 w-3.5 text-accent-dark" aria-hidden="true" />
                Provisioning email{' '}
                <span className="rounded-full bg-accent/20 px-2 py-0.5 text-[10px] uppercase tracking-wide text-accent-dark">
                  {done.dispatch.label}
                </span>
              </p>
              <p className="mt-1 text-[11px] text-ink-secondary">
                To {done.dispatch.to} — “{done.dispatch.subject}”. {done.dispatch.note}
              </p>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {/* Step indicator */}
          <ol className="flex flex-wrap items-center gap-2" aria-label="Wizard steps">
            {STEPS.map((label, i) => (
              <li key={label} className="flex items-center gap-2">
                <span
                  aria-current={i === step ? 'step' : undefined}
                  className={cx(
                    'flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-semibold',
                    i === step ? 'bg-primary text-white' : i < step ? 'bg-tint-green text-success' : 'bg-page text-ink-tertiary',
                  )}
                >
                  {i < step ? <Check className="h-3 w-3" aria-hidden="true" /> : i + 1}
                </span>
                <span className={cx('text-[11px]', i === step ? 'font-semibold text-ink' : 'text-ink-secondary')}>{label}</span>
                {i < STEPS.length - 1 && <span aria-hidden="true" className="h-px w-6 bg-line" />}
              </li>
            ))}
          </ol>

          {step === 0 && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <TextInput label="First name" required value={draft.firstName} error={errors.firstName} onChange={(e) => set('firstName', e.target.value)} />
              <TextInput label="Last name" required value={draft.lastName} error={errors.lastName} onChange={(e) => set('lastName', e.target.value)} />
              <TextInput label="Display name" help="Defaults to first + last name." value={draft.displayName} onChange={(e) => set('displayName', e.target.value)} />
              <TextInput label="Staff ID" required value={draft.staffId} error={errors.staffId} onChange={(e) => set('staffId', e.target.value)} />
              <TextInput label="Work email" required type="email" value={draft.email} error={errors.email} onChange={(e) => set('email', e.target.value)} />
              <TextInput label="Phone" value={draft.phone} onChange={(e) => set('phone', e.target.value)} />
              <TextInput label="Job title" required value={draft.jobTitle} error={errors.jobTitle} onChange={(e) => set('jobTitle', e.target.value)} />
              <Select
                label="Department"
                required
                placeholder="Select department…"
                options={options.departments.map((d) => ({ value: d, label: d }))}
                value={draft.department}
                error={errors.department}
                onChange={(e) => set('department', e.target.value)}
              />
              <Select
                label="Supervisor"
                placeholder="None"
                options={options.supervisors.map((s) => ({ value: s, label: s }))}
                value={draft.supervisorName ?? ''}
                onChange={(e) => set('supervisorName', e.target.value)}
              />
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <Select
                label="User type"
                options={[
                  { value: 'regulator-staff', label: 'Regulator staff' },
                  { value: 'institution-portal', label: 'Institution portal user' },
                  { value: 'external-specialist', label: 'External specialist' },
                  { value: 'read-only-observer', label: 'Read-only observer' },
                ]}
                value={draft.userType}
                onChange={(e) => set('userType', e.target.value as AdminUserType)}
              />
              <fieldset>
                <legend className="text-sm font-medium text-gray-700">
                  Role(s) <span className="ml-0.5 text-error" aria-hidden="true">*</span>
                </legend>
                <p className="mb-2 text-xs text-ink-secondary">
                  The 17 Spec §19 demo roles — assigning one here visualises the SAME matrix the role switcher uses.
                </p>
                {errors.roles && <p role="alert" className="mb-2 text-xs text-red-600">{errors.roles}</p>}
                <div className="grid max-h-56 grid-cols-1 gap-1.5 overflow-y-auto rounded-lg border border-line bg-page p-3 md:grid-cols-2">
                  {regulatorRoles.map((r) => (
                    <Checkbox
                      key={r}
                      label={DEMO_ROLE_LABELS[r]}
                      checked={draft.roles.includes(r)}
                      onChange={() => toggleRole(r)}
                    />
                  ))}
                  {draft.userType === 'institution-portal' &&
                    INSTITUTION_ROLES.map((r) => (
                      <Checkbox
                        key={r}
                        label={`${DEMO_ROLE_LABELS[r]} (portal)`}
                        checked={draft.roles.includes(r)}
                        onChange={() => toggleRole(r)}
                      />
                    ))}
                </div>
              </fieldset>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <fieldset>
                  <legend className="text-sm font-medium text-gray-700">Jurisdiction</legend>
                  <div className="mt-1 space-y-1.5">
                    {options.jurisdictions.map((j) => (
                      <Checkbox
                        key={j.id}
                        label={`${j.code} — ${j.name}`}
                        checked={draft.jurisdictionIds.includes(j.id)}
                        onChange={() => toggleInList('jurisdictionIds', j.id)}
                      />
                    ))}
                  </div>
                </fieldset>
                <fieldset>
                  <legend className="text-sm font-medium text-gray-700">Department / team</legend>
                  <div className="mt-1 space-y-1.5">
                    {options.teams.map((t) => (
                      <Checkbox
                        key={t.id}
                        label={t.name}
                        checked={draft.teamIds.includes(t.id)}
                        onChange={() => toggleInList('teamIds', t.id)}
                      />
                    ))}
                  </div>
                </fieldset>
              </div>
              <fieldset>
                <legend className="text-sm font-medium text-gray-700">Institution scope (portfolio)</legend>
                <div className="mt-1 grid grid-cols-1 gap-1.5 md:grid-cols-2">
                  {options.institutions.map((inst) => (
                    <Checkbox
                      key={inst.id}
                      label={`${inst.name} (${inst.code})`}
                      checked={draft.institutionIds.includes(inst.id)}
                      onChange={() => toggleInList('institutionIds', inst.id)}
                    />
                  ))}
                </div>
              </fieldset>
              <Select
                label="Data classification clearance"
                options={['Official', 'Internal', 'Confidential', 'Restricted'].map((c) => ({ value: c, label: c }))}
                value={draft.dataClassificationClearance}
                onChange={(e) => set('dataClassificationClearance', e.target.value as DataClassification)}
              />
            </div>
          )}

          {step === 2 && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Select
                label="MFA requirement"
                options={['Enabled', 'Required', 'Not enrolled'].map((m) => ({ value: m, label: m }))}
                value={draft.mfaStatus}
                onChange={(e) => set('mfaStatus', e.target.value as MfaStatus)}
              />
              <Select
                label="Authentication method"
                options={['Password + MFA (demo)', 'SSO + hardware key (demo)', 'Password only (demo — discouraged)'].map((m) => ({ value: m, label: m }))}
                value={draft.authenticationMethod}
                onChange={(e) => set('authenticationMethod', e.target.value)}
              />
              <TextInput label="Account start date" required type="date" value={draft.accountStartDate} error={errors.accountStartDate} onChange={(e) => set('accountStartDate', e.target.value)} />
              <TextInput label="Account end date" type="date" help="Optional — leave blank for an open-ended demo account." value={draft.accountEndDate ?? ''} error={errors.accountEndDate} onChange={(e) => set('accountEndDate', e.target.value)} />
              <Select
                label="Session policy"
                options={['Standard (12h idle timeout)', 'Privileged (4h idle timeout)', 'Kiosk (30m idle timeout)'].map((m) => ({ value: m, label: m }))}
                value={draft.sessionPolicy}
                onChange={(e) => set('sessionPolicy', e.target.value)}
              />
              <Select
                label="Status"
                options={['Pending', 'Active', 'Suspended', 'Deactivated'].map((m) => ({ value: m, label: m }))}
                value={draft.accountStatus}
                onChange={(e) => set('accountStatus', e.target.value as AdminAccountStatus)}
              />
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <dl className="grid grid-cols-1 gap-x-6 gap-y-1.5 rounded-lg border border-line bg-page p-4 text-xs md:grid-cols-2">
                {summary.map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-3 border-b border-line-light py-1 last:border-0">
                    <dt className="text-ink-tertiary">{k}</dt>
                    <dd className="text-right font-medium text-ink">{v}</dd>
                  </div>
                ))}
              </dl>
              <ConflictWarnings warnings={conflicts} />
              {conflicts.length === 0 && (
                <p className="text-[11px] text-ink-secondary">
                  No segregation-of-duties conflicts detected for this combination (demo check).
                </p>
              )}
              <p className="text-[10px] text-ink-tertiary">
                Saving provisions a demo user for the prototype session only — no real account, directory entry or
                email is created (§17.4).{editing ? ` Editing ${editing.staffId}, created ${formatDate(editing.createdDate)}.` : ''}
              </p>
            </div>
          )}
        </div>
      )}
    </Modal>
  )
}

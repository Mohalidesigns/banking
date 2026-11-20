import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router'
import {
  ArrowLeft,
  BadgeCheck,
  CalendarClock,
  FileText,
  Gavel,
  History,
  Landmark,
  ListTodo,
  Megaphone,
  MessageSquarePlus,
  Plus,
  Scale,
  ScrollText,
  ShieldAlert,
  X,
} from 'lucide-react'
import { LoadingSkeleton, ErrorState } from '@/components/feedback/States'
import { toast } from '@/components/feedback/toastStore'
import { Checkbox, Select, TextArea, TextInput } from '@/components/forms/FormControls'
import { RiskBadge, StatusBadge, type StatusTone } from '@/components/ui/Badges'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { ProgressBar } from '@/components/ui/Progress'
import { Tabs, type TabItem } from '@/components/ui/Tabs'
import { can } from '@/config/roles'
import { useActor } from '@/hooks/useActor'
import { enforcementService } from '@/services/mock/MockEnforcementService'
import { examinationService } from '@/services/mock/MockExaminationService'
import { institutionService } from '@/services/mock/MockInstitutionService'
import { remediationService } from '@/services/mock/MockRemediationService'
import { DemoPermissionError } from '@/services/contracts/errors'
import type { Institution } from '@/types/institution'
import type { ExaminationDetail } from '@/types/examination'
import type { CorrectiveActionDetail } from '@/types/finding'
import type {
  DirectiveType,
  EnforcementCaseDetail,
  EnforcementReviewDecision,
  EnforcementReviewStage,
  SanctionPenalty,
  SupervisoryDirective,
} from '@/types/enforcement'
import { formatDate } from '@/utils/datetime'
import { cx } from '@/utils/cx'

/**
 * Enforcement case detail (Spec §12.2, Phase 5A). Eleven tabs: Case Overview,
 * Linked Findings, Legal/Regulatory Basis, Proposed Measure, Reviews &
 * Approvals, Directive, Institution Response, Corrective Actions, Monitoring,
 * Closure, Audit History. Workflow mutations are role-gated per §19:
 * review-enforcement clears legal/policy review, approve-enforcement records
 * the authorised approval, decides the closure review and gates directive
 * issuance downstream; institution roles respond via respond-enforcement.
 * HARD RULE: the system recommendation panel is always labelled a demo
 * recommendation — never a legally authorised enforcement decision.
 */

const STATUS_TONES: Record<string, StatusTone> = {
  Open: 'fieldwork',
  'Under Investigation': 'reporting',
  'Sanction Imposed': 'overdue',
  Closed: 'closed',
}

const STAGE_TONES: Record<string, StatusTone> = {
  Draft: 'draft',
  'Legal Review': 'reporting',
  'Authorised Approval': 'planning',
  'Measure Issued': 'fieldwork',
  Monitoring: 'active',
  'Closure Review': 'reporting',
  Closed: 'closed',
}

const DIRECTIVE_TYPES: DirectiveType[] = ['Corrective', 'Liquidity Buffer', 'Capital Restoration', 'Information Request', 'Restriction']

const today = (): string => new Date().toISOString().slice(0, 10)

interface DirectiveDraft {
  title: string
  type: DirectiveType
  responseDeadline: string
  directiveText: string
  citations: string
  actions: Array<{ label: string; deadline: string }>
}

export function EnforcementCaseDetailPage() {
  const { caseId } = useParams<{ caseId: string }>()
  const navigate = useNavigate()
  const actor = useActor()
  const canManage = can(actor.actorRole, 'manage-enforcement')
  const canReview = can(actor.actorRole, 'review-enforcement')
  const canApprove = can(actor.actorRole, 'approve-enforcement')
  const canRespond = can(actor.actorRole, 'respond-enforcement')

  const [caseDetail, setCaseDetail] = useState<EnforcementCaseDetail | null | undefined>(undefined) // undefined = loading, null = not found
  const [institution, setInstitution] = useState<Institution | null>(null)
  const [exams, setExams] = useState<ExaminationDetail[]>([])
  const [caps, setCaps] = useState<CorrectiveActionDetail[]>([])
  const [directives, setDirectives] = useState<SupervisoryDirective[]>([])
  const [sanctions, setSanctions] = useState<SanctionPenalty[]>([])
  const [activeTab, setActiveTab] = useState('overview')
  const [busy, setBusy] = useState(false)

  // Modals
  const [reviewOpen, setReviewOpen] = useState<{ stage: EnforcementReviewStage; decision: EnforcementReviewDecision } | null>(null)
  const [reviewComment, setReviewComment] = useState('')
  const [directiveOpen, setDirectiveOpen] = useState(false)
  const [directiveDraft, setDirectiveDraft] = useState<DirectiveDraft>({
    title: '',
    type: 'Corrective',
    responseDeadline: '',
    directiveText: '',
    citations: '',
    actions: [{ label: '', deadline: today() }],
  })
  const [responseOpen, setResponseOpen] = useState(false)
  const [responseDraft, setResponseDraft] = useState({ position: 'Accepted' as 'Accepted' | 'Partially Accepted' | 'Disputed', responseText: '', committedDate: '' })
  const [closureOpen, setClosureOpen] = useState<'close' | 'reject' | null>(null)
  const [closureRationale, setClosureRationale] = useState('')

  const load = useCallback(async () => {
    if (!caseId) return
    const detail = await enforcementService.getCase(caseId)
    setCaseDetail(detail ?? null)
    if (!detail) return
    const [inst, examList, directiveList, sanctionList] = await Promise.all([
      institutionService.getById(detail.institutionId).catch(() => null),
      examinationService.list({}),
      enforcementService.listDirectives({ caseRef: detail.reference }),
      enforcementService.listSanctions({ caseRef: detail.reference }),
    ])
    const capList = await Promise.all(detail.capRefs.map((ref) => remediationService.getByReference(ref)))
    setInstitution(inst)
    setExams(examList)
    setDirectives(directiveList)
    setSanctions(sanctionList)
    setCaps(capList.filter((c): c is CorrectiveActionDetail => Boolean(c)))
  }, [caseId])

  useEffect(() => {
    void load()
  }, [load])

  const runAction = async (label: string, fn: () => Promise<unknown>) => {
    setBusy(true)
    try {
      await fn()
      await load()
      setBusy(false) // release BEFORE toasting (4A lesson)
      toast.success('Demo action completed', `${label} — saved in prototype session. Nothing real is enforced.`)
    } catch (err) {
      setBusy(false)
      if (err instanceof DemoPermissionError) toast.error('Demo permission denied', err.message)
      else toast.error('Demo action failed', `${label} could not be completed in the prototype: ${err instanceof Error ? err.message : 'unknown error'}`)
    }
  }

  const examByRef = useMemo(() => new Map(exams.map((e) => [e.reference, e])), [exams])

  if (caseDetail === undefined) {
    return <LoadingSkeleton rows={10} variant="cards" />
  }
  if (caseDetail === null) {
    return (
      <div>
        <ErrorState
          title="Enforcement case not found"
          message={`No demo case matches "${caseId}". It may have been removed by a demo-data reset.`}
          onRetry={() => void load()}
        />
        <div className="flex justify-center pb-8">
          <Button variant="outline" iconLeft={<ArrowLeft className="h-3.5 w-3.5" />} onClick={() => navigate('/app/enforcement')}>
            Back to Enforcement Register
          </Button>
        </div>
      </div>
    )
  }

  const c = caseDetail
  const hasAuthorisedApproval = c.reviews.some((r) => r.stage === 'Authorised Approval' && r.decision === 'Approved')
  const linkedExam = c.examinationRef ? examByRef.get(c.examinationRef) : undefined

  const tabs: TabItem[] = [
    {
      id: 'overview',
      label: 'Case Overview',
      icon: <Gavel className="h-3.5 w-3.5" />,
      content: (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <Card className="p-5 lg:col-span-2">
            <h3 className="mb-3 text-sm font-semibold text-ink">Case summary</h3>
            <p className="text-sm text-ink-secondary">{c.summary}</p>
            <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <DetailTerm label="Institution">
                <button
                  type="button"
                  className="cursor-pointer text-[13px] font-medium text-primary hover:underline"
                  onClick={() => navigate(`/app/institutions/${c.institutionId}`)}
                >
                  {institution?.tradingName ?? 'Demo institution'}
                </button>
              </DetailTerm>
              <DetailTerm label="Responsible officer">{c.officerName}</DetailTerm>
              <DetailTerm label="Date opened">{formatDate(c.openedDate)}</DetailTerm>
              <DetailTerm label="Response deadline">
                {c.responseDeadline ? formatDate(c.responseDeadline) : '—'}
              </DetailTerm>
              <DetailTerm label="Measure type">{c.measureType}</DetailTerm>
              <DetailTerm label="Severity">
                <RiskBadge rating={c.severity} />
              </DetailTerm>
              <DetailTerm label="Status">
                <StatusBadge status={c.status} tone={STATUS_TONES[c.status] ?? 'draft'} />
              </DetailTerm>
              <DetailTerm label="Workflow stage">
                <StatusBadge status={c.stage} tone={STAGE_TONES[c.stage] ?? 'draft'} />
              </DetailTerm>
            </dl>
          </Card>
          <Card className="p-5">
            <h3 className="mb-3 text-sm font-semibold text-ink">Linked records</h3>
            <div className="space-y-3 text-xs">
              <RefRow
                icon={<FileText className="h-3.5 w-3.5 text-primary" />}
                label="Findings"
                refs={c.findingRefs}
                onOpen={(ref) => {
                  const f = c.findingIds[c.findingRefs.indexOf(ref)]
                  if (f) navigate(`/app/findings/${f}`)
                }}
              />
              {c.examinationRef && (
                <RefRow
                  icon={<Landmark className="h-3.5 w-3.5 text-primary" />}
                  label="Examination"
                  refs={[c.examinationRef]}
                  onOpen={() => linkedExam && navigate(`/app/examinations/${linkedExam.id}`)}
                  unlinked={!linkedExam}
                />
              )}
              <RefRow
                icon={<ShieldAlert className="h-3.5 w-3.5 text-primary" />}
                label="Early-warning alerts"
                refs={c.alertRefs}
                onOpen={(ref) => navigate(`/app/early-warnings?reference=${encodeURIComponent(ref)}`)}
              />
              <RefRow
                icon={<Megaphone className="h-3.5 w-3.5 text-primary" />}
                label="Directives"
                refs={c.directiveRefs}
                onOpen={(ref) => navigate(`/app/directives?reference=${encodeURIComponent(ref)}`)}
              />
              <RefRow
                icon={<BadgeCheck className="h-3.5 w-3.5 text-primary" />}
                label="Sanctions"
                refs={c.sanctionRefs}
                onOpen={(ref) => navigate(`/app/sanctions?reference=${encodeURIComponent(ref)}`)}
              />
              <RefRow
                icon={<ListTodo className="h-3.5 w-3.5 text-primary" />}
                label="Corrective action plans"
                refs={c.capRefs}
                onOpen={(ref) => navigate(`/app/corrective-action-plans?cap=${encodeURIComponent(ref)}`)}
              />
            </div>
            <p className="mt-4 rounded-lg bg-page p-3 text-[10px] text-ink-secondary">
              Prototype honesty: references resolve inside the one fictional demo dataset — nothing real is
              issued, sent or enforced.
            </p>
          </Card>
        </div>
      ),
    },
    {
      id: 'findings',
      label: 'Linked Findings',
      count: c.findingRefs.length,
      content:
        c.findingRefs.length === 0 ? (
          <EmptyTab text="No findings are linked to this case in the demo dataset." />
        ) : (
          <div className="space-y-3">
            {c.findingRefs.map((ref, i) => {
              const findingId = c.findingIds[i]
              return (
                <Card key={ref} className="flex items-center justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <p className="font-mono text-[11px] font-semibold text-primary">{ref}</p>
                    <p className="text-xs text-ink-secondary">
                      Linked finding — open the finding record for the five-Cs documentation, management
                      response and approval trail.
                    </p>
                  </div>
                  {findingId ? (
                    <Button variant="outline" size="sm" onClick={() => navigate(`/app/findings/${findingId}`)}>
                      Open finding
                    </Button>
                  ) : (
                    <StatusBadge status="Not in demo dataset" tone="draft" />
                  )}
                </Card>
              )
            })}
          </div>
        ),
    },
    {
      id: 'basis',
      label: 'Legal/Regulatory Basis',
      count: c.basis.length,
      content: (
        <div className="space-y-3">
          {c.basis.map((b) => {
            const code = b.citation.split(' §')[0]
            return (
              <Card key={b.id} className="p-4">
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <ScrollText className="h-4 w-4 text-primary" aria-hidden="true" />
                  {b.requirementId ? (
                    <button
                      type="button"
                      className="cursor-pointer rounded-full bg-tint-blue px-2.5 py-1 font-mono text-[11px] font-semibold text-primary hover:underline"
                      onClick={() =>
                        navigate(
                          `/app/regulatory/frameworks?framework=${encodeURIComponent(code)}&requirement=${encodeURIComponent(b.requirementId!)}`,
                        )
                      }
                    >
                      {b.citation}
                    </button>
                  ) : (
                    <span className="rounded-full bg-gray-100 px-2.5 py-1 font-mono text-[11px] font-semibold text-gray-700">
                      {b.citation}
                    </span>
                  )}
                  {b.requirementId && (
                    <span className="text-[10px] text-ink-secondary">resolves to a §10.1 requirement record</span>
                  )}
                </div>
                <p className="text-xs text-ink-secondary">{b.description}</p>
              </Card>
            )
          })}
        </div>
      ),
    },
    {
      id: 'measure',
      label: 'Proposed Measure',
      content: (
        <div className="space-y-4">
          <Card className="p-5">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold text-ink">{c.proposedMeasure.measureType}</h3>
              <RiskBadge rating={c.proposedMeasure.severity} />
              {hasAuthorisedApproval ? (
                <StatusBadge status="Authorised approval recorded" tone="active" />
              ) : (
                <StatusBadge status="Awaiting authorised approval" tone="fieldwork" />
              )}
            </div>
            <p className="text-sm text-ink-secondary">{c.proposedMeasure.proposedAction}</p>
            {c.proposedMeasure.evidenceRefs.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-ink-secondary">Supporting evidence:</span>
                {c.proposedMeasure.evidenceRefs.map((ref) => (
                  <span key={ref} className="rounded-full bg-tint-purple px-2.5 py-1 font-mono text-[10px] font-semibold text-purple">
                    {ref}
                  </span>
                ))}
              </div>
            )}
          </Card>
          {c.proposedMeasure.systemRecommendation && (
            <Card className="border-warning/40 bg-tint-yellow p-5">
              <p className="mb-1 flex items-center gap-2 text-xs font-bold tracking-wide text-warning uppercase">
                <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                Demo system recommendation — not an authorised decision
              </p>
              <p className="text-xs text-ink-secondary">{c.proposedMeasure.systemRecommendation}</p>
              <p className="mt-2 text-[10px] text-ink-secondary">
                Spec §12.2: a system-generated recommendation never constitutes a legally authorised
                enforcement decision. Only the authorised approval recorded in Reviews &amp; Approvals does.
              </p>
            </Card>
          )}
        </div>
      ),
    },
    {
      id: 'reviews',
      label: 'Reviews & Approvals',
      count: c.reviews.length,
      content: (
        <div className="space-y-4">
          {(canReview || canApprove) && !c.closure && (
            <Card className="flex flex-wrap items-center gap-2 p-4">
              <span className="text-xs font-semibold text-ink">Record a review step (demo):</span>
              {canReview && (
                <>
                  <Button variant="outline" size="sm" disabled={busy} onClick={() => openReview('Legal Review', 'Cleared')}>
                    Clear legal review
                  </Button>
                  <Button variant="outline" size="sm" disabled={busy} onClick={() => openReview('Policy Review', 'Cleared')}>
                    Clear policy review
                  </Button>
                  <Button variant="outline" size="sm" disabled={busy} onClick={() => openReview('Legal Review', 'Returned')}>
                    Return to legal
                  </Button>
                </>
              )}
              {canApprove && (
                <>
                  <Button
                    variant="primary"
                    size="sm"
                    iconLeft={<Scale className="h-3.5 w-3.5" />}
                    disabled={busy || c.stage !== 'Authorised Approval'}
                    onClick={() => openReview('Authorised Approval', 'Approved')}
                  >
                    Record authorised approval
                  </Button>
                  <Button variant="danger" size="sm" disabled={busy || c.stage !== 'Authorised Approval'} onClick={() => openReview('Authorised Approval', 'Rejected')}>
                    Reject measure
                  </Button>
                </>
              )}
              {c.stage !== 'Authorised Approval' && canApprove && (
                <p className="w-full text-[10px] text-ink-secondary">
                  Authorised approval becomes available once legal review has cleared the case
                  (current stage: {c.stage}).
                </p>
              )}
            </Card>
          )}
          {!canReview && !canApprove && (
            <PermissionNote text="Your demo role cannot record enforcement reviews (Spec §19). Switch to Legal/Enforcement Officer or an authorised approver role to demo this workflow." />
          )}
          {c.reviews.length === 0 ? (
            <EmptyTab text="No review events recorded yet." />
          ) : (
            <ol className="space-y-3">
              {[...c.reviews].reverse().map((r) => (
                <li key={r.id}>
                  <Card className="p-4">
                    <div className="mb-1 flex flex-wrap items-center gap-2">
                      <StatusBadge
                        status={r.decision}
                        tone={r.decision === 'Approved' || r.decision === 'Cleared' ? 'active' : r.decision === 'Rejected' || r.decision === 'Returned' ? 'overdue' : 'planning'}
                      />
                      <span className="text-xs font-semibold text-ink">{r.stage}</span>
                      <span className="text-[10px] text-ink-secondary">{formatDate(r.at)}</span>
                    </div>
                    <p className="text-xs text-ink-secondary">
                      {r.actorName} — {r.actorRoleLabel}
                    </p>
                    {r.comment && <p className="mt-1 text-xs text-ink">{r.comment}</p>}
                  </Card>
                </li>
              ))}
            </ol>
          )}
        </div>
      ),
    },
    {
      id: 'directive',
      label: 'Directive',
      count: directives.length,
      content: (
        <div className="space-y-4">
          {canManage && !c.closure && (
            <Card className="flex flex-wrap items-center justify-between gap-2 p-4">
              <div className="text-xs text-ink-secondary">
                {hasAuthorisedApproval
                  ? 'Authorised approval is recorded — a demo directive may be issued under this case (Spec §12.2 step 8).'
                  : 'A directive can only be issued after the authorised approval is recorded (Spec §12.2 hard rule).'}
              </div>
              <Button
                variant="primary"
                size="sm"
                iconLeft={<Megaphone className="h-3.5 w-3.5" />}
                disabled={busy || !hasAuthorisedApproval}
                onClick={() => {
                  setDirectiveDraft({
                    title: `Directive under ${c.reference} — ${institution?.tradingName ?? 'demo institution'}`,
                    type: 'Corrective',
                    responseDeadline: '',
                    directiveText: '',
                    citations: c.basis.map((b) => b.citation).join(', '),
                    actions: [{ label: '', deadline: today() }],
                  })
                  setDirectiveOpen(true)
                }}
              >
                Issue demo directive
              </Button>
            </Card>
          )}
          {directives.length === 0 ? (
            <EmptyTab text="No directive has been issued under this case yet in the demo dataset." />
          ) : (
            directives.map((d) => (
              <Card key={d.id} className="p-5">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[11px] font-semibold text-primary">{d.reference}</span>
                  <StatusBadge status={d.status} />
                  <span className="text-xs font-semibold text-ink">{d.title}</span>
                </div>
                <p className="line-clamp-3 text-xs text-ink-secondary">{d.directiveText}</p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {d.issuedDate && <span className="text-[10px] text-ink-secondary">Issued {formatDate(d.issuedDate)}</span>}
                  {d.responseDeadline && (
                    <span className={cx('text-[10px]', d.responseDeadline < today() && d.status !== 'Closed' ? 'font-semibold text-error' : 'text-ink-secondary')}>
                      Response due {formatDate(d.responseDeadline)}
                    </span>
                  )}
                  <Button variant="outline" size="sm" onClick={() => navigate(`/app/directives?reference=${encodeURIComponent(d.reference)}`)}>
                    Open in directive register
                  </Button>
                </div>
              </Card>
            ))
          )}
        </div>
      ),
    },
    {
      id: 'response',
      label: 'Institution Response',
      count: c.responses.length,
      content: (
        <div className="space-y-4">
          {canRespond && !c.closure && (
            <Card className="flex items-center justify-between gap-2 p-4">
              <span className="text-xs text-ink-secondary">
                Record the institution's formal response to this case (demo — mirrors the institution portal flow).
              </span>
              <Button variant="outline" size="sm" iconLeft={<MessageSquarePlus className="h-3.5 w-3.5" />} disabled={busy} onClick={() => setResponseOpen(true)}>
                Record response
              </Button>
            </Card>
          )}
          {c.responses.length === 0 ? (
            <EmptyTab text="No institution response recorded yet." />
          ) : (
            c.responses.map((r) => (
              <Card key={r.id} className="p-4">
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <StatusBadge status={r.position} tone={r.position === 'Accepted' ? 'active' : r.position === 'Disputed' ? 'overdue' : 'fieldwork'} />
                  <span className="text-xs font-semibold text-ink">{r.respondedByName}</span>
                  <span className="text-[10px] text-ink-secondary">
                    {r.respondedByOrg} · {formatDate(r.at)}
                  </span>
                </div>
                <p className="text-xs text-ink-secondary">{r.responseText}</p>
                {r.committedDate && (
                  <p className="mt-1 text-[10px] text-ink-secondary">Committed date: {formatDate(r.committedDate)}</p>
                )}
              </Card>
            ))
          )}
        </div>
      ),
    },
    {
      id: 'caps',
      label: 'Corrective Actions',
      count: caps.length,
      content:
        caps.length === 0 ? (
          <EmptyTab text="No corrective action plans are managed under this case. The §12.3 CAP register shows the supervisory-side view of all demo CAPs." />
        ) : (
          <div className="space-y-3">
            <p className="text-xs text-ink-secondary">
              These are the SAME remediation-module records (Spec §7.8) — the supervisory-side register lives under
              Corrective Action Plans. Progress, milestones and validation are managed there.
            </p>
            {caps.map((cap) => (
              <Card key={cap.id} className="p-5">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[11px] font-semibold text-primary">{cap.reference}</span>
                  <StatusBadge status={cap.status} />
                  <StatusBadge status={cap.validationStatus} />
                  {cap.findingRef && <span className="font-mono text-[10px] text-ink-secondary">{cap.findingRef}</span>}
                </div>
                <p className="mb-2 line-clamp-2 text-xs text-ink">{cap.title}</p>
                <ProgressBar
                  value={cap.progressPct}
                  showValue
                  tone={cap.progressPct >= 100 ? 'success' : cap.status === 'Overdue' ? 'error' : 'primary'}
                  label={`${cap.reference} progress`}
                />
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <span className={cx('text-[10px]', !cap.closure && cap.dueDate < today() && cap.progressPct < 100 ? 'font-semibold text-error' : 'text-ink-secondary')}>
                    Due {formatDate(cap.dueDate)}
                  </span>
                  <span className="text-[10px] text-ink-secondary">Owner: {cap.ownerName}</span>
                  <Button variant="outline" size="sm" onClick={() => navigate(`/app/corrective-action-plans?cap=${encodeURIComponent(cap.reference)}`)}>
                    Open in CAP register
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => navigate('/app/remediation')}>
                    Remediation workspace
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        ),
    },
    {
      id: 'monitoring',
      label: 'Monitoring',
      count: c.monitoring.length,
      content: (
        <div className="space-y-4">
          {canManage && !c.closure && (
            <Card className="p-4">
              <MonitoringForm
                busy={busy}
                onSubmit={(note, assessment) =>
                  runAction('Monitoring entry added', () => enforcementService.addCaseMonitoring(c.reference, note, assessment, actor))
                }
              />
            </Card>
          )}
          {c.monitoring.length === 0 ? (
            <EmptyTab text="No monitoring entries recorded yet." />
          ) : (
            <ol className="space-y-3">
              {[...c.monitoring].reverse().map((m) => (
                <li key={m.id}>
                  <Card className="p-4">
                    <div className="mb-1 flex flex-wrap items-center gap-2">
                      {m.assessment && (
                        <StatusBadge status={m.assessment} tone={m.assessment === 'On Track' ? 'active' : m.assessment === 'Concerns' ? 'fieldwork' : 'overdue'} />
                      )}
                      <span className="text-xs font-semibold text-ink">{m.byName}</span>
                      <span className="text-[10px] text-ink-secondary">{formatDate(m.at)}</span>
                    </div>
                    <p className="text-xs text-ink-secondary">{m.note}</p>
                  </Card>
                </li>
              ))}
            </ol>
          )}
        </div>
      ),
    },
    {
      id: 'closure',
      label: 'Closure',
      content: (
        <div className="space-y-4">
          {c.closure ? (
            <Card className={cx('p-5', c.closure.decision === 'Closed' ? 'border-success/40' : 'border-error/40')}>
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <StatusBadge status={c.closure.decision} tone={c.closure.decision === 'Closed' ? 'active' : 'overdue'} />
                <span className="text-xs text-ink-secondary">
                  {c.closure.decidedByName} ({c.closure.decidedByRoleLabel}) · {formatDate(c.closure.at)}
                </span>
              </div>
              <p className="text-xs text-ink">{c.closure.rationale}</p>
            </Card>
          ) : (
            <>
              {canManage && c.stage !== 'Closure Review' && (
                <Card className="flex items-center justify-between gap-2 p-4">
                  <span className="text-xs text-ink-secondary">
                    Move the case to the closure-review stage once mandated actions are complete (Spec §12.2 step 9).
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busy || c.stage === 'Closed'}
                    onClick={() => runAction('Closure review requested', () => enforcementService.requestCaseClosure(c.reference, actor))}
                  >
                    Request closure review
                  </Button>
                </Card>
              )}
              {canApprove && c.stage === 'Closure Review' && (
                <Card className="flex flex-wrap items-center justify-between gap-2 border-accent/40 p-4">
                  <span className="text-xs font-semibold text-ink">
                    Closure review — authorised decision required (institution roles can never close an enforcement case).
                  </span>
                  <span className="flex gap-2">
                    <Button variant="success" size="sm" disabled={busy} onClick={() => setClosureOpen('close')}>
                      Approve closure
                    </Button>
                    <Button variant="danger" size="sm" disabled={busy} onClick={() => setClosureOpen('reject')}>
                      Reject closure
                    </Button>
                  </span>
                </Card>
              )}
              {!canManage && !canApprove && (
                <PermissionNote text="Your demo role cannot take closure actions. Closure review is reserved for authorised approvers (Spec §19)." />
              )}
              <Card className="p-5">
                <h3 className="mb-2 text-sm font-semibold text-ink">Closure validation checklist (demo)</h3>
                <ul className="space-y-2 text-xs text-ink-secondary">
                  <ChecklistRow ok={hasAuthorisedApproval} label="Authorised approval recorded for the measure" />
                  <ChecklistRow ok={c.responses.length > 0} label="Institution response on file" />
                  <ChecklistRow ok={caps.length === 0 || caps.every((cap) => Boolean(cap.closure))} label="All linked corrective action plans closed" />
                  <ChecklistRow
                    ok={directives.length === 0 || directives.every((d) => d.status === 'Closed' || d.status === 'Complied')}
                    label="All linked directives complied or closed"
                  />
                  <ChecklistRow
                    ok={sanctions.length === 0 || sanctions.every((s) => s.status === 'Imposed' || s.status === 'Lifted' || s.status === 'Closed' || s.status === 'Settled')}
                    label="Sanctions resolved (imposed, lifted or settled)"
                  />
                </ul>
              </Card>
            </>
          )}
        </div>
      ),
    },
    {
      id: 'audit',
      label: 'Audit History',
      count: c.auditTrail.length,
      content: (
        <ol className="space-y-2">
          {[...c.auditTrail].reverse().map((a) => (
            <li key={a.id}>
              <Card className="flex items-start gap-3 p-4">
                <History className="mt-0.5 h-4 w-4 shrink-0 text-ink-tertiary" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-ink">
                    {a.action} <span className="font-normal text-ink-secondary">· {a.actorName} ({a.actorRoleLabel})</span>
                  </p>
                  {a.detail && <p className="mt-0.5 text-xs text-ink-secondary">{a.detail}</p>}
                  <p className="mt-0.5 text-[10px] text-ink-tertiary">{formatDate(a.at)}</p>
                </div>
              </Card>
            </li>
          ))}
        </ol>
      ),
    },
  ]

  function openReview(stage: EnforcementReviewStage, decision: EnforcementReviewDecision) {
    setReviewComment('')
    setReviewOpen({ stage, decision })
  }

  return (
    <div>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-3">
            <span className="font-mono text-xl">{c.reference}</span>
            <StatusBadge status={c.status} tone={STATUS_TONES[c.status] ?? 'draft'} />
            <StatusBadge status={c.stage} tone={STAGE_TONES[c.stage] ?? 'draft'} />
          </span>
        }
        subtitle={
          <span className="flex flex-wrap items-center gap-x-2">
            <span>
              {c.title} · {institution?.tradingName ?? 'Demo institution'}
            </span>
            <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[9px] font-semibold tracking-wide text-accent-dark uppercase">
              Demo case — nothing real is enforced
            </span>
          </span>
        }
        breadcrumbs={[{ label: 'Enforcement Cases', path: '/app/enforcement' }, { label: c.reference }]}
        actions={
          <Button variant="outline" iconLeft={<ArrowLeft className="h-3.5 w-3.5" />} onClick={() => navigate('/app/enforcement')}>
            Back to register
          </Button>
        }
      />

      <Tabs items={tabs} activeId={activeTab} onChange={setActiveTab} />

      {/* Review modal */}
      <Modal
        open={reviewOpen !== null}
        onClose={() => setReviewOpen(null)}
        title={reviewOpen ? `${reviewOpen.stage} — ${reviewOpen.decision}` : ''}
        description="Demo workflow event. The decision is recorded with your demo role identity; nothing real is authorised."
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setReviewOpen(null)}>
              Cancel
            </Button>
            <Button
              variant={reviewOpen?.decision === 'Approved' ? 'success' : reviewOpen?.decision === 'Rejected' || reviewOpen?.decision === 'Returned' ? 'danger' : 'primary'}
              loading={busy}
              onClick={() => {
                if (!reviewOpen) return
                const { stage, decision } = reviewOpen
                setReviewOpen(null)
                void runAction(`${stage} — ${decision}`, () =>
                  enforcementService.reviewCase(c.reference, stage, decision, reviewComment.trim() || undefined, actor),
                )
              }}
            >
              Record decision
            </Button>
          </div>
        }
      >
        <TextArea
          label="Comment"
          rows={3}
          placeholder="Optional comment recorded with the review event…"
          value={reviewComment}
          onChange={(e) => setReviewComment(e.target.value)}
        />
      </Modal>

      {/* Issue directive modal */}
      <Modal
        open={directiveOpen}
        onClose={() => setDirectiveOpen(false)}
        title="Issue demo directive"
        description={`Issued under ${c.reference}. Prototype session only — no real directive is sent.`}
        size="lg"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setDirectiveOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              iconLeft={<Megaphone className="h-3.5 w-3.5" />}
              loading={busy}
              onClick={() => {
                if (!directiveDraft.title.trim() || !directiveDraft.responseDeadline || !directiveDraft.directiveText.trim()) {
                  toast.warning('Missing details', 'Title, response deadline and directive text are required.')
                  return
                }
                const actions = directiveDraft.actions.filter((a) => a.label.trim())
                setDirectiveOpen(false)
                void runAction(`Directive issued`, () =>
                  enforcementService.issueDirective(
                    {
                      institutionId: c.institutionId,
                      title: directiveDraft.title.trim(),
                      type: directiveDraft.type,
                      caseRef: c.reference,
                      findingRefs: [...c.findingRefs],
                      capRefs: [...c.capRefs],
                      citations: directiveDraft.citations.split(',').map((x) => x.trim()).filter(Boolean),
                      responseDeadline: directiveDraft.responseDeadline,
                      directiveText: directiveDraft.directiveText.trim(),
                      requiredActions: actions.map((a) => ({ label: a.label.trim(), deadline: a.deadline })),
                    },
                    actor,
                  ),
                )
              }}
            >
              Issue directive (demo)
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <TextInput
            label="Directive title"
            required
            value={directiveDraft.title}
            onChange={(e) => setDirectiveDraft({ ...directiveDraft, title: e.target.value })}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Directive type"
              options={DIRECTIVE_TYPES.map((t) => ({ value: t, label: t }))}
              value={directiveDraft.type}
              onChange={(e) => setDirectiveDraft({ ...directiveDraft, type: e.target.value as DirectiveType })}
            />
            <TextInput
              label="Response deadline"
              required
              type="date"
              value={directiveDraft.responseDeadline}
              onChange={(e) => setDirectiveDraft({ ...directiveDraft, responseDeadline: e.target.value })}
            />
          </div>
          <TextArea
            label="Directive text"
            required
            rows={4}
            placeholder="What is the institution directed to do? (demo text)"
            value={directiveDraft.directiveText}
            onChange={(e) => setDirectiveDraft({ ...directiveDraft, directiveText: e.target.value })}
          />
          <TextInput
            label="Citations (comma-separated)"
            value={directiveDraft.citations}
            onChange={(e) => setDirectiveDraft({ ...directiveDraft, citations: e.target.value })}
            placeholder="e.g. MBA/AML/2023 §6.3"
          />
          <div>
            <p className="mb-2 text-xs font-semibold text-ink-secondary">Required actions & deadlines</p>
            <div className="space-y-2">
              {directiveDraft.actions.map((a, i) => (
                <div key={i} className="flex items-end gap-2">
                  <TextInput
                    aria-label={`Required action ${i + 1} label`}
                    className="flex-1"
                    placeholder="Action label"
                    value={a.label}
                    onChange={(e) => {
                      const actions = [...directiveDraft.actions]
                      actions[i] = { ...a, label: e.target.value }
                      setDirectiveDraft({ ...directiveDraft, actions })
                    }}
                  />
                  <TextInput
                    aria-label={`Required action ${i + 1} deadline`}
                    type="date"
                    value={a.deadline}
                    onChange={(e) => {
                      const actions = [...directiveDraft.actions]
                      actions[i] = { ...a, deadline: e.target.value }
                      setDirectiveDraft({ ...directiveDraft, actions })
                    }}
                  />
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Remove action ${i + 1}`}
                    disabled={directiveDraft.actions.length === 1}
                    onClick={() => setDirectiveDraft({ ...directiveDraft, actions: directiveDraft.actions.filter((_, j) => j !== i) })}
                  >
                    <X className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
            </div>
            <Button
              variant="outline"
              size="sm"
              className="mt-2"
              iconLeft={<Plus className="h-3.5 w-3.5" />}
              onClick={() => setDirectiveDraft({ ...directiveDraft, actions: [...directiveDraft.actions, { label: '', deadline: today() }] })}
            >
              Add action
            </Button>
          </div>
        </div>
      </Modal>

      {/* Institution response modal */}
      <Modal
        open={responseOpen}
        onClose={() => setResponseOpen(false)}
        title="Record institution response"
        description="Demo response stored in the prototype session. Institution roles respond via the portal in a real deployment."
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setResponseOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              loading={busy}
              onClick={() => {
                if (!responseDraft.responseText.trim()) {
                  toast.warning('Missing response', 'Enter the response text.')
                  return
                }
                setResponseOpen(false)
                void runAction('Response recorded', () =>
                  enforcementService.addCaseResponse(
                    c.reference,
                    {
                      respondedByName: '',
                      respondedByOrg: institution?.tradingName ?? 'Demo institution',
                      position: responseDraft.position,
                      responseText: responseDraft.responseText.trim(),
                      committedDate: responseDraft.committedDate || undefined,
                    },
                    actor,
                  ),
                )
              }}
            >
              Save response (demo)
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Select
            label="Position"
            options={[
              { value: 'Accepted', label: 'Accepted' },
              { value: 'Partially Accepted', label: 'Partially Accepted' },
              { value: 'Disputed', label: 'Disputed' },
            ]}
            value={responseDraft.position}
            onChange={(e) => setResponseDraft({ ...responseDraft, position: e.target.value as typeof responseDraft.position })}
          />
          <TextArea
            label="Response"
            required
            rows={4}
            value={responseDraft.responseText}
            onChange={(e) => setResponseDraft({ ...responseDraft, responseText: e.target.value })}
          />
          <TextInput
            label="Committed date (optional)"
            type="date"
            value={responseDraft.committedDate}
            onChange={(e) => setResponseDraft({ ...responseDraft, committedDate: e.target.value })}
          />
        </div>
      </Modal>

      {/* Closure decision modal */}
      <Modal
        open={closureOpen !== null}
        onClose={() => setClosureOpen(null)}
        title={closureOpen === 'close' ? 'Approve case closure' : 'Reject case closure'}
        description="Closure review decision (Spec §12.2 / §21 acceptance). Recorded in the prototype session only."
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setClosureOpen(null)}>
              Cancel
            </Button>
            <Button
              variant={closureOpen === 'close' ? 'success' : 'danger'}
              loading={busy}
              onClick={() => {
                if (!closureRationale.trim()) {
                  toast.warning('Rationale required', 'Record the rationale for the closure decision.')
                  return
                }
                const closed = closureOpen === 'close'
                setClosureOpen(null)
                void runAction(closed ? 'Case closure approved' : 'Case closure rejected', () =>
                  enforcementService.closeCase(c.reference, closed, closureRationale.trim(), actor),
                )
                setClosureRationale('')
              }}
            >
              Record decision
            </Button>
          </div>
        }
      >
        <TextArea
          label="Rationale"
          required
          rows={4}
          placeholder="Why is closure approved/rejected? Reference the validated remediation where relevant…"
          value={closureRationale}
          onChange={(e) => setClosureRationale(e.target.value)}
        />
      </Modal>
    </div>
  )
}



function DetailTerm({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-[10px] font-semibold tracking-wide text-ink-tertiary uppercase">{label}</dt>
      <dd className="mt-0.5 text-xs text-ink">{children}</dd>
    </div>
  )
}

function RefRow({
  icon,
  label,
  refs,
  onOpen,
  unlinked,
}: {
  icon: ReactNode
  label: string
  refs: string[]
  onOpen: (ref: string) => void
  unlinked?: boolean
}) {
  return (
    <div>
      <p className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold tracking-wide text-ink-tertiary uppercase">
        {icon}
        {label}
      </p>
      {refs.length === 0 ? (
        <p className="text-[11px] text-ink-secondary">—</p>
      ) : (
        <span className="flex flex-wrap gap-1">
          {refs.map((ref) => (
            <button
              key={ref}
              type="button"
              disabled={unlinked}
              className={cx(
                'rounded-full bg-tint-blue px-2 py-0.5 font-mono text-[10px] font-semibold text-primary',
                unlinked ? 'cursor-default opacity-60' : 'cursor-pointer hover:underline',
              )}
              onClick={() => onOpen(ref)}
            >
              {ref}
            </button>
          ))}
        </span>
      )}
    </div>
  )
}

function EmptyTab({ text }: { text: string }) {
  return (
    <Card className="p-8 text-center">
      <p className="text-xs text-ink-secondary">{text}</p>
    </Card>
  )
}

function PermissionNote({ text }: { text: string }) {
  return (
    <Card className="border-line bg-page p-4">
      <p className="text-xs text-ink-secondary">{text}</p>
    </Card>
  )
}

function ChecklistRow({ ok, label }: { ok: boolean; label: string }) {
  return (
    <li className="flex items-center gap-2">
      {ok ? (
        <BadgeCheck className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />
      ) : (
        <CalendarClock className="h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
      )}
      <span className={ok ? 'text-ink' : 'text-ink-secondary'}>{label}</span>
      {!ok && <span className="text-[10px] text-warning">outstanding</span>}
    </li>
  )
}

function MonitoringForm({
  busy,
  onSubmit,
}: {
  busy: boolean
  onSubmit: (note: string, assessment: 'On Track' | 'Concerns' | 'Breach' | undefined) => void
}) {
  const [note, setNote] = useState('')
  const [assessment, setAssessment] = useState<'On Track' | 'Concerns' | 'Breach' | ''>('')
  const [remember, setRemember] = useState(true)
  return (
    <div className="space-y-3">
      <TextArea
        label="Add monitoring entry"
        rows={2}
        placeholder="Supervisory monitoring note (demo)…"
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Select
          aria-label="Monitoring assessment"
          className="w-44"
          placeholder="No assessment"
          options={[
            { value: 'On Track', label: 'On Track' },
            { value: 'Concerns', label: 'Concerns' },
            { value: 'Breach', label: 'Breach' },
          ]}
          value={assessment}
          onChange={(e) => setAssessment(e.target.value as typeof assessment)}
        />
        <Checkbox label="Keep form open for the next entry" checked={remember} onChange={() => setRemember((r) => !r)} />
        <Button
          variant="outline"
          size="sm"
          disabled={busy || !note.trim()}
          onClick={() => {
            onSubmit(note.trim(), assessment || undefined)
            if (!remember) {
              setNote('')
              setAssessment('')
            } else {
              setNote('')
            }
          }}
        >
          Add entry
        </Button>
      </div>
    </div>
  )
}

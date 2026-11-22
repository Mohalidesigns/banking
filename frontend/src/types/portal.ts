/**
 * Institution portal domain contracts (Spec §15, §11.4, §18.4, Phase 6B).
 *
 * ONE-STORY RULE: the portal never owns a parallel dataset. Every portal
 * record is an institution-facing PROJECTION of the same repositories the
 * regulator screens read (returns, remediation, findings, correspondence,
 * directives, institution documents), scoped to the signed-in portal
 * context's institution ONLY. Regulator-only information is stripped at the
 * service layer: no internal risk scores, no five-Cs/approval internals,
 * no enforcement deliberations, no other institutions' data (Spec §11.4).
 * Confidentiality-suppressed content stays suppressed.
 *
 * Genuinely new seed entities (portal messages, organisation users,
 * portal preferences) live in `portal.fixture.ts` and reference the
 * existing story anchors. All content is fictional demo data (§17.5) and
 * every simulated action is permanently labelled per §17.4.
 */
import type { PortalContext } from '@/types/auth'
import type { ActorContext } from '@/types/common'
import type { ReturnReviewStatus, ReturnStatus } from '@/types/supervision'
import type { ValidationStatus, RemediationMilestone, ExtensionRequest } from '@/types/finding'
import type { DirectiveStatus, DirectiveType } from '@/types/enforcement'
import type { DocumentConfidentiality, InstitutionDocument } from '@/types/institution'

// ---------------------------------------------------------------------------
// Portal session (Spec §15 — scoped to the selected demo institution only)
// ---------------------------------------------------------------------------

/** Actor + institution scope carried into every PortalService call. The
 *  mock service refuses any scope that does not match the actor's portal
 *  context, so cross-institution reads are impossible by construction. */
export interface PortalActorContext extends ActorContext {
  portal: PortalContext
}

// ---------------------------------------------------------------------------
// Dashboard (Spec §15 "Institution dashboard")
// ---------------------------------------------------------------------------

export interface PortalKpis {
  /** Returns past/today's deadline and not yet accepted. */
  returnsDue: number
  /** Returns submitted (any review state) in the current cycle. */
  returnsSubmitted: number
  /** Information requests awaiting the institution's response. */
  requestsOutstanding: number
  /** Remediation actions due within 30 days or overdue, not closed. */
  remediationDue: number
  /** Unread regulator communications (messages + new correspondence). */
  newCommunications: number
}

export interface PortalCalendarEntry {
  /** ISO 8601 date */
  date: string
  kind: 'return-due' | 'return-submitted' | 'request-due' | 'remediation-due'
  label: string
  reference: string
  /** Portal route for the entry's detail screen. */
  link: string
}

export interface PortalRequestSummary {
  id: string
  reference: string
  subject: string
  /** ISO 8601 */
  dueDate?: string
  overdue: boolean
  status: PortalRequestStatus
}

export interface PortalRemediationSummary {
  id: string
  reference: string
  findingRef?: string
  title: string
  status: PortalRemediationStatus
  /** ISO 8601 */
  dueDate: string
  progressPct: number
  overdue: boolean
}

export interface PortalCorrespondenceSummary {
  id: string
  reference: string
  type: string
  subject: string
  /** ISO 8601 */
  date: string
  status: string
}

export interface PortalActivityEvent {
  id: string
  /** ISO 8601 */
  at: string
  /** What happened, institution-facing wording. */
  label: string
  detail: string
  kind: 'return' | 'request' | 'remediation' | 'directive' | 'message' | 'document' | 'user' | 'profile'
  /** Optional portal route. */
  link?: string
}

export interface PortalDashboard {
  kpis: PortalKpis
  /** Next 60 days of deadlines + recent submissions, newest/date ordered. */
  calendar: PortalCalendarEntry[]
  outstandingRequests: PortalRequestSummary[]
  remediationProgress: PortalRemediationSummary[]
  recentCorrespondence: PortalCorrespondenceSummary[]
  activity: PortalActivityEvent[]
}

// ---------------------------------------------------------------------------
// Regulatory returns (Spec §11.4 + §15)
// ---------------------------------------------------------------------------

export interface PortalReturnRow {
  id: string
  reference: string
  returnCode: string
  returnName: string
  period: string
  /** ISO 8601 */
  dueDate: string
  /** ISO 8601 — present once submitted. */
  submittedAt?: string
  status: ReturnStatus
  reviewStatus: ReturnReviewStatus
  version: number
  validation: 'Passed' | 'Warnings' | 'Errors' | 'Not Run'
  /** True when the institution may (re)submit: not yet submitted, or
   *  rejected / returned for correction (§11.4 correct-resubmit). */
  actionable: boolean
  /** Instruction shown with the action, e.g. "Simulated upload (demo)". */
  actionNote?: string
}

export interface PortalReturnDataPoint {
  fieldCode: string
  label: string
  section: string
  value: string
  unit?: string
}

export interface PortalReturnValidationIssue {
  id: string
  fieldLabel: string
  severity: 'Error' | 'Warning'
  message: string
}

export interface PortalReturnDetail extends PortalReturnRow {
  frequency: string
  submissionFormat: string
  /** Certification statement the submitter confirms on submit (§11.4). */
  certificationStatement?: string
  certifiedByName?: string
  data: PortalReturnDataPoint[]
  validationIssues: PortalReturnValidationIssue[]
  /** Institution-facing activity (submission events only). */
  activity: Array<{ id: string; at: string; action: string; detail: string }>
  reviewNotes: Array<{ id: string; at: string; authorName: string; text: string; decision?: string }>
  fileMetadata?: { fileName: string; sizeKb: number; uploadedAt: string; uploadedByName: string }
}

export interface PortalSubmitReturnInput {
  /** Simulated file name — nothing is really uploaded (§17.4). */
  fileName: string
  sizeKb: number
  certificationNote: string
}

// ---------------------------------------------------------------------------
// Information requests (Spec §15 "Information request response")
// ---------------------------------------------------------------------------

export type PortalRequestStatus = 'Response Required' | 'Responded (demo)' | 'Closed'

export interface PortalRequestAttachment {
  id: string
  fileName: string
  sizeKb: number
  confidentiality: string
  /** Permanent prototype-honesty label (§17.4). */
  storageNote: string
}

export interface PortalRequestResponse {
  id: string
  /** ISO 8601 */
  at: string
  byName: string
  text: string
  attachments: PortalRequestAttachment[]
  /** Permanent label: "Submitted (demo)". */
  submissionLabel: string
}

export interface PortalInformationRequest {
  id: string
  /** COR-… reference of the underlying correspondence record. */
  reference: string
  /** Regulator sender + unit (§15 "Regulator"). */
  regulator: string
  regulatorContact: string
  /** Related examination reference (§15), from the correspondence relations. */
  relatedExaminationRef?: string
  relatedExaminationLabel?: string
  subject: string
  /** Request letter body (§15 "Description"). */
  description: string
  /** Documents the regulator requires (§15 "Required document"). */
  requiredDocuments: string[]
  /** ISO 8601 (§15 "Due date"). */
  dueDate?: string
  overdue: boolean
  /** §15 "Confidentiality instruction" — derived from the request's
   *  attachment handling classes; never invented per-user. */
  confidentialityInstruction: string
  status: PortalRequestStatus
  /** §15 "Response history". */
  responses: PortalRequestResponse[]
  attachments: PortalRequestAttachment[]
  /** Other story anchors (findings, CAPs, directives) shown as chips. */
  relatedRefs: Array<{ ref: string; label: string }>
}

export interface PortalRequestResponseInput {
  /** §15 "Response field". */
  text: string
  /** §15 "File upload" — simulated (§17.4). */
  fileName?: string
  sizeKb?: number
}

// ---------------------------------------------------------------------------
// Examination notices (Spec §15 portal navigation)
// ---------------------------------------------------------------------------

export interface PortalExaminationNotice {
  id: string
  /** COR-… reference of the notice correspondence. */
  reference: string
  subject: string
  /** Notice letter body. */
  body: string
  examinationRef?: string
  examinationType?: string
  scopeAreas: string[]
  /** ISO 8601 */
  startDate?: string
  /** ISO 8601 */
  plannedEndDate?: string
  /** Issuing officer as named on the notice (public to the institution). */
  issuedByName: string
  issuedByRole: string
  /** ISO 8601 */
  issuedDate: string
  attachments: PortalRequestAttachment[]
  /** Designed acknowledgement (§15), session-only. */
  acknowledgement?: { at: string; byName: string; label: string }
}

// ---------------------------------------------------------------------------
// Remediation & findings response (Spec §15 "Remediation response")
// ---------------------------------------------------------------------------

export type PortalRemediationStatus = 'Open' | 'In Progress' | 'Overdue' | 'Validated' | 'Closed'

export interface PortalEvidenceItem {
  id: string
  fileName: string
  /** ISO 8601 */
  uploadedAt: string
  uploadedByName: string
  /** Permanent label: "Simulated upload (demo)". */
  storageNote: string
}

export interface PortalRemediationItem {
  id: string
  /** CAP-… reference. */
  reference: string
  title: string
  status: PortalRemediationStatus
  validationStatus: ValidationStatus
  /** §15 "Finding reference and approved institution-facing description".
   *  Only the approved description is exposed — never five-Cs internals,
   *  severity rationale or the supervisory approval trail. */
  findingRef?: string
  findingTitle?: string
  findingDescription?: string
  findingStatus?: string
  /** §15 "Agreed action". */
  agreedAction: string
  /** §15 "Owner". */
  ownerName: string
  /** §15 "Target date" (ISO 8601). */
  targetDate: string
  overdue: boolean
  /** §15 "Progress" (0–100). */
  progressPct: number
  milestones: RemediationMilestone[]
  /** §15 update history (institution-side updates only). */
  updates: Array<{ id: string; at: string; authorName: string; text: string; progressPct?: number }>
  /** §15 "Evidence upload" — simulated. */
  evidence: PortalEvidenceItem[]
  /** §15 "Extension request" history. */
  extensionRequests: ExtensionRequest[]
  closureNote?: string
}

export interface PortalRemediationUpdateInput {
  text: string
  progressPct?: number
}

export interface PortalEvidenceUploadInput {
  fileName: string
  sizeKb: number
  note?: string
}

export interface PortalExtensionInput {
  /** ISO 8601 */
  newDueDate: string
  reason: string
}

// ---------------------------------------------------------------------------
// Directives & permitted correspondence (Spec §11.4 + §15)
// ---------------------------------------------------------------------------

export interface PortalDirectiveAction {
  id: string
  label: string
  /** ISO 8601 */
  deadline: string
  done: boolean
}

export interface PortalDirective {
  id: string
  /** DIR-… reference. */
  reference: string
  title: string
  type: DirectiveType
  /** Only issued-and-later states are ever projected (§11.4). */
  status: DirectiveStatus
  issuedByName: string
  /** ISO 8601 */
  issuedDate?: string
  /** ISO 8601 */
  responseDeadline?: string
  /** The directive text as issued to the institution. */
  directiveText: string
  citations: string[]
  findingRefs: string[]
  capRefs: string[]
  requiredActions: PortalDirectiveAction[]
  /** The institution's own responses (never internal deliberations). */
  responses: Array<{ id: string; at: string; byName: string; text: string }>
  /** Designed acknowledgement, session-only. */
  acknowledgement?: { at: string; byName: string; label: string }
}

export interface PortalCorrespondenceItem {
  id: string
  /** COR-… reference. */
  reference: string
  type: string
  direction: 'From the Authority' | 'Sent by you'
  subject: string
  body: string
  /** ISO 8601 */
  date: string
  status: string
  /** ISO 8601 */
  responseDueDate?: string
  senderName: string
  senderRole: string
  attachments: PortalRequestAttachment[]
  relatedRefs: Array<{ ref: string; label: string }>
}

// ---------------------------------------------------------------------------
// Messages (Spec §15 portal navigation — simulated secure messaging)
// ---------------------------------------------------------------------------

export type PortalMessageDirection = 'incoming' | 'outgoing'

export interface PortalMessage {
  id: string
  /** Institution the message belongs to — portal scoping key. */
  institutionId: string
  subject: string
  body: string
  direction: PortalMessageDirection
  /** Counterparty display name (regulator unit or institution user). */
  counterpart: string
  /** Institution user who sent an outgoing message (demo). */
  byName?: string
  /** ISO 8601 */
  at: string
  read: boolean
  /** Story anchor refs (SUB-/EXM-/CAP-/DIR-…) rendered as chips. */
  relatedRefs: string[]
  /** Permanent label for outgoing demo messages: "Sent (demo)". */
  transmissionLabel?: string
}

export interface PortalSendMessageInput {
  subject: string
  body: string
  /** Optional regulator unit to address (demo routing). */
  topic: string
  relatedRefs: string[]
}

// ---------------------------------------------------------------------------
// Documents (Spec §15 portal navigation)
// ---------------------------------------------------------------------------

export interface PortalDocument {
  id: string
  title: string
  category: InstitutionDocument['category']
  version: string
  /** ISO 8601 */
  uploadedDate: string
  uploader: string
  confidentiality: DocumentConfidentiality
}

export interface PortalDocumentUploadInput {
  fileName: string
  category: InstitutionDocument['category']
  sizeKb: number
}

/** Count of Restricted-class documents withheld from the portal view —
 *  reported honestly instead of silently dropped (Spec §11.4). */
export interface PortalDocumentPage {
  documents: PortalDocument[]
  suppressedRestrictedCount: number
}

// ---------------------------------------------------------------------------
// Organisation users (Spec §15 portal navigation)
// ---------------------------------------------------------------------------

export type PortalUserRole = 'Administrator' | 'Submitter' | 'Viewer'

export interface PortalOrganisationUser {
  id: string
  /** Institution the user belongs to — portal scoping key. */
  institutionId: string
  fullName: string
  email: string
  jobTitle: string
  role: PortalUserRole
  active: boolean
  /** ISO 8601 */
  lastSignIn?: string
  /** True for the identity seeded from the §19 demo users. */
  isDemoIdentity: boolean
  /** Label for session-added users: "Created (demo)". */
  originLabel?: string
}

export interface PortalAddUserInput {
  fullName: string
  email: string
  jobTitle: string
  role: PortalUserRole
}

// ---------------------------------------------------------------------------
// Organisation profile (Spec §15 "Profile")
// ---------------------------------------------------------------------------

/** Institution-facing profile projection — internal supervisory ratings,
 *  risk scores, watchlist flags and supervisory notes are NEVER included
 *  (Spec §11.4). */
export interface PortalOrganisationProfile {
  institutionId: string
  code: string
  legalName: string
  tradingName: string
  category: string
  licenceType: string
  licenceStatus: string
  licenceNumber: string
  registrationNumber: string
  region: string
  country: string
  incorporatedOn: string
  licencedOn: string
  commencedOn: string
  registeredAddress: string
  website: string
  officialContact: { name: string; email: string; phone: string }
  regulatoryLiaison: { name: string; email: string; phone: string }
  /** Supervisory team of record — public-facing liaison info only. */
  supervisoryTeam: { department: string; teamName: string; leadSupervisorName: string }
  branchCount: number
}

/** Session-only portal preferences owned by the institution administrator. */
export interface PortalPreferences {
  notificationEmail: string
  primaryContactName: string
  primaryContactPhone: string
  returnReminderDays: number
}

export interface PortalProfilePage {
  organisation: PortalOrganisationProfile
  preferences: PortalPreferences
  /** The signed-in portal identity, for the "your access" card. */
  signedInUser: {
    fullName: string
    email: string
    jobTitle: string
    role: PortalUserRole
  }
  /** §19 restricted areas for the signed-in role (demo labelling). */
  restrictedAreas: string[]
}

/**
 * Institution-portal seed data (Spec §15, Phase 6B). Only genuinely NEW
 * portal-native entities are seeded here — messages, organisation users and
 * portal preferences. Everything else the portal shows (returns, requests,
 * notices, remediation, directives, correspondence, documents) is projected
 * from the SAME repositories the regulator screens read, scoped to the
 * signed-in institution. All people and content are fictional (§17.5);
 * dates stay in the past relative to today (isoDateTime clamping rule).
 */
import { demoUuid, isoDay, isoDateTime } from '@/mocks/fixtures/demoIds'
import { INST_IDS } from '@/mocks/fixtures/institutions.fixture'
import type { PortalMessage, PortalOrganisationUser, PortalPreferences } from '@/types/portal'

// ---------------------------------------------------------------------------
// Secure messages (simulated — nothing is really transmitted, §17.4)
// ---------------------------------------------------------------------------

interface MessageSeed {
  institution: keyof typeof INST_IDS
  subject: string
  body: string
  direction: PortalMessage['direction']
  counterpart: string
  daysAgo: number
  hour?: number
  read: boolean
  relatedRefs: string[]
}

const MESSAGE_SEEDS: MessageSeed[] = [
  {
    institution: 'meridian',
    subject: 'DIR-2026-004 milestone reporting reminder',
    body:
      'Dear Ms Mbeki,\n\nThis is a reminder that the next milestone report under corrective directive DIR-2026-004 (CAP-2026-003) falls due this week. Please upload the independent validation pack for the nine deployed rule packs via Information Requests (COR-2026-012) so it is tracked against the directive file.\n\nAll content is fictional demo data.',
    direction: 'incoming',
    counterpart: 'Financial Crime Compliance Unit',
    daysAgo: 2,
    hour: 10,
    read: false,
    relatedRefs: ['DIR-2026-004', 'CAP-2026-003', 'COR-2026-012'],
  },
  {
    institution: 'meridian',
    subject: 'MPR-09 October 2026 — submission window open',
    body:
      'Dear Regulatory Reporting Team,\n\nThe October 2026 MPR-09 return (SUB-2026-0141) is past its demo deadline and marked overdue in the Authority\'s register. Please prepare the corrected workbook and submit it through Regulatory Returns; late submission reasons will be recorded with the filing.\n\nAll content is fictional demo data.',
    direction: 'incoming',
    counterpart: 'Off-Site Surveillance',
    daysAgo: 5,
    hour: 9,
    read: false,
    relatedRefs: ['SUB-2026-0141'],
  },
  {
    institution: 'meridian',
    subject: 'RE: EXM-2026-014 exit meeting logistics',
    body:
      'Dear Examination Team,\n\nThank you for the draft fieldwork schedule. We confirm the MLRO and Head of Regulatory Reporting will attend the exit meeting and have booked the boardroom for the document-review sessions.\n\nAll content is fictional demo data.',
    direction: 'outgoing',
    counterpart: 'Examination Team A',
    daysAgo: 40,
    hour: 15,
    read: true,
    relatedRefs: ['EXM-2026-014'],
  },
  {
    institution: 'northstar',
    subject: 'EXM-2026-024 fieldwork scheduling',
    body:
      'Dear Mr Sani,\n\nThe targeted liquidity examination EXM-2026-024 fieldwork is scheduled per the supervisory letter COR-2026-002. Please confirm treasury and ALCO secretariat availability for the opening meeting and provide the data items requested in COR-2026-013 before the due date.\n\nAll content is fictional demo data.',
    direction: 'incoming',
    counterpart: 'Banking Supervision Team B',
    daysAgo: 3,
    hour: 11,
    read: false,
    relatedRefs: ['EXM-2026-024', 'COR-2026-002', 'COR-2026-013'],
  },
  {
    institution: 'northstar',
    subject: 'RE: Liquidity Buffer Directive DIR-2026-002 — monthly reporting',
    body:
      'Dear Deputy Director,\n\nFurther to our acknowledgement (COR-2026-003), the October buffer restoration progress is reflected in MPR-04 submission SUB-2026-0144. We will continue monthly reporting until the directive milestones are met.\n\nAll content is fictional demo data.',
    direction: 'outgoing',
    counterpart: 'Office of the Deputy Director',
    daysAgo: 30,
    hour: 14,
    read: true,
    relatedRefs: ['DIR-2026-002', 'SUB-2026-0144'],
  },
  {
    institution: 'crestline',
    subject: 'Annual documentation refresh — portal reminder',
    body:
      'Dear Ms Nwosu,\n\nThe Authority\'s annual documentation refresh cycle is under way. Please review the Documents register in this portal and confirm the currency of the licence and governance records held for Crestline Payment Bank. No response is required for records already marked current.\n\nAll content is fictional demo data.',
    direction: 'incoming',
    counterpart: 'Quality & Standards',
    daysAgo: 6,
    hour: 12,
    read: true,
    relatedRefs: [],
  },
]

export const PORTAL_MESSAGES: PortalMessage[] = MESSAGE_SEEDS.map((seed, i) => ({
  id: demoUuid(140, i + 1),
  institutionId: INST_IDS[seed.institution],
  subject: seed.subject,
  body: seed.body,
  direction: seed.direction,
  counterpart: seed.counterpart,
  at: isoDateTime(-seed.daysAgo, seed.hour ?? 9, 5 + i),
  read: seed.read,
  relatedRefs: [...seed.relatedRefs],
  transmissionLabel: seed.direction === 'outgoing' ? 'Sent (demo)' : undefined,
}))

// ---------------------------------------------------------------------------
// Organisation users (the §19 demo identities + fictional colleagues)
// ---------------------------------------------------------------------------

interface OrgUserSeed {
  institution: keyof typeof INST_IDS
  fullName: string
  email: string
  jobTitle: string
  role: PortalOrganisationUser['role']
  active: boolean
  lastSignInDaysAgo?: number
  /** True when this row IS one of the three §19 portal demo identities. */
  isDemoIdentity?: boolean
}

const ORG_USER_SEEDS: OrgUserSeed[] = [
  // Meridian Commercial Bank (MCB-001)
  { institution: 'meridian', fullName: 'Grace Mbeki', email: 'grace.mbeki@meridianbank.demo', jobTitle: 'Head of Regulatory Reporting', role: 'Administrator', active: true, lastSignInDaysAgo: 0, isDemoIdentity: true },
  { institution: 'meridian', fullName: 'Chidi Okonkwo', email: 'chidi.okonkwo@meridianbank.demo', jobTitle: 'Money Laundering Reporting Officer', role: 'Submitter', active: true, lastSignInDaysAgo: 1 },
  { institution: 'meridian', fullName: 'Amina Yusuf', email: 'amina.yusuf@meridianbank.demo', jobTitle: 'Regulatory Reporting Analyst', role: 'Submitter', active: true, lastSignInDaysAgo: 3 },
  { institution: 'meridian', fullName: 'Tolu Adegoke', email: 'tolu.adegoke@meridianbank.demo', jobTitle: 'Internal Audit Manager', role: 'Viewer', active: false, lastSignInDaysAgo: 45 },
  // Northstar Merchant Bank (NMB-002)
  { institution: 'northstar', fullName: 'Halima Danjuma', email: 'halima.danjuma@northstarbank.demo', jobTitle: 'Chief Compliance Officer', role: 'Administrator', active: true, lastSignInDaysAgo: 2 },
  { institution: 'northstar', fullName: 'Ibrahim Sani', email: 'ibrahim.sani@northstarbank.demo', jobTitle: 'Compliance Officer', role: 'Submitter', active: true, lastSignInDaysAgo: 0, isDemoIdentity: true },
  { institution: 'northstar', fullName: 'Blessing Eze', email: 'blessing.eze@northstarbank.demo', jobTitle: 'Treasury Analyst', role: 'Viewer', active: true, lastSignInDaysAgo: 8 },
  // Crestline Payment Bank (CPB-004)
  { institution: 'crestline', fullName: 'Femi Alabi', email: 'femi.alabi@crestlinepay.demo', jobTitle: 'Head of Finance & Operations', role: 'Administrator', active: true, lastSignInDaysAgo: 1 },
  { institution: 'crestline', fullName: 'Zara Nwosu', email: 'zara.nwosu@crestlinepay.demo', jobTitle: 'Finance Manager (view-only persona)', role: 'Viewer', active: true, lastSignInDaysAgo: 0, isDemoIdentity: true },
]

export const PORTAL_ORG_USERS: PortalOrganisationUser[] = ORG_USER_SEEDS.map((seed, i) => ({
  id: demoUuid(141, i + 1),
  institutionId: INST_IDS[seed.institution],
  fullName: seed.fullName,
  email: seed.email,
  jobTitle: seed.jobTitle,
  role: seed.role,
  active: seed.active,
  lastSignIn: seed.lastSignInDaysAgo === undefined ? undefined : isoDay(-seed.lastSignInDaysAgo),
  isDemoIdentity: Boolean(seed.isDemoIdentity),
}))

// ---------------------------------------------------------------------------
// Portal preferences (session-only, administrator-managed)
// ---------------------------------------------------------------------------

export const DEFAULT_PORTAL_PREFERENCES: Record<string, PortalPreferences> = {
  [INST_IDS.meridian]: {
    notificationEmail: 'regulatory.reporting@meridianbank.demo',
    primaryContactName: 'Grace Mbeki',
    primaryContactPhone: '+234 801 000 0101 (fictional)',
    returnReminderDays: 5,
  },
  [INST_IDS.northstar]: {
    notificationEmail: 'compliance@northstarbank.demo',
    primaryContactName: 'Ibrahim Sani',
    primaryContactPhone: '+234 802 000 0202 (fictional)',
    returnReminderDays: 3,
  },
  [INST_IDS.crestline]: {
    notificationEmail: 'finance@crestlinepay.demo',
    primaryContactName: 'Femi Alabi',
    primaryContactPhone: '+234 804 000 0404 (fictional)',
    returnReminderDays: 5,
  },
}

/** Fallback for demo institutions without seeded preferences. */
export const fallbackPreferences = (institutionId: string, name: string): PortalPreferences => ({
  notificationEmail: `regulatory@${institutionId.slice(0, 8)}.demo`,
  primaryContactName: name,
  primaryContactPhone: '+234 800 000 0000 (fictional)',
  returnReminderDays: 5,
})

/** Permanent §17.4 honesty labels used across the portal. */
export const PORTAL_LABELS = {
  simulatedUpload: 'Simulated upload (demo)',
  submitted: 'Submitted (demo)',
  sent: 'Sent (demo)',
  acknowledged: 'Acknowledged (demo)',
  savedSession: 'Saved in prototype session',
  noRealTransmission: 'Prototype demo — no real communication is sent and no file is stored.',
} as const

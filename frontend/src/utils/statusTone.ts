import type { StatusTone } from '@/components/ui/Badges'

/**
 * Shared canonical status -> StatusTone map across supervisory modules,
 * replacing repeated per-page *_TONE dictionaries.
 */
const STATUS_TONE_MAP: Record<string, StatusTone> = {
  // Neutral / draft
  Draft: 'draft',
  'Not Started': 'draft',
  'Pending Validation': 'draft',
  Pending: 'draft',
  'Not Assessed': 'draft',

  // Planning / scheduled / open
  Planned: 'planning',
  Scheduled: 'planning',
  Open: 'planning',
  Monitoring: 'planning',
  Acknowledged: 'planning',
  Proposed: 'planning',

  // Active work / fieldwork
  'In Progress': 'fieldwork',
  Fieldwork: 'fieldwork',
  'In Execution': 'fieldwork',
  'Response Required': 'fieldwork',
  'Under Investigation': 'fieldwork',
  'Under Legal Review': 'fieldwork',
  'Under Appeal': 'fieldwork',
  Partial: 'fieldwork',
  'Partially Accepted': 'fieldwork',
  'Remediation In Progress': 'fieldwork',

  // Review / reporting
  'In Review': 'reporting',
  'Under Review': 'reporting',
  'Under Approval': 'reporting',
  Reporting: 'reporting',
  Submitted: 'reporting',
  'Awaiting Review': 'reporting',
  'Pending Review': 'reporting',
  'Under Validation': 'reporting',
  'Changes Requested': 'reporting',
  Returned: 'reporting',
  'Returned for Correction': 'reporting',

  // Positive / approved / active
  Active: 'active',
  Approved: 'active',
  Confirmed: 'active',
  Validated: 'active',
  Compliant: 'active',
  Accepted: 'active',
  Passed: 'active',
  Reviewed: 'active',
  Issued: 'active',
  Sent: 'active',
  Complied: 'active',
  Satisfactory: 'active',

  // Completed / terminal
  Completed: 'completed',
  Resolved: 'completed',
  Settled: 'completed',
  Published: 'completed',
  'Generated (demo)': 'completed',
  'Issued (demo)': 'completed',

  // Closed / retired
  Closed: 'closed',
  Cancelled: 'closed',
  Dismissed: 'closed',
  Lifted: 'closed',
  Retired: 'closed',
  Superseded: 'closed',
  Suspended: 'closed',
  Deactivated: 'closed',

  // Overdue / breach / escalated / rejected
  Overdue: 'overdue',
  Escalated: 'overdue',
  Rejected: 'overdue',
  'Validation Failed': 'overdue',
  'Non-Compliant': 'overdue',
  'Sanction Imposed': 'overdue',
  Imposed: 'overdue',
  Breach: 'overdue',
  Unsatisfactory: 'overdue',
  Denied: 'overdue',
  Failure: 'overdue',
}

export function statusToneOf(status: string | null | undefined, fallback: StatusTone = 'draft'): StatusTone {
  if (!status) return fallback
  return STATUS_TONE_MAP[status] ?? fallback
}

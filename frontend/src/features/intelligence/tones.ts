import type { StatusTone } from '@/components/ui/Badges'
import type {
  IntelligenceReport,
  MacroprudentialScenario,
  ReportStatus,
  SystemicRiskEntry,
} from '@/types/intelligence'

export const REPORT_STATUS_TONES: Record<ReportStatus, StatusTone> = {
  Draft: 'draft',
  'In Review': 'fieldwork',
  Approved: 'active',
  Returned: 'overdue',
  'Generated (demo)': 'reporting',
}

export const INTEL_REPORT_TONES: Record<IntelligenceReport['status'], StatusTone> = {
  Draft: 'draft',
  'Generated (demo)': 'reporting',
  'Published (demo)': 'completed',
}

export const SCENARIO_STATUS_TONES: Record<MacroprudentialScenario['status'], StatusTone> = {
  Draft: 'draft',
  'Run (demo)': 'reporting',
  'Approved (demo)': 'completed',
}

export const SYSTEMIC_STATUS_TONES: Record<SystemicRiskEntry['status'], StatusTone> = {
  Monitoring: 'planning',
  Escalated: 'overdue',
  Mitigating: 'fieldwork',
  Closed: 'closed',
}

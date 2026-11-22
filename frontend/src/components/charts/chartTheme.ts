/**
 * Shared chart palette — thirdLine Figtree UI/UX tokens.
 * Semantic colour is never decorative: risk colours follow the risk-badge
 * scale, trend lines use success/error/primary-surface semantics.
 */
export const RISK_COLORS = {
  Critical: '#DC2626', // --tld-error
  High: '#F97316', // --tld-heat-medium / orange-500
  Medium: '#EAB308', // --tld-accent
  Low: '#16A34A', // --tld-success
} as const

export const CHART_COLORS = {
  primary: '#153057',
  primarySurface: '#2563EB',
  accent: '#EAB308',
  success: '#16A34A',
  warning: '#D97706',
  error: '#DC2626',
  purple: '#7C3AED',
  info: '#0891B2',
  grid: '#F1F5F9',
  axis: '#94A3B8',
} as const

export const tooltipStyle = {
  contentStyle: {
    borderRadius: 10,
    border: '1px solid #E2E8F0',
    boxShadow: '0 8px 24px rgba(15, 23, 42, 0.08)',
    fontSize: 12,
    fontFamily: "'Figtree Variable', 'Figtree', system-ui, sans-serif",
  },
  labelStyle: { color: '#0F172A', fontWeight: 600 },
} as const

import { describe, expect, it } from 'vitest'
import { formatIsoDate, formatNgn, formatNumber, formatPercent } from '@/utils/format'
import { statusToneOf } from '@/utils/statusTone'

describe('format & statusTone shared utilities', () => {
  it('formats NGN currency, percentages, numbers, and ISO dates safely', () => {
    expect(formatNgn(5_000_000)).toContain('5,000,000')
    expect(formatNgn(Number.NaN)).toBe('—')
    expect(formatPercent(14.25)).toBe('14.3%')
    expect(formatPercent(null)).toBe('—')
    expect(formatNumber(12345.6)).toBe('12,345.6')
    expect(formatIsoDate('2026-12-26')).toMatch(/26 Dec 2026/)
    expect(formatIsoDate('')).toBe('—')
    expect(formatIsoDate('not-a-date')).toBe('—')
  })

  it('maps supervisory statuses to canonical tones with fallback', () => {
    expect(statusToneOf('Draft')).toBe('draft')
    expect(statusToneOf('In Progress')).toBe('fieldwork')
    expect(statusToneOf('Approved')).toBe('active')
    expect(statusToneOf('Overdue')).toBe('overdue')
    expect(statusToneOf('UnknownStatus')).toBe('draft')
  })
})

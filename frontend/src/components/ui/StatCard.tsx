import type { LucideIcon } from 'lucide-react'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { cx } from '@/utils/cx'

/**
 * StatCard / KPICard — thirdLine layout: label + bold tabular value + muted
 * subtitle on the left, soft-tinted 36×36 rounded-lg icon box on the top-right.
 */
export type StatTone = 'blue' | 'green' | 'orange' | 'red' | 'purple' | 'yellow'

const toneClasses: Record<StatTone, string> = {
  blue: 'bg-tint-blue text-primary-surface',
  green: 'bg-tint-green text-success',
  orange: 'bg-tint-orange text-warning',
  red: 'bg-tint-red text-error',
  purple: 'bg-tint-purple text-purple',
  yellow: 'bg-tint-yellow text-yellow',
}

export interface StatCardProps {
  label: string
  value: string | number
  icon: LucideIcon
  tone?: StatTone
  trend?: {
    direction: 'up' | 'down'
    value: string
    /** Semantic meaning of the trend; drives colour (colour is never decorative). */
    positive: boolean
    suffix?: string
  }
  footer?: string
  onClick?: () => void
}

export function StatCard({
  label,
  value,
  icon: Icon,
  tone = 'blue',
  trend,
  footer,
  onClick,
}: StatCardProps) {
  return (
    <Card
      hoverable={Boolean(onClick)}
      className={cx('p-4 md:p-5', onClick && 'cursor-pointer')}
      onClick={onClick}
      {...(onClick ? { role: 'button', tabIndex: 0 } : {})}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-medium text-ink-secondary">{label}</p>
          <p className="kpi-value mt-1.5 leading-none">{value}</p>
        </div>
        <span
          aria-hidden="true"
          className={cx('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg', toneClasses[tone])}
        >
          <Icon className="h-[18px] w-[18px]" strokeWidth={1.9} />
        </span>
      </div>
      {(trend || footer) && (
        <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1">
          {trend && (
            <span
              className={cx(
                'inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-medium',
                trend.positive ? 'bg-tint-green text-success' : 'bg-tint-red text-error',
              )}
            >
              {trend.direction === 'up' ? (
                <ArrowUp className="h-3 w-3" aria-hidden="true" />
              ) : (
                <ArrowDown className="h-3 w-3" aria-hidden="true" />
              )}
              {trend.value}
            </span>
          )}
          {trend?.suffix && <span className="text-[11px] text-ink-tertiary">{trend.suffix}</span>}
          {footer && <p className="text-[11px] text-ink-tertiary">{footer}</p>}
        </div>
      )}
    </Card>
  )
}

/** Compact KPI variant. */
export function KPICard(props: StatCardProps) {
  return <StatCard {...props} />
}

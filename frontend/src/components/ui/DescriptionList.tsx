import type { ReactNode } from 'react'
import { cx } from '@/utils/cx'

export interface DescriptionItem {
  label: string
  value: ReactNode
  mono?: boolean
  spanFull?: boolean
}

/**
 * Shared key-value metadata grid replacing duplicated local DrawerTerm / Field / Section helpers.
 */
export function DescriptionList({
  items,
  columns = 2,
  className,
}: {
  items: DescriptionItem[]
  columns?: 1 | 2 | 3
  className?: string
}) {
  const gridCols =
    columns === 1
      ? 'grid-cols-1'
      : columns === 3
        ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
        : 'grid-cols-1 sm:grid-cols-2'

  return (
    <dl className={cx('grid gap-x-6 gap-y-3 text-xs', gridCols, className)}>
      {items.map((item) => (
        <div key={item.label} className={cx('min-w-0', item.spanFull && 'sm:col-span-full')}>
          <dt className="text-[10px] font-semibold tracking-wide text-ink-tertiary uppercase">
            {item.label}
          </dt>
          <dd className={cx('mt-0.5 text-ink break-words', item.mono && 'font-mono')}>
            {item.value ?? '—'}
          </dd>
        </div>
      ))}
    </dl>
  )
}

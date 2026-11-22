import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import type { RiskRating } from '@/types/common'
import { RISK_COLORS, tooltipStyle } from '@/components/charts/chartTheme'

/**
 * Institutional risk distribution donut (DS §8.13 anatomy, Recharts impl).
 * Segments are clickable (Spec §5.2) and the legend doubles as the keyboard
 * path to the same navigation, so colour is never the only indicator.
 */
export interface DonutSlice {
  rating: RiskRating
  count: number
}

export function RiskDonut({
  data,
  onSelect,
}: {
  data: DonutSlice[]
  onSelect?: (rating: RiskRating) => void
}) {
  const total = data.reduce((sum, d) => sum + d.count, 0)
  const segments = data.filter((d) => d.count > 0)

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:justify-center">
      <div className="relative h-[160px] w-[160px] shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart
            role="img"
            aria-label={`Institutional risk distribution donut. Total ${total} institutions: ${data
              .map((d) => `${d.count} ${d.rating}`)
              .join(', ')}. Illustrative demo figures.`}
          >
            <Tooltip
              {...tooltipStyle}
              formatter={(value, _name, item) => [
                `${value} institution${Number(value) === 1 ? '' : 's'}`,
                String((item?.payload as DonutSlice | undefined)?.rating ?? ''),
              ]}
            />
            <Pie
              data={segments}
              dataKey="count"
              nameKey="rating"
              innerRadius={48}
              outerRadius={74}
              paddingAngle={2}
              stroke="#FFFFFF"
              strokeWidth={2}
              onClick={(entry) => {
                const slice = entry as unknown as DonutSlice
                if (onSelect && slice?.rating) onSelect(slice.rating)
              }}
              className={onSelect ? 'cursor-pointer' : undefined}
              isAnimationActive={false}
            >
              {segments.map((slice) => (
                <Cell key={slice.rating} fill={RISK_COLORS[slice.rating]} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        {/* Center hole: total + label */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[22px] leading-none font-bold text-ink">{total}</span>
          <span className="mt-1 text-[10px] font-medium text-ink-secondary">Total</span>
        </div>
      </div>
      <ul className="flex w-full max-w-[180px] flex-col gap-2">
        {data.map((d) => (
          <li key={d.rating}>
            <button
              type="button"
              disabled={!onSelect}
              onClick={() => onSelect?.(d.rating)}
              className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-2 py-1 text-xs text-ink transition-colors hover:bg-page disabled:cursor-default"
              aria-label={`Filter institutions by ${d.rating} risk — ${d.count} institutions (demo)`}
            >
              <span className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ background: RISK_COLORS[d.rating] }}
                />
                <span className="text-ink-secondary">{d.rating}</span>
              </span>
              <span className="font-semibold tabular-nums text-ink">{d.count}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

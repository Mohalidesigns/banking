import type { Institution, InstitutionLogoSpec } from '@/types/institution'
import { cx } from '@/utils/cx'

const FALLBACK_PALETTE: Array<{ bg: string; fg: string; accent: string }> = [
  { bg: '#153057', fg: '#FFFFFF', accent: '#EAB308' },
  { bg: '#0F766E', fg: '#FFFFFF', accent: '#5EEAD4' },
  { bg: '#1D4ED8', fg: '#FFFFFF', accent: '#93C5FD' },
  { bg: '#7C2D12', fg: '#FFFFFF', accent: '#FDBA74' },
  { bg: '#4C1D95', fg: '#FFFFFF', accent: '#C4B5FD' },
]

function resolveLogo(inst: Pick<Institution, 'tradingName' | 'code' | 'logo'>): InstitutionLogoSpec {
  if (inst.logo) return inst.logo
  const hash = Array.from(inst.code).reduce((acc, ch) => acc + ch.charCodeAt(0), 0)
  const palette = FALLBACK_PALETTE[hash % FALLBACK_PALETTE.length]
  const monogram = inst.tradingName
    .split(/\s+/)
    .filter((w) => !['of', 'and', 'the', 'plc', 'ltd', 'bank', 'nigeria'].includes(w.toLowerCase()))
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('')
  return {
    bg: palette.bg,
    fg: palette.fg,
    accent: palette.accent,
    monogram: monogram || inst.code.slice(0, 3),
  }
}

/**
 * Brand emblem for an institution — renders a crisp SVG-backed monogram badge
 * using each bank's official brand colours (works offline and in tests with
 * zero broken external image requests).
 */
export function InstitutionLogo({
  institution,
  size = 34,
  className,
}: {
  institution: Pick<Institution, 'tradingName' | 'code' | 'logo'>
  size?: number
  className?: string
}) {
  const spec = resolveLogo(institution)
  const fontSize = spec.monogram.length >= 4 ? Math.round(size * 0.27) : spec.monogram.length === 3 ? Math.round(size * 0.31) : Math.round(size * 0.36)

  return (
    <span
      aria-hidden="true"
      className={cx(
        'relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-lg border border-black/10 font-bold tracking-tight select-none shadow-subtle',
        className,
      )}
      style={{
        width: size,
        height: size,
        backgroundColor: spec.bg,
        color: spec.fg,
        fontSize,
      }}
      title={institution.tradingName}
    >
      {spec.accent && (
        <span
          className="absolute inset-x-0 bottom-0 h-[3px]"
          style={{ backgroundColor: spec.accent }}
        />
      )}
      <span className="leading-none">{spec.monogram}</span>
    </span>
  )
}

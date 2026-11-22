import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { LoaderCircle } from 'lucide-react'
import { cx } from '@/utils/cx'

/**
 * Buttons — thirdLine UI: crisp 8px radius, sentence-case 12–13px semibold
 * labels, deep navy primary, clean bordered outline, emerald success.
 */
export type ButtonVariant = 'primary' | 'outline' | 'danger' | 'success' | 'warning' | 'ai' | 'ghost'
export type ButtonSize = 'sm' | 'md' | 'icon' | 'icon-sm'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  /** Replaces content with a spinner and sets aria-busy. */
  loading?: boolean
  iconLeft?: ReactNode
  iconRight?: ReactNode
}

const base =
  'inline-flex items-center justify-center gap-1.5 rounded-lg border border-transparent font-semibold cursor-pointer transition-all duration-150 ease-in-out select-none disabled:opacity-35 disabled:pointer-events-none'

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-white hover:bg-primary-light active:bg-primary-dark shadow-subtle',
  outline: 'bg-card text-ink border-line shadow-subtle hover:bg-page hover:border-slate-300',
  danger: 'bg-error text-white hover:bg-error-light active:bg-[#b91c1c] shadow-subtle',
  success: 'bg-success text-white hover:bg-success-light shadow-subtle',
  warning: 'bg-warning text-white hover:bg-warning-light shadow-subtle',
  ai: 'bg-success text-white hover:bg-success-light shadow-subtle',
  ghost: 'bg-transparent text-ink-secondary hover:bg-page hover:text-ink',
}

const sizes: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs',
  md: 'h-9 px-4 text-xs',
  icon: 'h-9 w-9 p-0',
  'icon-sm': 'h-7 w-7 p-0',
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  iconLeft,
  iconRight,
  className,
  children,
  disabled,
  ...rest
}: ButtonProps) {
  return (
    <button
      className={cx(base, variants[variant], sizes[size], className)}
      disabled={disabled ?? loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? (
        <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
      ) : (
        iconLeft
      )}
      {children}
      {!loading && iconRight}
    </button>
  )
}

export const PrimaryButton = (props: ButtonProps) => <Button variant="primary" {...props} />
export const OutlineButton = (props: ButtonProps) => <Button variant="outline" {...props} />
export const DangerButton = (props: ButtonProps) => <Button variant="danger" {...props} />
export const SuccessButton = (props: ButtonProps) => <Button variant="success" {...props} />
export const WarningButton = (props: ButtonProps) => <Button variant="warning" {...props} />
export const AIButton = (props: ButtonProps) => <Button variant="ai" {...props} />

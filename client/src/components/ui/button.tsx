import { cva, type VariantProps } from 'class-variance-authority'
import type { ButtonHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'
import { Spinner } from './spinner'

/**
 * Figma "Button" — 5 types × states. Sizes keep every tap target ≥ 44px.
 * For links styled as buttons use `buttonVariants()` on <Link>.
 */
const baseButtonVariants = cva(
  'inline-flex shrink-0 items-center justify-center gap-2 rounded-sm text-sm font-medium tracking-[0.08em] uppercase whitespace-nowrap transition-colors duration-200 disabled:pointer-events-none disabled:opacity-100 [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary: 'bg-primary text-primary-foreground hover:bg-primary-hover disabled:bg-ink-200 disabled:text-ink-500',
        accent: 'bg-accent text-ink-900 hover:bg-accent-hover disabled:bg-ink-200 disabled:text-ink-500',
        outline: 'border border-border-strong bg-transparent text-foreground hover:bg-ink-100 disabled:border-ink-200 disabled:text-ink-300',
        ghost: 'bg-transparent text-foreground hover:bg-ink-100 disabled:text-ink-300',
        destructive: 'border border-error-700 bg-transparent text-error-700 hover:bg-error-50 disabled:opacity-50',
        link: 'h-auto px-0 normal-case tracking-normal text-brand-text underline underline-offset-4 hover:text-gold-800',
      },
      size: {
        default: 'h-12 px-6',
        sm: 'h-11 px-4 text-xs',
        lg: 'h-14 px-8',
        icon: 'size-11 px-0 tracking-normal',
      },
      block: { true: 'w-full' },
    },
    defaultVariants: { variant: 'primary', size: 'default' },
  }
)

/**
 * cva only joins class strings, so a className like `bg-white` would sit beside
 * the variant's `bg-primary` and whichever Tailwind emits last wins (that made
 * the old hero's "Shop new in" button invisible). tailwind-merge resolves the
 * clash in favour of the className you pass.
 */
export const buttonVariants = (props?: Parameters<typeof baseButtonVariants>[0]) => cn(baseButtonVariants(props))

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof baseButtonVariants> {
  loading?: boolean
  loadingText?: string
}

export function Button({ className, variant, size, block, loading, loadingText, disabled, children, type = 'button', ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(buttonVariants({ variant, size, block }), className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && <Spinner size="sm" tone="current" label={loadingText ?? 'Loading'} />}
      {loading && loadingText ? loadingText : children}
    </button>
  )
}

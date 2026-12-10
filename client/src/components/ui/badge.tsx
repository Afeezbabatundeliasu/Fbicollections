import { cva, type VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

/** Product badges (New, Sale, Sold out, Low stock) and order status pills share this. */
export const badgeVariants = cva('inline-flex items-center gap-1 rounded-sm px-2 py-1 text-xs font-medium tracking-wide whitespace-nowrap', {
  variants: {
    tone: {
      neutral: 'bg-ink-100 text-ink-700',
      brand: 'bg-gold-100 text-gold-800',
      ink: 'bg-ink-900 text-white',
      success: 'bg-success-50 text-success-700',
      error: 'bg-error-50 text-error-700',
      warning: 'bg-warning-50 text-warning-700',
      info: 'bg-info-50 text-info-700',
    },
    shape: { square: '', pill: 'rounded-full px-3' },
  },
  defaultVariants: { tone: 'neutral', shape: 'square' },
})

export function Badge({ className, tone, shape, ...props }: HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone, shape }), className)} {...props} />
}

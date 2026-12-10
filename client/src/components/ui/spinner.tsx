import Image from 'next/image'
import { cn } from '@/lib/utils'

const SIZE = { xs: 'size-3.5 border-[1.5px]', sm: 'size-4 border-2', md: 'size-6 border-2', lg: 'size-10 border-[3px]', xl: 'size-14 border-4' } as const
const TONE = {
  brand: 'border-gold-200 border-t-gold-700', // gold arc on a pale ring (default)
  ink: 'border-ink-200 border-t-ink-900',
  current: 'border-current/25 border-t-current', // follows text colour (buttons)
  light: 'border-white/25 border-t-white', // on dark backgrounds
} as const

export interface SpinnerProps {
  size?: keyof typeof SIZE
  tone?: keyof typeof TONE
  /** Read by screen readers; shown under the ring when `showLabel`. */
  label?: string
  showLabel?: boolean
  className?: string
}

/**
 * Brand loading ring (CSS only — no JS animation, so it spins even while the page is busy).
 * Respects "reduce motion": the ring pulses instead of spinning.
 *
 *   <Spinner />                          default 24px gold ring
 *   <Spinner size="sm" tone="current" /> inside buttons / inputs
 *   <Spinner size="lg" label="Loading orders" showLabel />
 */
export function Spinner({ size = 'md', tone = 'brand', label = 'Loading', showLabel, className }: SpinnerProps) {
  return (
    <span role="status" aria-live="polite" className={cn('inline-flex flex-col items-center gap-3', className)}>
      <span className={cn('inline-block shrink-0 animate-spin rounded-full motion-reduce:animate-pulse', SIZE[size], TONE[tone])} aria-hidden />
      {showLabel ? <span className="text-sm text-muted-foreground">{label}</span> : <span className="sr-only">{label}</span>}
    </span>
  )
}

/**
 * Centred loader for a whole page or section: logo with a gold ring around it.
 *   <PageLoader />                      fills its container (min 50vh)
 *   <PageLoader fullscreen label="…" /> covers the screen (e.g. route changes, payment checks)
 */
export function PageLoader({ label = 'Loading', fullscreen, className }: { label?: string; fullscreen?: boolean; className?: string }) {
  return (
    <div role="status" aria-live="polite" className={cn('flex flex-col items-center justify-center gap-4', fullscreen ? 'fixed inset-0 z-50 bg-ivory/90 backdrop-blur-sm' : 'min-h-[50vh] w-full', className)}>
      <span className="relative flex size-20 items-center justify-center">
        <span className="absolute inset-0 animate-spin rounded-full border-[3px] border-gold-200 border-t-gold-700 motion-reduce:animate-pulse" aria-hidden />
        <Image src="/icon-192.png" alt="" width={52} height={52} className="rounded-full" priority />
      </span>
      <span className="text-sm text-muted-foreground">{label}</span>
    </div>
  )
}

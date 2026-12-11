import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Cart → Checkout → Confirmation (Figma 07). */
export function CheckoutSteps({ current }: { current: 1 | 2 | 3 }) {
  const steps = ['Cart', 'Checkout', 'Confirmation']
  return (
    <ol className="flex items-center gap-2 text-xs" aria-label="Checkout progress">
      {steps.map((label, i) => {
        const n = i + 1
        const done = n < current
        return (
          <li key={label} className="flex items-center gap-2" aria-current={n === current ? 'step' : undefined}>
            {i > 0 && <span className="h-px w-8 bg-ink-200 sm:w-12" aria-hidden />}
            <span className={cn('flex size-6 items-center justify-center rounded-full text-[11px]', done ? 'bg-ink-900 text-white' : n === current ? 'bg-gold-500 text-ink-900' : 'border border-ink-300 text-muted-foreground')}>
              {done ? <Check className="size-3.5" aria-hidden /> : n}
            </span>
            <span className={n === current ? 'font-medium' : 'text-muted-foreground'}>{label}</span>
          </li>
        )
      })}
    </ol>
  )
}

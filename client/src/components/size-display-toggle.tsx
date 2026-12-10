'use client'

import { useSizeDisplay, type SizeSystem } from '@/lib/sizes'
import { cn } from '@/lib/utils'

const OPTIONS: { value: SizeSystem; label: string }[] = [
  { value: 'number', label: 'UK' },
  { value: 'letter', label: 'S/M/L' },
]

/** "Show sizes as UK | S/M/L". Display only; the size bought is always the real one. */
export function SizeDisplayToggle({ className }: { className?: string }) {
  const [display, setDisplay] = useSizeDisplay()
  return (
    <div role="radiogroup" aria-label="Show sizes as" className={cn('inline-flex rounded-sm border border-ink-300 p-0.5 text-xs', className)}>
      {OPTIONS.map(o => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={display === o.value}
          onClick={() => setDisplay(o.value)}
          className={cn(
            'min-h-11 rounded-[2px] px-2.5 font-medium transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none',
            display === o.value ? 'bg-ink-900 text-white' : 'text-ink-700 hover:bg-ink-100'
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

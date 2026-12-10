'use client'

import { Minus, Plus, Star } from 'lucide-react'
import { cn, discountPercent, formatNaira } from '@/lib/utils'

/** Figma commerce atoms: Price, Size chip, Colour swatch, Quantity stepper, Rating stars. */

export function Price({ price, compareAt, size = 'md', className }: { price: number; compareAt?: number | null; size?: 'sm' | 'md' | 'lg'; className?: string }) {
  const off = discountPercent(price, compareAt)
  return (
    <p className={cn('flex flex-wrap items-baseline gap-2', className)}>
      <span className={cn('font-medium', size === 'lg' ? 'text-2xl' : size === 'md' ? 'text-base' : 'text-sm', off && 'text-error-700')}>
        <span className="sr-only">{off ? 'Sale price ' : 'Price '}</span>
        {formatNaira(price)}
      </span>
      {off && compareAt && (
        <>
          <s className={cn('text-muted-foreground', size === 'lg' ? 'text-base' : 'text-sm')}>
            <span className="sr-only">Was </span>
            {formatNaira(compareAt)}
          </s>
          <span className="text-xs font-medium text-error-700">-{off}%</span>
        </>
      )}
    </p>
  )
}

export function SizeChip({
  size,
  label,
  description,
  selected,
  soldOut,
  onSelect,
}: {
  size: string
  /** What's printed on the chip (e.g. "M" when the shopper views letters). Defaults to size. */
  label?: string
  /** Spoken / tooltip text, e.g. "UK 10 · approx M". Defaults to size. */
  description?: string
  selected: boolean
  soldOut: boolean
  onSelect: () => void
}) {
  const spoken = description ?? size
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      aria-label={soldOut ? `${spoken}, sold out` : spoken}
      title={spoken}
      disabled={soldOut}
      onClick={onSelect}
      className={cn(
        'relative h-11 min-w-14 rounded-sm border px-3 text-sm font-medium transition-colors',
        selected ? 'border-ink-900 bg-ink-900 text-white' : 'border-ink-300 bg-surface hover:border-ink-900',
        soldOut &&
          'cursor-not-allowed border-ink-200 bg-ink-100 text-ink-300 line-through decoration-ink-300 hover:border-ink-200'
      )}
    >
      {label ?? size}
    </button>
  )
}

export function ColorSwatch({ name, hex, selected, onSelect }: { name: string; hex: string; selected: boolean; onSelect: () => void }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      aria-label={name}
      title={name}
      onClick={onSelect}
      className={cn('flex size-11 items-center justify-center rounded-full border-2 transition-colors', selected ? 'border-ink-900' : 'border-transparent hover:border-ink-300')}
    >
      <span className="size-8 rounded-full border border-ink-200" style={{ backgroundColor: hex }} />
    </button>
  )
}

export function QuantityStepper({
  value,
  max,
  onChange,
  label = 'Quantity',
  size = 'md',
}: {
  value: number
  max: number
  onChange: (next: number) => void
  label?: string
  size?: 'sm' | 'md'
}) {
  const h = size === 'sm' ? 'h-11' : 'h-12'
  return (
    <div className={cn('inline-flex items-center rounded-sm border border-ink-300 bg-surface', h)} role="group" aria-label={label}>
      <button
        type="button"
        className="flex size-11 items-center justify-center disabled:text-ink-300"
        onClick={() => onChange(value - 1)}
        disabled={value <= 1}
        aria-label="Decrease quantity"
      >
        <Minus className="size-4" />
      </button>
      <span className="min-w-8 text-center text-sm font-medium tabular-nums" aria-live="polite">
        {value}
      </span>
      <button
        type="button"
        className="flex size-11 items-center justify-center disabled:text-ink-300"
        onClick={() => onChange(value + 1)}
        disabled={value >= max}
        aria-label="Increase quantity"
      >
        <Plus className="size-4" />
      </button>
    </div>
  )
}

export function RatingStars({ value, count, size = 'sm' }: { value: number; count?: number; size?: 'sm' | 'md' }) {
  const px = size === 'sm' ? 'size-3.5' : 'size-5'
  return (
    <span className="inline-flex items-center gap-1">
      <span className="flex" aria-hidden>
        {[1, 2, 3, 4, 5].map(i => (
          <Star key={i} className={cn(px, i <= Math.round(value) ? 'fill-gold-500 text-gold-500' : 'fill-ink-200 text-ink-200')} />
        ))}
      </span>
      <span className="sr-only">{value.toFixed(1)} out of 5 stars</span>
      {count !== undefined && <span className="text-xs text-muted-foreground">({count})</span>}
    </span>
  )
}

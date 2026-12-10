'use client'

import { ChevronDown } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import type { Category, Facets } from '@/features/products/types'
import { OCCASIONS } from '@/features/products/types'
import { SizeDisplayToggle } from '@/components/size-display-toggle'
import { colourHex } from '@/lib/colours'
import { NUMBER_SIZES, sizeLabel, sortSizes, useSizeDisplay } from '@/lib/sizes'
import { cn, formatNaira } from '@/lib/utils'

type Update = (patch: Record<string, string | string[] | number | boolean | undefined>) => void

interface FilterPanelProps {
  facets: Facets | undefined
  loading: boolean
  /** Sub-types of the current group (Dresses → Party, Bandage…). Empty on search / new in. */
  subCategories: Category[]
  category?: string
  parentSlug?: string
  occasion?: string
  sizes: string[]
  colors: string[]
  minPrice?: number
  maxPrice?: number
  inStock: boolean
  onSale: boolean
  update: Update
}

const toggle = (list: string[], value: string) => (list.includes(value) ? list.filter(v => v !== value) : [...list, value])

function Section({ title, children, defaultOpen = true }: { title: string; children: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <fieldset className="border-b border-border pb-5">
      <legend className="w-full">
        <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open} className="flex h-11 w-full items-center justify-between text-sm font-semibold">
          {title}
          <ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} aria-hidden />
        </button>
      </legend>
      {open && <div className="mt-2">{children}</div>}
    </fieldset>
  )
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn('relative h-6 w-10 shrink-0 rounded-full transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none', checked ? 'bg-ink-900' : 'bg-ink-200')}
      >
        <span className={cn('absolute top-1 size-4 rounded-full bg-white transition-all', checked ? 'left-5' : 'left-1')} />
      </button>
      {label}
    </label>
  )
}

/** Figma 03 filter sidebar (also used in the mobile filter sheet): collapsible sections, size boxes, colour swatches, price range, switches. */
export function FilterPanel({ facets, loading, subCategories, category, parentSlug, occasion, sizes, colors, minPrice, maxPrice, inStock, onSale, update }: FilterPanelProps) {
  const [min, setMin] = useState(minPrice?.toString() ?? '')
  const [max, setMax] = useState(maxPrice?.toString() ?? '')
  useEffect(() => setMin(minPrice?.toString() ?? ''), [minPrice])
  useEffect(() => setMax(maxPrice?.toString() ?? ''), [maxPrice])
  // Every hook must run before the loading return below (Rules of Hooks)
  const [sizeDisplay] = useSizeDisplay()

  if (loading) {
    return (
      <div className="flex flex-col gap-6" aria-hidden>
        {[1, 2, 3, 4].map(i => (
          <div key={i} className="flex flex-col gap-2">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-11 w-full" />
          </div>
        ))}
      </div>
    )
  }

  const lo = facets?.minPrice ?? 0
  const hi = facets?.maxPrice ?? 0
  const applyPrice = (a = min, b = max) => update({ minPrice: a && Number(a) > lo ? Number(a) : undefined, maxPrice: b && Number(b) < hi ? Number(b) : undefined })
  const available = new Set(facets?.sizes ?? [])
  // Sizes that exist in the catalogue (plus any already picked); UK numbers until data loads
  const sizeOptions = sortSizes([...new Set([...(facets?.sizes.length ? facets.sizes : NUMBER_SIZES), ...sizes])])

  return (
    <div className="flex flex-col gap-2">
      {subCategories.length > 0 && (
        <Section title="Category">
          {subCategories.map(c => {
            const on = category === c.slug
            return (
              <label key={c.id} className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
                <input type="checkbox" checked={on} onChange={() => update({ category: on ? parentSlug : c.slug })} className="size-5 accent-ink-900" />
                {c.name}
              </label>
            )
          })}
        </Section>
      )}

      <Section title="Occasion" defaultOpen={Boolean(occasion)}>
        {OCCASIONS.map(o => (
          <label key={o} className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
            <input type="checkbox" checked={occasion === o} onChange={() => update({ occasion: occasion === o ? undefined : o })} className="size-5 accent-ink-900" />
            {o}
          </label>
        ))}
      </Section>

      <Section title="Size">
        <SizeDisplayToggle className="mb-3" />
        <div className="flex flex-wrap gap-2">
          {sizeOptions.map(s => {
            const label = sizeLabel(s, sizeDisplay)
            const on = sizes.includes(s)
            const has = available.has(s)
            return (
              <button
                key={s}
                type="button"
                aria-pressed={on}
                disabled={!has && !on}
                onClick={() => update({ sizes: toggle(sizes, s) })}
                aria-label={label.full}
                title={label.full}
                className={cn(
                  'h-11 min-w-12 rounded-sm border px-3 text-sm',
                  on ? 'border-ink-900 bg-ink-900 text-white' : 'border-ink-300 bg-surface hover:border-ink-900',
                  !has && !on && 'cursor-not-allowed border-ink-100 bg-ink-100 text-ink-300'
                )}
              >
                {label.text}
              </button>
            )
          })}
        </div>
      </Section>

      {facets && facets.colors.length > 0 && (
        <Section title="Colour">
          <div className="flex flex-wrap gap-2">
            {facets.colors.map(c => {
              const on = colors.includes(c)
              return (
                <button
                  key={c}
                  type="button"
                  aria-pressed={on}
                  aria-label={c}
                  title={c}
                  onClick={() => update({ colors: toggle(colors, c) })}
                  className={cn('flex size-11 items-center justify-center rounded-full border-2', on ? 'border-ink-900' : 'border-transparent hover:border-ink-300')}
                >
                  <span className="size-8 rounded-full border border-ink-200" style={{ background: colourHex(c) }} />
                </button>
              )
            })}
          </div>
          {colors.length > 0 && <p className="mt-2 text-xs text-muted-foreground">Selected: {colors.join(', ')}</p>}
        </Section>
      )}

      {hi > lo && (
        <Section title="Price">
          <div className="relative h-11" aria-hidden>
            {/* Two overlaid native range inputs = accessible dual slider; the number boxes below are the labelled controls. */}
            <input type="range" tabIndex={-1} min={lo} max={hi} step={500} value={Number(min) || lo} onChange={e => setMin(String(Math.min(Number(e.target.value), (Number(max) || hi) - 500)))} onPointerUp={() => applyPrice()} className="range-thumb pointer-events-none absolute inset-x-0 top-4 w-full appearance-none bg-transparent accent-ink-900" />
            <input type="range" tabIndex={-1} min={lo} max={hi} step={500} value={Number(max) || hi} onChange={e => setMax(String(Math.max(Number(e.target.value), (Number(min) || lo) + 500)))} onPointerUp={() => applyPrice()} className="range-thumb pointer-events-none absolute inset-x-0 top-4 w-full appearance-none bg-transparent accent-ink-900" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs text-muted-foreground">
              Min
              <input inputMode="numeric" placeholder={formatNaira(lo)} value={min} onChange={e => setMin(e.target.value.replace(/\D/g, ''))} onBlur={() => applyPrice()} className="mt-1 h-11 w-full rounded-sm border border-ink-300 bg-surface px-3 text-sm text-foreground" />
            </label>
            <label className="text-xs text-muted-foreground">
              Max
              <input inputMode="numeric" placeholder={formatNaira(hi)} value={max} onChange={e => setMax(e.target.value.replace(/\D/g, ''))} onBlur={() => applyPrice()} className="mt-1 h-11 w-full rounded-sm border border-ink-300 bg-surface px-3 text-sm text-foreground" />
            </label>
          </div>
        </Section>
      )}

      <Section title="Availability">
        <Toggle label="In stock only" checked={inStock} onChange={v => update({ inStock: v })} />
        <Toggle label="On sale" checked={onSale} onChange={v => update({ onSale: v })} />
      </Section>
    </div>
  )
}

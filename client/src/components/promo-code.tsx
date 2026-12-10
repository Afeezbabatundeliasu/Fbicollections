'use client'

import { Check, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import type { CartQuote } from '@/features/cart/api'
import { usePromoCode } from '@/features/cart/use-cart-quote'
import { cn, formatNaira } from '@/lib/utils'

/**
 * Promo field (Figma 05/07). The code is saved locally and sent with every
 * quote; the server says whether it applies and why not.
 */
export function PromoCode({ quote, loading }: { quote?: CartQuote; loading?: boolean }) {
  const [code, setCode] = usePromoCode()
  const [draft, setDraft] = useState(code)
  useEffect(() => setDraft(code), [code])
  // Hidden while Admin → Settings "Promo code box" is off (no codes running)
  if (!quote?.promoCodes) return null
  const applied = code && quote?.discount?.code === code
  const error = code && !loading ? quote?.discountError : null

  if (applied && quote?.discount)
    return (
      <div className="flex items-center justify-between gap-3 rounded-sm bg-success-50 px-3 py-2 text-sm text-success-700">
        <span className="flex items-center gap-2">
          <Check className="size-4" aria-hidden />
          <span>
            <span className="font-medium">{quote.discount.code}</span> applied · {quote.discount.freeDelivery ? 'free delivery' : `−${formatNaira(quote.discount.amount)}`}
          </span>
        </span>
        <button type="button" onClick={() => setCode('')} className="flex size-11 items-center justify-center" aria-label={`Remove code ${code}`}>
          <X className="size-4" />
        </button>
      </div>
    )

  return (
    <form
      noValidate
      onSubmit={e => {
        e.preventDefault()
        setCode(draft)
      }}
    >
      <label htmlFor="promo" className="text-sm font-medium">
        Promo code
      </label>
      <div className="mt-1 flex gap-2">
        <input
          id="promo"
          value={draft}
          onChange={e => setDraft(e.target.value.toUpperCase().replace(/\s/g, ''))}
          placeholder="Enter code"
          autoComplete="off"
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={error ? 'promo-error' : undefined}
          className={cn('h-11 min-w-0 flex-1 rounded-sm border bg-surface px-3 text-sm uppercase', error ? 'border-error-700' : 'border-ink-300')}
        />
        <Button type="submit" variant="outline" disabled={!draft} loading={Boolean(loading && code && code === draft)}>
          Apply
        </Button>
      </div>
      {error && (
        <p id="promo-error" role="alert" className="mt-1 text-xs text-error-700">
          {error}
        </p>
      )}
    </form>
  )
}

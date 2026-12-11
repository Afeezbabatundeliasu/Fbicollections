'use client'

import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useCallback, useSyncExternalStore } from 'react'
import { cartApi, type QuoteOptions } from './api'
import { useCart } from './cart-store'

/**
 * Live server pricing for the cart/checkout summary. Re-runs whenever lines,
 * state, delivery method or promo code change; the key is the minimal
 * {variantId, qty} list so unrelated re-renders don't refetch.
 */
export function useCartQuote(opts: QuoteOptions = {}) {
  const { lines, hydrated } = useCart()
  const [promo] = usePromoCode()
  const items = lines.map(l => ({ variantId: l.variantId, quantity: l.quantity }))
  const body: QuoteOptions = { ...opts, discountCode: opts.discountCode ?? (promo || undefined) }
  return useQuery({
    queryKey: ['cart-quote', items, body],
    queryFn: () => cartApi.quote(items, body).then(r => r.data),
    enabled: hydrated && items.length > 0,
    placeholderData: keepPreviousData,
    staleTime: 15 * 1000,
  })
}

// ───── Promo code: kept in localStorage so it follows the shopper from cart to checkout ─────
const PROMO_KEY = 'fbi-promo-v1'
const listeners = new Set<() => void>()
const read = () => {
  try {
    return localStorage.getItem(PROMO_KEY) ?? ''
  } catch {
    return ''
  }
}
const subscribe = (cb: () => void) => {
  listeners.add(cb)
  window.addEventListener('storage', cb)
  return () => {
    listeners.delete(cb)
    window.removeEventListener('storage', cb)
  }
}

export function usePromoCode() {
  const code = useSyncExternalStore(subscribe, read, () => '')
  const setCode = useCallback((next: string) => {
    try {
      if (next) localStorage.setItem(PROMO_KEY, next.trim().toUpperCase())
      else localStorage.removeItem(PROMO_KEY)
    } catch {
      /* storage blocked: code just won't persist */
    }
    listeners.forEach(l => l())
  }, [])
  return [code, setCode] as const
}

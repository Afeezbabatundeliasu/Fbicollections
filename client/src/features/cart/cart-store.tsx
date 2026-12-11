'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useState, type ReactNode } from 'react'
import { MAX_QTY_PER_LINE } from '@/lib/constants'

/**
 * The cart lives in localStorage so guests keep it across visits. Prices here
 * are for display only — the server re-prices everything at /cart/quote and
 * checkout. `open`/`setOpen` drive the mini-bag drawer after "Add to cart".
 */
export interface CartLine {
  variantId: string
  productId: string
  slug: string
  name: string
  size: string
  color: string
  imageUrl: string | null
  unitPrice: number
  quantity: number
  maxQuantity: number
}

type Action =
  | { type: 'hydrate'; lines: CartLine[] }
  | { type: 'add'; line: CartLine }
  | { type: 'setQty'; variantId: string; quantity: number }
  | { type: 'remove'; variantId: string }
  | { type: 'clear' }

const STORAGE_KEY = 'fbi-bag-v1'

function reducer(state: CartLine[], action: Action): CartLine[] {
  switch (action.type) {
    case 'hydrate':
      return action.lines
    case 'add': {
      const cap = Math.min(MAX_QTY_PER_LINE, action.line.maxQuantity)
      const existing = state.find(l => l.variantId === action.line.variantId)
      if (existing) {
        return state.map(l => (l.variantId === action.line.variantId ? { ...l, ...action.line, quantity: Math.min(cap, l.quantity + action.line.quantity) } : l))
      }
      return [{ ...action.line, quantity: Math.min(cap, action.line.quantity) }, ...state]
    }
    case 'setQty':
      return state.map(l => (l.variantId === action.variantId ? { ...l, quantity: Math.max(1, Math.min(action.quantity, MAX_QTY_PER_LINE, l.maxQuantity)) } : l))
    case 'remove':
      return state.filter(l => l.variantId !== action.variantId)
    case 'clear':
      return state.length ? [] : state
  }
}

interface CartContextValue {
  lines: CartLine[]
  hydrated: boolean
  itemCount: number
  displaySubtotal: number
  add: (line: CartLine) => void
  setQuantity: (variantId: string, quantity: number) => void
  remove: (variantId: string) => void
  clear: () => void
  /** Apply server truth (sold-out lines removed, quantities capped) after a quote. */
  reconcile: (serverLines: { variantId: string; quantity: number; stock: number; unitPrice: number; issue: string | null }[]) => void
  open: boolean
  setOpen: (open: boolean) => void
}

const CartContext = createContext<CartContextValue | null>(null)

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, dispatch] = useReducer(reducer, [])
  const [hydrated, setHydrated] = useState(false)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) dispatch({ type: 'hydrate', lines: JSON.parse(raw) as CartLine[] })
    } catch {
      /* private mode / corrupted — start empty */
    }
    setHydrated(true)

    // Keep tabs in sync
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) dispatch({ type: 'hydrate', lines: e.newValue ? (JSON.parse(e.newValue) as CartLine[]) : [] })
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  useEffect(() => {
    if (!hydrated) return
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(lines))
    } catch {
      /* quota / private mode */
    }
  }, [lines, hydrated])

  const reconcile = useCallback<CartContextValue['reconcile']>(
    serverLines => {
      const byId = new Map(serverLines.map(l => [l.variantId, l] as const))
      const next = lines
        .map(l => {
          const s = byId.get(l.variantId)
          if (!s || s.issue === 'unavailable' || s.issue === 'out_of_stock') return null
          return { ...l, quantity: s.quantity, maxQuantity: s.stock, unitPrice: s.unitPrice }
        })
        .filter((l): l is CartLine => l !== null)
      dispatch({ type: 'hydrate', lines: next })
    },
    [lines]
  )

  // Stable action identities (dispatch never changes) — safe to use in effect deps.
  const add = useCallback((line: CartLine) => dispatch({ type: 'add', line }), [])
  const setQuantity = useCallback((variantId: string, quantity: number) => dispatch({ type: 'setQty', variantId, quantity }), [])
  const remove = useCallback((variantId: string) => dispatch({ type: 'remove', variantId }), [])
  const clear = useCallback(() => dispatch({ type: 'clear' }), [])

  const value = useMemo<CartContextValue>(
    () => ({
      lines,
      hydrated,
      itemCount: lines.reduce((s, l) => s + l.quantity, 0),
      displaySubtotal: lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0),
      add,
      setQuantity,
      remove,
      clear,
      reconcile,
      open,
      setOpen,
    }),
    [lines, hydrated, add, setQuantity, remove, clear, reconcile, open]
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used inside <CartProvider>')
  return ctx
}

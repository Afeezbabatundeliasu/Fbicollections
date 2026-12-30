import { useSyncExternalStore } from 'react'

/**
 * FBI sizes products in UK numbers (6–22). Letter sizes still work for any
 * product set up that way. The stored size is always what the admin chose;
 * the letter/number swap below only changes what the shopper *sees*.
 */
export const NUMBER_SIZES = ['6', '8', '10', '12', '14', '16', '18', '20', '22'] as const
export const LETTER_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL'] as const
/** Double UK sizes for stretchy items that fit two sizes, e.g. "8/10". Can be mixed with single sizes (8/10, 12/14, 16). */
export const PAIRED_SIZES = ['6/8', '8/10', '10/12', '12/14', '14/16', '16/18', '18/20', '20/22'] as const
export type SizeSystem = 'number' | 'letter'
/** How a product is sized in the admin: UK numbers, letters, or one size for everyone. */
export type ProductSizeSystem = SizeSystem | 'free'

/** One-size-fits-most products have a single size with exactly this text. Same text in the server's schemaValidation.ts. */
export const FREE_SIZE = 'Free size'
export const isFreeSize = (s: string) => /^free[\s-]?size$/i.test(s.trim())
/** True when every size of a product is Free size (no size picker needed). */
export const isFreeSizeProduct = (sizes: readonly string[]) => sizes.length > 0 && sizes.every(isFreeSize)
/** "Size 10" for normal sizes, just "Free size" for free-size items (never "Size Free size"). */
export const sizeText = (size: string) => (isFreeSize(size) ? FREE_SIZE : `Size ${size}`)
/** "Fits UK 8–16", or null when not set. */
export const fitNote = (from?: number | null, to?: number | null) => (from && to ? (from === to ? `Fits UK ${from}` : `Fits UK ${from}–${to}`) : null)

/** Approximate equivalents, shown with a "≈" so nobody reads them as exact. */
const LETTER_FOR: Record<string, string> = { '6': 'XS', '8': 'S', '10': 'M', '12': 'L', '14': 'XL', '16': 'XXL', '18': '3XL', '20': '4XL', '22': '5XL' }
const NUMBER_FOR: Record<string, string> = Object.fromEntries(Object.entries(LETTER_FOR).map(([n, l]) => [l, n]))

const ORDER = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL', '5XL']
export const isNumberSize = (s: string) => /^\d+$/.test(s.trim())
/** A double UK size like "8/10". */
export const isPairedSize = (s: string) => /^\d+\/\d+$/.test(s.trim())
/** Any UK size: single (10) or double (8/10). */
export const isUkSize = (s: string) => isNumberSize(s) || isPairedSize(s)
/** The single sizes inside a size: "8/10" → ['8', '10'], "10" → ['10']. */
export const sizeParts = (s: string) => s.trim().split('/')

/** Numbers in numeric order first, then letters in XS→5XL order, then anything else. */
export const sizeRank = (s: string) => {
  if (isNumberSize(s)) return Number(s)
  if (isPairedSize(s)) return Number(sizeParts(s)[0]) + 0.5 // 8/10 sits between 8 and 10
  const i = ORDER.indexOf(s.toUpperCase())
  if (i >= 0) return 100 + i
  return isFreeSize(s) ? 500 : 1000
}
export const sortSizes = <T extends string>(sizes: readonly T[]) => [...sizes].sort((a, b) => sizeRank(a) - sizeRank(b))

/** Which system a product uses, judged from its sizes (new products default to numbers). */
export const detectSystem = (sizes: readonly string[]): ProductSizeSystem =>
  isFreeSizeProduct(sizes) ? 'free' : sizes.length && !sizes.some(isUkSize) ? 'letter' : 'number'

/** Same size in the other system, or null when there's no equivalent. */
export const convertSize = (size: string, to: SizeSystem): string | null => {
  if (isFreeSize(size)) return FREE_SIZE
  if (isPairedSize(size)) {
    if (to === 'number') return size
    const parts = sizeParts(size).map(n => LETTER_FOR[n])
    return parts.every(Boolean) ? parts.join('/') : null
  }
  if (to === 'number' && size.includes('/')) {
    // letter pair "S/M" (from switching a double size to letters) back to "8/10"
    const parts = size.split('/').map(l => NUMBER_FOR[l.trim().toUpperCase()])
    return parts.every(Boolean) ? parts.join('/') : null
  }
  if (to === 'number') return isNumberSize(size) ? size : (NUMBER_FOR[size.toUpperCase()] ?? null)
  return isNumberSize(size) ? (LETTER_FOR[size] ?? null) : size.toUpperCase()
}

/** What a shopper sees for a stored size, given their display preference. */
export function sizeLabel(size: string, display: SizeSystem) {
  const converted = convertSize(size, display)
  const isConverted = converted !== null && converted !== size && converted !== size.toUpperCase()
  return {
    text: converted ?? size,
    /** e.g. "UK 10 · approx M" — for aria-labels and tooltips */
    full: isNumberSize(size)
      ? `UK ${size}${LETTER_FOR[size] ? ` · approx ${LETTER_FOR[size]}` : ''}`
      : isPairedSize(size)
        ? `UK ${size} (fits both)${convertSize(size, 'letter') ? ` · approx ${convertSize(size, 'letter')}` : ''}`
        : size,
    isConverted,
  }
}

/* ---- Shopper's display preference (remembered on this device) ---- */

const KEY = 'fbi:size-display'
const EVENT = 'fbi:size-display'

const read = (): SizeSystem => {
  try {
    return localStorage.getItem(KEY) === 'letter' ? 'letter' : 'number'
  } catch {
    return 'number'
  }
}
const subscribe = (cb: () => void) => {
  window.addEventListener(EVENT, cb)
  window.addEventListener('storage', cb)
  return () => {
    window.removeEventListener(EVENT, cb)
    window.removeEventListener('storage', cb)
  }
}

export function useSizeDisplay() {
  const display = useSyncExternalStore(subscribe, read, () => 'number' as SizeSystem)
  const setDisplay = (next: SizeSystem) => {
    try {
      localStorage.setItem(KEY, next)
    } catch {
      /* private mode: preference just isn't remembered */
    }
    window.dispatchEvent(new Event(EVENT))
  }
  return [display, setDisplay] as const
}

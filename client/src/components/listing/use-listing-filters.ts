'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useMemo } from 'react'
import type { ProductFilters } from '@/features/products/types'

/**
 * Filters live in the URL (shareable, back-button friendly, survives refresh).
 * router.replace + scroll:false so tweaking a filter doesn't jump the page.
 */
export function useListingFilters() {
  const params = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()

  const filters = useMemo<Omit<ProductFilters, 'page'>>(() => {
    const list = (k: string) => params.get(k)?.split(',').filter(Boolean) ?? []
    const num = (k: string) => (params.get(k) ? Number(params.get(k)) : undefined)
    return {
      category: params.get('category') ?? undefined,
      occasion: params.get('occasion') ?? undefined,
      q: params.get('q') ?? undefined,
      sizes: list('sizes'),
      colors: list('colors'),
      minPrice: num('minPrice'),
      maxPrice: num('maxPrice'),
      inStock: params.get('inStock') === 'true',
      onSale: params.get('onSale') === 'true',
      sort: (params.get('sort') as ProductFilters['sort']) ?? 'newest',
      limit: 24,
    }
  }, [params])

  const update = useCallback(
    (patch: Record<string, string | string[] | number | boolean | undefined>) => {
      const next = new URLSearchParams(params.toString())
      for (const [k, v] of Object.entries(patch)) {
        const value = Array.isArray(v) ? v.join(',') : v === false || v === undefined ? '' : String(v)
        if (value) next.set(k, value)
        else next.delete(k)
      }
      const qs = next.toString()
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
    },
    [params, pathname, router]
  )

  const clearAll = useCallback(() => {
    const keep = new URLSearchParams()
    if (params.get('category')) keep.set('category', params.get('category')!)
    if (params.get('q')) keep.set('q', params.get('q')!)
    if (params.get('sort')) keep.set('sort', params.get('sort')!)
    router.replace(keep.toString() ? `${pathname}?${keep}` : pathname, { scroll: false })
  }, [params, pathname, router])

  const activeCount =
    (filters.sizes?.length ?? 0) + (filters.colors?.length ?? 0) + (filters.minPrice !== undefined || filters.maxPrice !== undefined ? 1 : 0) + (filters.inStock ? 1 : 0) + (filters.onSale ? 1 : 0) + (filters.occasion ? 1 : 0)

  return { filters, update, clearAll, activeCount }
}

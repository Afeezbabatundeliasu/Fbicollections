'use client'

import { Minus, SearchX, Undo2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ProductImage } from '@/components/product-image'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState } from '@/components/ui/feedback'
import type { InventoryRow } from '@/features/admin/api'
import { useInventory, useStockMutations } from '@/features/admin/use-admin'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { cn } from '@/lib/utils'
import { PageHeader, Pagination, SearchInput, TableSkeleton } from '../_components/ui'

/**
 * Sold in store: a walk-in customer bought something, so take it off the website.
 * Search, tap −1 on the size/colour that sold. Stock drops at once (logged as "Sold in store"
 * in the stock history) and the shop shows the new stock or "Sold out" on the next page load.
 * Undo for 30 seconds in case of a mis-tap.
 */
export default function SoldInStorePage() {
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const query = useDebouncedValue(q.trim(), 250)
  const { data, isLoading, isError, refetch } = useInventory({ tab: 'all', q: query || undefined, page, sort: 'name' })
  const { adjust } = useStockMutations()
  const [busy, setBusy] = useState<string | null>(null)
  const [lastSold, setLastSold] = useState<{ variantId: string; label: string; at: number } | null>(null)
  const searchRef = useRef<HTMLDivElement>(null)

  useEffect(() => setPage(1), [query])
  // Undo is offered for 30 seconds
  useEffect(() => {
    if (!lastSold) return
    const t = setTimeout(() => setLastSold(null), 30_000)
    return () => clearTimeout(t)
  }, [lastSold])
  // Cursor in the search box on arrival, ready to type
  useEffect(() => {
    searchRef.current?.querySelector('input')?.focus()
  }, [])

  // One card per product, its sizes/colours inside
  const groups = useMemo(() => {
    const map = new Map<string, { name: string; imageUrl: string | null; rows: InventoryRow[] }>()
    for (const r of data?.rows ?? []) {
      const g = map.get(r.productId) ?? { name: r.productName, imageUrl: r.imageUrl, rows: [] }
      g.rows.push(r)
      map.set(r.productId, g)
    }
    return [...map.entries()]
  }, [data])

  const sell = (r: InventoryRow) => {
    setBusy(r.variantId)
    adjust.mutate(
      { variantId: r.variantId, mode: 'store_sale', quantity: 1 },
      {
        onSuccess: () => setLastSold({ variantId: r.variantId, label: `${r.productName} · ${r.color} / ${r.size}`, at: Date.now() }),
        onSettled: () => setBusy(null),
      }
    )
  }
  const undo = () => {
    if (!lastSold) return
    setBusy(lastSold.variantId)
    adjust.mutate(
      { variantId: lastSold.variantId, mode: 'adjust', quantity: 1, note: 'Undo: sold in store' },
      { onSuccess: () => setLastSold(null), onSettled: () => setBusy(null) }
    )
  }

  return (
    <div className="mx-auto w-full max-w-[900px] min-w-0 pb-28">
      <PageHeader title="Sold in store" subtitle="A walk-in customer bought something? Find it and tap −1. The website updates straight away." />

      <div ref={searchRef} className="sticky top-0 z-10 -mx-4 bg-ivory/95 px-4 py-3 backdrop-blur sm:mx-0 sm:px-0">
        <SearchInput value={q} onChange={setQ} placeholder="Search product name, colour or SKU" className="w-full" />
      </div>

      {lastSold && (
        <div role="status" className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-success-700/30 bg-success-50 px-4 py-3 text-sm">
          <span>
            Sold 1: <strong>{lastSold.label}</strong>
          </span>
          <Button size="sm" variant="outline" onClick={undo} loading={busy === lastSold.variantId && adjust.isPending}>
            <Undo2 /> Undo
          </Button>
        </div>
      )}

      {isError ? (
        <ErrorState message="Products didn't load." onRetry={() => refetch()} />
      ) : isLoading || !data ? (
        <TableSkeleton rows={6} />
      ) : groups.length === 0 ? (
        <EmptyState icon={SearchX} title={query ? `Nothing matches “${query}”` : 'No products yet'} description={query ? 'Try the product name, a colour or the SKU on the tag.' : 'Add products in Admin → Products.'} />
      ) : (
        <ul className="grid grid-cols-1 gap-3">
          {groups.map(([id, g]) => (
            <li key={id} className="min-w-0 overflow-hidden rounded-md border border-border bg-surface">
              <div className="flex min-w-0 items-center gap-3 border-b border-border px-3 py-2.5 sm:px-4 sm:py-3">
                <ProductImage src={g.imageUrl} alt="" sizes="44px" className="w-11 shrink-0 rounded-sm" />
                <p className="line-clamp-2 min-w-0 text-sm leading-snug font-medium sm:text-base">{g.name}</p>
              </div>
              <ul className="divide-y divide-border">
                {g.rows.map(r => {
                  const out = r.stock < 1
                  return (
                    <li key={r.variantId} className="flex min-w-0 items-center gap-2 px-3 py-2 sm:gap-3 sm:px-4">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">
                          {r.color} · {r.size}
                        </span>
                        <span className={cn('block text-xs', out ? 'text-error-700' : r.stockState === 'low' ? 'text-warning-700' : 'text-muted-foreground')}>
                          {out ? 'Sold out on the website' : `${r.stock} left on the website`}
                        </span>
                      </span>
                      <Button
                        size="sm"
                        variant={out ? 'outline' : 'primary'}
                        className="min-h-11 shrink-0 px-3 whitespace-nowrap sm:min-w-[104px]"
                        disabled={out || busy !== null}
                        loading={busy === r.variantId && adjust.isPending}
                        onClick={() => sell(r)}
                        aria-label={`Sold 1 in store: ${g.name}, ${r.color} ${r.size}`}
                      >
                        <Minus /> 1 sold
                      </Button>
                    </li>
                  )
                })}
              </ul>
            </li>
          ))}
        </ul>
      )}

      {data && data.pagination.totalPages > 1 && <Pagination page={data.pagination.page} totalPages={data.pagination.totalPages} total={data.pagination.total} label="sizes and colours" onChange={setPage} />}
    </div>
  )
}

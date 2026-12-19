'use client'

import { AlertTriangle, ClipboardList, Download, History, Minus, PackageCheck, Plus, SearchX, Warehouse } from 'lucide-react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ProductImage } from '@/components/product-image'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState } from '@/components/ui/feedback'
import { InputField } from '@/components/ui/field'
import { Sheet } from '@/components/ui/sheet'
import { downloadCsv, type InventoryRow, type InventoryTab } from '@/features/admin/api'
import { useInventory, useStockHistory, useStockMutations } from '@/features/admin/use-admin'
import { cn, formatDate, formatDateTime } from '@/lib/utils'
import { DotPill, Modal, PageHeader, Pagination, SearchInput, Table, TableSkeleton, Tabs, Truncate } from '../_components/ui'

const TABS: { value: InventoryTab; label: string }[] = [
  { value: 'all', label: 'All variants' },
  { value: 'low', label: 'Low stock' },
  { value: 'out', label: 'Out of stock' },
  { value: 'incoming', label: 'Incoming' },
]
const REASON: Record<string, string> = { received: 'Received', count: 'Stock count', sale: 'Sold', return: 'Returned', cancelled: 'Order cancelled', correction: 'Adjusted' }

/** A05 — Inventory: per-variant stock with quick adjust, receive, count, incoming and a movement history. */
export default function InventoryPage() {
  const router = useRouter()
  const pathname = usePathname()
  const sp = useSearchParams()
  const tab = (TABS.find(t => t.value === sp.get('tab'))?.value ?? 'all') as InventoryTab
  const q = sp.get('q') ?? ''
  const page = Number(sp.get('page')) || 1
  const set = useCallback(
    (patch: Record<string, string | number | undefined>) => {
      const next = new URLSearchParams(sp.toString())
      Object.entries(patch).forEach(([k, v]) => (v === undefined || v === '' ? next.delete(k) : next.set(k, String(v))))
      if (!('page' in patch)) next.delete('page')
      router.replace(`${pathname}?${next.toString()}`, { scroll: false })
    },
    [sp, router, pathname]
  )
  const { data, isLoading, isError, refetch, isFetching, dataUpdatedAt } = useInventory({ tab, q: q || undefined, page })
  const [action, setAction] = useState<{ mode: 'receive' | 'count'; row?: InventoryRow } | null>(null)
  const [detail, setDetail] = useState<InventoryRow | null>(null)

  return (
    <div className="mx-auto max-w-[1280px]">
      <PageHeader
        title="Inventory"
        subtitle={`Stock by size and colour${dataUpdatedAt ? ` · updated ${formatDate(new Date(dataUpdatedAt).toISOString(), { hour: '2-digit', minute: '2-digit' })}` : ''}`}
        actions={
          <>
            <Button variant="ghost" onClick={() => downloadCsv('/admin/inventory/export', { tab })}>
              <Download /> Export
            </Button>
            <Button variant="outline" onClick={() => setAction({ mode: 'count' })}>
              <ClipboardList /> Stock count
            </Button>
            <Button onClick={() => setAction({ mode: 'receive' })}>
              <Plus /> Receive stock
            </Button>
          </>
        }
      />

      {data && (data.counts.low > 0 || data.counts.out > 0) && (
        <p className="mb-4 flex items-center gap-2 rounded-sm bg-warning-50 px-4 py-3 text-sm text-warning-700">
          <AlertTriangle className="size-4 shrink-0" aria-hidden />
          {data.counts.low} variant{data.counts.low === 1 ? ' is' : 's are'} below their low-stock threshold and {data.counts.out} {data.counts.out === 1 ? 'is' : 'are'} sold out. Reorder soon to avoid lost sales.
        </p>
      )}

      <Tabs id="inventory" tabs={TABS} value={tab} onChange={v => set({ tab: v === 'all' ? undefined : v })} counts={data?.counts} />
      <div className="my-4">
        <SearchInput value={q} onChange={v => set({ q: v })} placeholder="Search product, SKU or colour" className="sm:w-80" />
      </div>

      {isError ? (
        <ErrorState message="Inventory didn't load." onRetry={() => refetch()} />
      ) : isLoading || !data ? (
        <TableSkeleton cols={6} />
      ) : data.rows.length === 0 ? (
        q || tab !== 'all' ? (
          <EmptyState icon={tab === 'low' || tab === 'out' ? PackageCheck : SearchX} title={tab === 'low' || tab === 'out' ? 'All stocked up' : 'Nothing matches'} description={tab === 'low' || tab === 'out' ? 'No variants in this list right now.' : 'Try another search or tab.'} />
        ) : (
          <EmptyState icon={Warehouse} title="No stock yet" description="Add products with sizes and colours — each one shows up here." action={{ label: 'Add product', href: '/admin/products/new' }} />
        )
      ) : (
        <div className={isFetching ? 'opacity-80 transition-opacity' : 'transition-opacity'}>
          <div className="hidden md:block">
            <Table head={['Product', 'Variant', 'Available', 'Incoming', 'Adjust', 'Alert', '']}>
              {data.rows.map(r => (
                <tr key={r.variantId} className="hover:bg-ivory">
                  <td className="px-4 py-3">
                    <span className="flex items-center gap-3">
                      <ProductImage src={r.imageUrl} alt="" sizes="40px" className="w-10 shrink-0 rounded-sm" />
                      <span className="min-w-0">
                        <Truncate className="font-medium">{r.productName}</Truncate>
                        <Truncate className="text-xs text-muted-foreground">{r.sku}</Truncate>
                      </span>
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {r.color} / {r.size}
                  </td>
                  <td className="px-4 py-3">{r.stock === 0 ? <span className="text-muted-foreground">Sold out</span> : <span className="font-medium">{r.stock} units</span>}</td>
                  <td className="px-4 py-3 text-muted-foreground">{r.incomingQty > 0 ? `+${r.incomingQty}${r.incomingDue ? ` due ${formatDate(`${r.incomingDue}T12:00:00Z`, { day: 'numeric', month: 'short' })}` : ''}` : '—'}</td>
                  <td className="px-4 py-3">
                    <QuickStepper row={r} />
                  </td>
                  <td className="px-4 py-3">
                    <StockPill row={r} />
                  </td>
                  <td className="px-2 py-3">
                    <Button variant="ghost" size="icon" onClick={() => setDetail(r)} aria-label={`History and incoming for ${r.productName} ${r.color} ${r.size}`}>
                      <History />
                    </Button>
                  </td>
                </tr>
              ))}
            </Table>
          </div>
          <ul className="space-y-2 md:hidden">
            {data.rows.map(r => (
              <li key={r.variantId} className="rounded-md border border-border bg-surface p-3">
                <button className="flex w-full items-center gap-3 text-left" onClick={() => setDetail(r)}>
                  <ProductImage src={r.imageUrl} alt="" sizes="44px" className="w-11 shrink-0 rounded-sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{r.productName}</span>
                    <span className="block text-xs text-muted-foreground">
                      {r.color} / {r.size} · {r.sku}
                    </span>
                  </span>
                  <StockPill row={r} />
                </button>
                <div className="mt-3 flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">{r.incomingQty > 0 ? `+${r.incomingQty} incoming` : ' '}</span>
                  <QuickStepper row={r} />
                </div>
              </li>
            ))}
          </ul>
          <Pagination page={data.pagination.page} totalPages={data.pagination.totalPages} total={data.pagination.total} label="variants" onChange={p => set({ page: p })} />
        </div>
      )}

      {action && <StockActionModal mode={action.mode} initialRow={action.row} onClose={() => setAction(null)} />}
      <VariantSheet row={detail} onClose={() => setDetail(null)} onAction={mode => detail && setAction({ mode, row: detail })} />
    </div>
  )
}

function StockPill({ row }: { row: InventoryRow }) {
  if (row.stockState === 'out') return <DotPill tone="error">Sold out</DotPill>
  if (row.stockState === 'low') return <DotPill tone="warning">Low</DotPill>
  return <DotPill tone="success">OK</DotPill>
}

/** +/- edits locally; 800ms after the last tap it saves once as an adjustment (logged in history). */
function QuickStepper({ row }: { row: InventoryRow }) {
  const { adjust } = useStockMutations()
  const [value, setValue] = useState(row.stock)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => setValue(row.stock), [row.stock])

  const commit = (next: number) => {
    setValue(next)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      if (next !== row.stock) adjust.mutate({ variantId: row.variantId, mode: 'count', quantity: next, note: 'Quick adjust' }, { onError: () => setValue(row.stock) })
    }, 800)
  }

  return (
    <div className={cn('inline-flex items-center rounded-sm border border-ink-300 bg-surface', adjust.isPending && 'opacity-60')} role="group" aria-label={`Stock for ${row.productName} ${row.color} ${row.size}`}>
      <button type="button" onClick={() => commit(Math.max(0, value - 1))} disabled={value <= 0} className="flex size-11 items-center justify-center disabled:opacity-30" aria-label="One less">
        <Minus className="size-4" />
      </button>
      <span className="w-10 text-center text-sm tabular-nums" aria-live="polite">
        {value}
      </span>
      <button type="button" onClick={() => commit(value + 1)} className="flex size-11 items-center justify-center" aria-label="One more">
        <Plus className="size-4" />
      </button>
    </div>
  )
}

/** Receive (adds) or Count (sets exact). Pick a variant by search unless opened from a row. */
function StockActionModal({ mode, initialRow, onClose }: { mode: 'receive' | 'count'; initialRow?: InventoryRow; onClose: () => void }) {
  const [row, setRow] = useState<InventoryRow | undefined>(initialRow)
  const [search, setSearch] = useState('')
  const { data } = useInventory({ tab: 'all', q: search || undefined, page: 1 })
  const { adjust } = useStockMutations()
  const [qty, setQty] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState<string>()

  const submit = () => {
    if (!row) return setError('Choose a variant')
    const n = Number(qty)
    if (qty === '' || Number.isNaN(n) || (mode === 'receive' && n < 1)) return setError(mode === 'receive' ? 'Enter how many arrived' : 'Enter the number you counted')
    adjust.mutate({ variantId: row.variantId, mode, quantity: n, note: note || undefined }, { onSuccess: onClose })
  }

  return (
    <Modal
      open
      onOpenChange={o => !o && onClose()}
      title={mode === 'receive' ? 'Receive stock' : 'Stock count'}
      description={mode === 'receive' ? 'Adds to what’s on the shelf.' : 'Sets the exact number you counted.'}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button loading={adjust.isPending} onClick={submit}>
            {mode === 'receive' ? 'Add to stock' : 'Save count'}
          </Button>
        </div>
      }
    >
      {row ? (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-sm bg-ivory p-3">
          <span className="min-w-0 text-sm">
            <span className="block truncate font-medium">{row.productName}</span>
            <span className="text-muted-foreground">
              {row.color} / {row.size} · now {row.stock}
            </span>
          </span>
          {!initialRow && (
            <Button size="sm" variant="ghost" onClick={() => setRow(undefined)}>
              Change
            </Button>
          )}
        </div>
      ) : (
        <div className="mb-4">
          <SearchInput value={search} onChange={setSearch} placeholder="Find product, SKU or colour" />
          <ul className="mt-2 max-h-56 overflow-y-auto rounded-sm border border-border">
            {(data?.rows ?? []).slice(0, 12).map(r => (
              <li key={r.variantId}>
                <button className="flex min-h-11 w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-ivory" onClick={() => { setRow(r); setError(undefined) }}>
                  <span className="truncate">
                    {r.productName} · {r.color} / {r.size}
                  </span>
                  <span className="text-muted-foreground">{r.stock}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="space-y-3">
        <InputField label={mode === 'receive' ? 'Quantity received' : 'Counted on shelf'} inputMode="numeric" value={qty} onChange={e => { setQty(e.target.value.replace(/\D/g, '')); setError(undefined) }} error={error} hint={mode === 'receive' && row?.incomingQty ? `${row.incomingQty} expected — this reduces the incoming number` : undefined} />
        <InputField label="Note" optional value={note} onChange={e => setNote(e.target.value)} placeholder={mode === 'receive' ? 'Supplier delivery, invoice #' : 'Monthly count'} />
      </div>
    </Modal>
  )
}

function VariantSheet({ row, onClose, onAction }: { row: InventoryRow | null; onClose: () => void; onAction: (m: 'receive' | 'count') => void }) {
  const { data: history, isLoading } = useStockHistory(row?.variantId ?? null)
  const { incoming } = useStockMutations()
  const [qty, setQty] = useState('')
  const [due, setDue] = useState('')
  useEffect(() => {
    setQty(row?.incomingQty ? String(row.incomingQty) : '')
    setDue(row?.incomingDue ?? '')
  }, [row])

  return (
    <Sheet open={Boolean(row)} onOpenChange={o => !o && onClose()} title={row ? `${row.productName}` : ''} description={row ? `${row.color} / ${row.size} · ${row.sku}` : undefined}>
      {row && (
        <div className="space-y-6">
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" onClick={() => onAction('receive')}>
              Receive
            </Button>
            <Button variant="outline" className="flex-1" onClick={() => onAction('count')}>
              Count
            </Button>
          </div>
          <section>
            <h3 className="mb-2 font-sans text-sm font-semibold">Incoming</h3>
            <div className="grid grid-cols-2 gap-3">
              <InputField label="Quantity" inputMode="numeric" value={qty} onChange={e => setQty(e.target.value.replace(/\D/g, ''))} />
              <InputField label="Due" type="date" value={due} onChange={e => setDue(e.target.value)} />
            </div>
            <Button size="sm" className="mt-3" loading={incoming.isPending} onClick={() => incoming.mutate({ variantId: row.variantId, incomingQty: Number(qty) || 0, incomingDue: due || null })}>
              Save incoming
            </Button>
          </section>
          <section>
            <h3 className="mb-2 font-sans text-sm font-semibold">History</h3>
            {isLoading ? (
              <p className="text-sm text-muted-foreground">Loading…</p>
            ) : !history?.length ? (
              <p className="text-sm text-muted-foreground">No stock changes logged yet.</p>
            ) : (
              <ol className="divide-y divide-border">
                {history.map(h => (
                  <li key={h.id} className="flex items-start justify-between gap-3 py-2 text-sm">
                    <span>
                      {REASON[h.reason]}
                      {h.orderNumber ? ` · #${h.orderNumber}` : ''}
                      {h.note ? ` · ${h.note}` : ''}
                      <span className="block text-xs text-muted-foreground">
                        {formatDateTime(h.at)} · {h.by}
                      </span>
                    </span>
                    <span className={h.change > 0 ? 'font-medium text-success-700' : 'font-medium text-error-700'}>
                      {h.change > 0 ? '+' : ''}
                      {h.change}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      )}
    </Sheet>
  )
}

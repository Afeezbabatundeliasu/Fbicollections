'use client'

import { Copy, Download, Package, SearchX } from 'lucide-react'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState } from '@/components/ui/feedback'
import { downloadCsv, type OrderTab } from '@/features/admin/api'
import { useAdminOrders } from '@/features/admin/use-admin'
import { SITE } from '@/lib/constants'
import { notify } from '@/lib/notify'
import { formatDate, formatNaira } from '@/lib/utils'
import { Avatar, FulfilmentPill, MiniSelect, MobileRow, PageHeader, Pagination, PaymentPill, SearchInput, Table, TableSkeleton, Tabs, Truncate } from '../_components/ui'

const TABS: { value: OrderTab; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'awaiting', label: 'Awaiting payment' },
  { value: 'to_pack', label: 'To pack' },
  { value: 'processing', label: 'Processing' },
  { value: 'shipped', label: 'Shipped' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'cancelled', label: 'Cancelled' },
]
const RANGES = [
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: '90d', label: 'Last 90 days' },
  { value: '365d', label: 'Last 12 months' },
  { value: 'all', label: 'All time' },
]

/** A03 — Orders list. Filters live in the URL so links like ?tab=to_pack work from the dashboard. */
export default function AdminOrdersPage() {
  const router = useRouter()
  const pathname = usePathname()
  const sp = useSearchParams()
  const tab = (TABS.find(t => t.value === sp.get('tab'))?.value ?? 'all') as OrderTab
  const q = sp.get('q') ?? ''
  const range = sp.get('range') ?? '30d'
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

  const query = { tab, q: q || undefined, range: range === 'all' ? undefined : range, page }
  const { data, isLoading, isError, refetch, isFetching } = useAdminOrders(query)
  const filtered = Boolean(q) || tab !== 'all'

  const copyStoreLink = () => {
    void navigator.clipboard?.writeText(SITE.url)
    notify.success('Store link copied')
  }

  return (
    <div className="mx-auto max-w-[1280px]">
      <PageHeader
        title="Orders"
        subtitle={data ? `${data.counts.all.toLocaleString('en-NG')} orders · ${RANGES.find(r => r.value === range)?.label.toLowerCase()}` : ' '}
        actions={
          <Button variant="outline" onClick={() => downloadCsv('/admin/orders/export', query)}>
            <Download /> Export CSV
          </Button>
        }
      />

      <Tabs id="orders" tabs={TABS} value={tab} onChange={v => set({ tab: v === 'all' ? undefined : v })} counts={data?.counts} />

      <div className="my-4 flex flex-col gap-2 sm:flex-row">
        <SearchInput value={q} onChange={v => set({ q: v })} placeholder="Search order #, customer or phone" className="sm:w-80" />
        <MiniSelect label="Date range" value={range} onChange={v => set({ range: v === '30d' ? undefined : v })} options={RANGES} />
      </div>

      {isError ? (
        <ErrorState message="Orders didn't load." onRetry={() => refetch()} />
      ) : isLoading || !data ? (
        <TableSkeleton cols={7} />
      ) : data.orders.length === 0 ? (
        filtered ? (
          <EmptyState icon={SearchX} title="No matching orders" description="Try another tab, date range or search." action={<Button variant="outline" onClick={() => router.replace(pathname)}>Clear filters</Button>} />
        ) : (
          <EmptyState
            icon={Package}
            title="No orders yet"
            description="When customers check out, their orders appear here. Share your store link to get the first one."
            action={
              <Button onClick={copyStoreLink}>
                <Copy /> Copy store link
              </Button>
            }
          />
        )
      ) : (
        <div className={isFetching ? 'opacity-70 transition-opacity' : 'transition-opacity'}>
          <div className="hidden md:block">
            <Table head={['Order', 'Date', 'Customer', 'Items', 'Total', 'Payment', 'Fulfilment']}>
              {data.orders.map(o => (
                <tr key={o.id} className="cursor-pointer hover:bg-ivory" onClick={() => router.push(`/admin/orders/${o.id}`)}>
                  <td className="px-4 py-3 font-medium whitespace-nowrap">
                    <Link href={`/admin/orders/${o.id}`} className="hover:underline" onClick={e => e.stopPropagation()}>
                      #{o.orderNumber}
                    </Link>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">{formatDate(o.createdAt, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</td>
                  <td className="px-4 py-3">
                    <span className="flex items-center gap-3">
                      <Avatar name={o.fullname} size="sm" />
                      <span className="min-w-0">
                        <Truncate>{o.fullname}</Truncate>
                        <Truncate className="text-xs text-muted-foreground">{o.state}</Truncate>
                      </span>
                    </span>
                  </td>
                  <td className="px-4 py-3">{o.itemsCount}</td>
                  <td className="px-4 py-3 font-medium whitespace-nowrap">{formatNaira(o.total)}</td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <PaymentPill status={o.paymentStatus} />
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">{o.paymentStatus === 'paid' && <FulfilmentPill status={o.status} />}</td>
                </tr>
              ))}
            </Table>
          </div>
          <ul className="space-y-2 md:hidden">
            {data.orders.map(o => (
              <li key={o.id}>
                <MobileRow href={`/admin/orders/${o.id}`} className="flex items-start justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">
                      #{o.orderNumber} · {o.fullname}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {formatDate(o.createdAt, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · {o.itemsCount} item{o.itemsCount === 1 ? '' : 's'}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-sm font-medium">{formatNaira(o.total)}</span>
                    {o.paymentStatus === 'paid' ? <FulfilmentPill status={o.status} /> : <PaymentPill status={o.paymentStatus} />}
                  </span>
                </MobileRow>
              </li>
            ))}
          </ul>
          <Pagination page={data.pagination.page} totalPages={data.pagination.totalPages} total={data.pagination.total} label="orders" onChange={p => set({ page: p })} />
        </div>
      )}
    </div>
  )
}

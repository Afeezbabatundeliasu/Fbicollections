'use client'

import { Download, SearchX, Users } from 'lucide-react'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState } from '@/components/ui/feedback'
import { downloadCsv, type CustomerTab } from '@/features/admin/api'
import { useCustomers } from '@/features/admin/use-admin'
import { formatDate, formatNaira } from '@/lib/utils'
import { Avatar, DotPill, MiniSelect, MobileRow, PageHeader, Pagination, SearchInput, Table, TableSkeleton, Tabs, Truncate } from '../_components/ui'

const TABS: { value: CustomerTab; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'repeat', label: 'Repeat' },
  { value: 'new', label: 'New this month' },
  { value: 'subscribed', label: 'Subscribed' },
]
const SORTS = [
  { value: 'spent', label: 'Top spenders' },
  { value: 'recent', label: 'Recent orders' },
  { value: 'joined', label: 'Newest' },
]

/** A04 — Customers list. */
export default function CustomersPage() {
  const router = useRouter()
  const pathname = usePathname()
  const sp = useSearchParams()
  const tab = (TABS.find(t => t.value === sp.get('tab'))?.value ?? 'all') as CustomerTab
  const q = sp.get('q') ?? ''
  const sort = sp.get('sort') ?? 'spent'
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
  const { data, isLoading, isError, refetch, isFetching } = useCustomers({ tab, q: q || undefined, sort, page })

  return (
    <div className="mx-auto max-w-[1280px]">
      <PageHeader
        title="Customers"
        subtitle={data ? `${data.counts.all.toLocaleString('en-NG')} customers with accounts` : ' '}
        actions={
          <Button variant="outline" onClick={() => downloadCsv('/admin/customers/export', { tab })}>
            <Download /> Export CSV
          </Button>
        }
      />
      <Tabs id="customers" tabs={TABS} value={tab} onChange={v => set({ tab: v === 'all' ? undefined : v })} counts={data?.counts} />
      <div className="my-4 flex flex-col gap-2 sm:flex-row">
        <SearchInput value={q} onChange={v => set({ q: v })} placeholder="Search name, email or phone" className="sm:w-80" />
        <MiniSelect label="Sort" value={sort} onChange={v => set({ sort: v === 'spent' ? undefined : v })} options={SORTS} />
      </div>

      {isError ? (
        <ErrorState message="Customers didn't load." onRetry={() => refetch()} />
      ) : isLoading || !data ? (
        <TableSkeleton cols={6} />
      ) : data.customers.length === 0 ? (
        q || tab !== 'all' ? (
          <EmptyState icon={SearchX} title="No matching customers" description="Try another search or tab." />
        ) : (
          <EmptyState icon={Users} title="No customers yet" description="Shoppers appear here once they create an account or check out." />
        )
      ) : (
        <div className={isFetching ? 'opacity-70 transition-opacity' : 'transition-opacity'}>
          <div className="hidden md:block">
            <Table head={['Customer', 'Location', 'Orders', 'Total spent', 'Last order', 'Marketing']}>
              {data.customers.map(c => (
                <tr key={c.id} className="cursor-pointer hover:bg-ivory" onClick={() => router.push(`/admin/customers/${c.id}`)}>
                  <td className="px-4 py-3">
                    <Link href={`/admin/customers/${c.id}`} onClick={e => e.stopPropagation()} className="flex items-center gap-3 hover:underline">
                      <Avatar name={c.fullname} size="sm" />
                      <span className="min-w-0">
                        <Truncate className="font-medium">{c.fullname}</Truncate>
                        <Truncate className="text-xs text-muted-foreground">{c.email}</Truncate>
                      </span>
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    <Truncate className="max-w-[10rem] lg:max-w-[12rem] xl:max-w-[14rem]">{c.location || '—'}</Truncate>
                  </td>
                  <td className="px-4 py-3">{c.ordersCount}</td>
                  <td className="px-4 py-3 font-medium whitespace-nowrap">{formatNaira(c.totalSpent)}</td>
                  <td className="px-4 py-3 text-muted-foreground">{c.lastOrderAt ? formatDate(c.lastOrderAt) : '—'}</td>
                  <td className="px-4 py-3">{c.marketingOptIn ? <DotPill tone="success">Subscribed</DotPill> : <span className="text-xs text-muted-foreground">—</span>}</td>
                </tr>
              ))}
            </Table>
          </div>
          <ul className="space-y-2 md:hidden">
            {data.customers.map(c => (
              <li key={c.id}>
                <MobileRow href={`/admin/customers/${c.id}`} className="flex items-center gap-3">
                  <Avatar name={c.fullname} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{c.fullname}</span>
                    <span className="block text-xs text-muted-foreground">
                      {c.ordersCount} order{c.ordersCount === 1 ? '' : 's'} · {c.location || 'No orders yet'}
                    </span>
                  </span>
                  <span className="text-sm font-medium">{formatNaira(c.totalSpent)}</span>
                </MobileRow>
              </li>
            ))}
          </ul>
          <Pagination page={data.pagination.page} totalPages={data.pagination.totalPages} total={data.pagination.total} label="customers" onChange={p => set({ page: p })} />
        </div>
      )}
    </div>
  )
}

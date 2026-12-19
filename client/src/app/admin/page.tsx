'use client'

import { AlertTriangle, Download, Inbox, PackageCheck, Star } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Stagger, StaggerItem } from '@/components/motion'
import { ProductImage } from '@/components/product-image'
import { Button } from '@/components/ui/button'
import { ErrorState } from '@/components/ui/feedback'
import { Skeleton } from '@/components/ui/skeleton'
import { downloadCsv, type RangeKey } from '@/features/admin/api'
import { useAdminMe, useDashboard } from '@/features/admin/use-admin'
import { formatDate, formatNaira } from '@/lib/utils'
import { Avatar, Card, CardLink, FulfilmentPill, MiniSelect, PageHeader, PaymentPill, StatCard, Table, fmtCompact, Truncate } from './_components/ui'
import { paymentOf } from './orders/_components/order-helpers'

const RANGES: { value: RangeKey; label: string; days: number }[] = [
  { value: '7d', label: 'Last 7 days', days: 7 },
  { value: '30d', label: 'Last 30 days', days: 30 },
  { value: '90d', label: 'Last 90 days', days: 90 },
]

const greeting = () => {
  const h = Number(new Intl.DateTimeFormat('en-NG', { hour: 'numeric', hour12: false, timeZone: 'Africa/Lagos' }).format(new Date()))
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

/** A01 — Dashboard: KPIs vs previous period, revenue bars (today in ink), top products, recent orders, low stock. */
export default function DashboardPage() {
  const [range, setRange] = useState<RangeKey>('30d')
  const { data: me } = useAdminMe()
  const { data, isLoading, isError, refetch, isFetching } = useDashboard(range)
  const days = RANGES.find(r => r.value === range)!.days

  return (
    <div className="mx-auto max-w-[1280px]">
      <PageHeader
        title={`${greeting()}, ${me?.fullname.split(' ')[0] ?? ''}`}
        subtitle={`${formatDate(new Date().toISOString(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} · Lagos`}
        actions={
          <>
            <MiniSelect label="Date range" value={range} onChange={setRange} options={RANGES} />
            <Button variant="outline" onClick={() => downloadCsv('/admin/dashboard/export', { range: `${days}d` })}>
              <Download /> Export
            </Button>
          </>
        }
      />

      {isError ? (
        <ErrorState message="The dashboard didn't load." onRetry={() => refetch()} />
      ) : isLoading || !data ? (
        <DashboardSkeleton />
      ) : (
        <div className={isFetching ? 'opacity-70 transition-opacity' : 'transition-opacity'}>
          <Stagger className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
            <StaggerItem>
              <StatCard label={`Revenue (${days} days)`} value={formatNaira(data.kpis.revenue.value ?? 0)} change={data.kpis.revenue.change} />
            </StaggerItem>
            <StaggerItem>
              <StatCard label="Orders" value={(data.kpis.orders.value ?? 0).toLocaleString('en-NG')} change={data.kpis.orders.change} />
            </StaggerItem>
            <StaggerItem>
              <StatCard label="Avg. order value" value={formatNaira(data.kpis.aov.value ?? 0)} change={data.kpis.aov.change} />
            </StaggerItem>
            <StaggerItem>
              <StatCard
                label="Conversion rate"
                value={data.kpis.conversion.value === null ? '—' : `${data.kpis.conversion.value}%`}
                change={data.kpis.conversion.change}
                changeSuffix=" pts vs last period"
                hint="Starts counting once the store gets visits"
              />
            </StaggerItem>
          </Stagger>

          {(data.ordersToFulfil > 0 || data.pendingReviews > 0) && (
            <div className="mt-4 flex flex-wrap gap-2">
              {data.ordersToFulfil > 0 && (
                <Link href="/admin/orders?tab=to_pack" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-gold-100 px-4 text-sm text-gold-800 hover:bg-gold-200">
                  <PackageCheck className="size-4" aria-hidden /> {data.ordersToFulfil} order{data.ordersToFulfil === 1 ? '' : 's'} to fulfil
                </Link>
              )}
              {data.pendingReviews > 0 && (
                <Link href="/admin/reviews" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-ink-100 px-4 text-sm hover:bg-ink-200">
                  <Star className="size-4" aria-hidden /> {data.pendingReviews} review{data.pendingReviews === 1 ? '' : 's'} waiting
                </Link>
              )}
            </div>
          )}

          <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
            <Card title={`Revenue · last ${days} days`} action={<CardLink href="/admin/orders">View orders</CardLink>}>
              <p className="font-display text-[32px] leading-none">{formatNaira(data.kpis.revenue.value ?? 0)}</p>
              {data.kpis.revenue.change !== null && (
                <p className={data.kpis.revenue.change >= 0 ? 'mt-1 text-xs text-success-700' : 'mt-1 text-xs text-error-700'}>
                  {data.kpis.revenue.change >= 0 ? '+' : ''}
                  {data.kpis.revenue.change}% vs previous {days} days
                </p>
              )}
              <RevenueBars series={data.series} />
            </Card>

            <Card title="Top products" action={<CardLink href="/admin/products">All</CardLink>}>
              {data.topProducts.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">No sales in this period yet.</p>
              ) : (
                <ul className="space-y-3">
                  {data.topProducts.map(p => (
                    <li key={p.productId ?? p.name} className="flex items-center gap-3">
                      <ProductImage src={p.imageUrl} alt="" sizes="44px" ratio="aspect-square" className="size-11 shrink-0 rounded-sm" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{p.name}</p>
                        <p className="text-xs text-muted-foreground">{p.sold} sold</p>
                      </div>
                      <span className="text-sm font-medium">{fmtCompact(p.revenue)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
            <section>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-sans text-base font-semibold">Recent orders</h2>
                <CardLink href="/admin/orders">View all orders</CardLink>
              </div>
              {data.recentOrders.length === 0 ? (
                <Card>
                  <div className="flex flex-col items-center py-8 text-center text-sm text-muted-foreground">
                    <Inbox className="mb-2 size-6" aria-hidden /> Orders will show here as they come in.
                  </div>
                </Card>
              ) : (
                <>
                  <div className="hidden md:block">
                    <Table head={['Order', 'Customer', 'Total', 'Payment', 'Status']}>
                      {data.recentOrders.map(o => (
                        <tr key={o.id} className="hover:bg-ivory">
                          <td className="px-4 py-3 font-medium whitespace-nowrap">
                            <Link href={`/admin/orders/${o.id}`} className="hover:underline">
                              #{o.orderNumber}
                            </Link>
                          </td>
                          <td className="px-4 py-3">
                            <span className="flex items-center gap-3">
                              <Avatar name={o.fullname} size="sm" />
                              <Truncate>{o.fullname}</Truncate>
                            </span>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">{formatNaira(o.total)}</td>
                          <td className="px-4 py-3">
                            <PaymentPill status={paymentOf(o.status)} />
                          </td>
                          <td className="px-4 py-3">
                            <FulfilmentPill status={o.status} />
                          </td>
                        </tr>
                      ))}
                    </Table>
                  </div>
                  <ul className="space-y-2 md:hidden">
                    {data.recentOrders.map(o => (
                      <li key={o.id}>
                        <Link href={`/admin/orders/${o.id}`} className="flex items-center justify-between gap-3 rounded-md border border-border bg-surface p-4">
                          <span>
                            <span className="block text-sm font-medium">#{o.orderNumber}</span>
                            <span className="block text-xs text-muted-foreground">
                              {o.fullname} · {o.itemsCount} item{o.itemsCount === 1 ? '' : 's'}
                            </span>
                          </span>
                          <span className="text-right">
                            <span className="block text-sm font-medium">{formatNaira(o.total)}</span>
                            <FulfilmentPill status={o.status} />
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </section>

            <Card title="Low-stock alerts" action={<CardLink href="/admin/inventory?tab=low">Inventory</CardLink>}>
              {data.lowStock.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">Everything is well stocked.</p>
              ) : (
                <ul className="space-y-3">
                  {data.lowStock.map(l => (
                    <li key={l.variantId} className="flex items-start gap-3">
                      <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning-700" aria-hidden />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{l.productName}</p>
                        <p className="text-xs text-muted-foreground">
                          {l.color} / {l.size}
                        </p>
                      </div>
                      <span className={l.stock === 0 ? 'text-sm text-error-700' : 'text-sm text-warning-700'}>{l.stock === 0 ? 'Sold out' : `${l.stock} left`}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </div>
      )}
    </div>
  )
}

function RevenueBars({ series }: { series: { date: string; revenue: number }[] }) {
  const today = series.at(-1)
  return (
    <div className="mt-6 h-[220px] lg:h-[260px]" role="img" aria-label={`Daily revenue chart. Today ${formatNaira(today?.revenue ?? 0)}.`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={series} margin={{ top: 8, right: 0, bottom: 0, left: 0 }}>
          <XAxis
            dataKey="date"
            tickLine={false}
            axisLine={false}
            interval="preserveStartEnd"
            ticks={[series[0]?.date, today?.date].filter(Boolean) as string[]}
            tickFormatter={(d: string) => (d === today?.date ? `Today ${fmtCompact(today.revenue)}` : formatDate(`${d}T12:00:00Z`, { day: 'numeric', month: 'short' }))}
            tick={{ fontSize: 11, fill: '#6B6359' }}
          />
          <YAxis tickLine={false} axisLine={false} width={48} tickFormatter={(v: number) => fmtCompact(v)} tick={{ fontSize: 11, fill: '#6B6359' }} />
          <Tooltip
            cursor={{ fill: '#EEE9E1' }}
            formatter={v => [formatNaira(Number(v)), 'Revenue']}
            labelFormatter={d => formatDate(`${String(d)}T12:00:00Z`, { weekday: 'short', day: 'numeric', month: 'short' })}
            contentStyle={{ borderRadius: 8, border: '1px solid #DDD6CB', fontSize: 13 }}
          />
          <Bar dataKey="revenue" radius={[2, 2, 0, 0]} maxBarSize={28}>
            {series.map((p, i) => (
              <Cell key={p.date} fill={i === series.length - 1 ? '#16130F' : '#BC9E62'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

function DashboardSkeleton() {
  return (
    <div aria-busy aria-label="Loading dashboard">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-[120px] rounded-md" />
        ))}
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Skeleton className="h-[360px] rounded-md" />
        <Skeleton className="h-[360px] rounded-md" />
      </div>
    </div>
  )
}

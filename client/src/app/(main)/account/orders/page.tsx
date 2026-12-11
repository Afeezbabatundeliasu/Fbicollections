'use client'

import { ChevronRight, Package } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { OrderStatusPill } from '@/components/order-parts'
import { ProductImage } from '@/components/product-image'
import { Button, buttonVariants } from '@/components/ui/button'
import { EmptyState, ErrorState } from '@/components/ui/feedback'
import { useCart } from '@/features/cart/cart-store'
import { Skeleton } from '@/components/ui/skeleton'
import { useMyOrders } from '@/features/orders/use-orders'
import { cn, formatDate, formatNaira, pluralize } from '@/lib/utils'

const TABS = [
  { key: 'all', label: 'All', match: () => true },
  { key: 'progress', label: 'In progress', match: (st: string) => ['pending', 'paid', 'processing', 'shipped'].includes(st) },
  { key: 'delivered', label: 'Delivered', match: (st: string) => st === 'delivered' },
  { key: 'cancelled', label: 'Cancelled', match: (st: string) => ['cancelled', 'refunded', 'refund_pending', 'failed'].includes(st) },
] as const

/** Figma 11 — Your orders: status tabs, Track / Buy again / View details. */
export default function OrdersPage() {
  const { data, isLoading, isError, refetch } = useMyOrders()
  const [tab, setTab] = useState<(typeof TABS)[number]['key']>('all')
  const { add, setOpen } = useCart()

  if (isLoading) {
    return (
      <div className="flex flex-col gap-4" aria-busy>
        {[1, 2, 3].map(i => (
          <Skeleton key={i} className="h-28 w-full" />
        ))}
      </div>
    )
  }
  if (isError) return <ErrorState message="We couldn't load your orders." onRetry={() => refetch()} />
  if (!data?.length) return <EmptyState icon={Package} title="No orders yet" description="When you place an order, you'll be able to track it here." action={{ label: 'Start shopping', href: '/shop' }} />

  const list = data.filter(o => TABS.find(t => t.key === tab)!.match(o.status))
  const buyAgain = (order: (typeof data)[number]) => {
    order.items.forEach(i =>
      i.variantId && add({ variantId: i.variantId, productId: i.productId ?? '', slug: i.slug, name: i.name, size: i.size, color: i.color, imageUrl: i.imageUrl, unitPrice: i.unitPrice, quantity: i.quantity, maxQuantity: 10 })
    )
    setOpen(true) // the cart re-checks live stock and prices
  }

  return (
    <section aria-labelledby="orders-title">
      <h2 id="orders-title" className="text-2xl">
        Your orders
      </h2>
      <p className="text-sm text-muted-foreground">{pluralize(data.length, 'order')}</p>
      <div role="tablist" className="no-scrollbar mt-4 flex gap-1 overflow-x-auto border-b border-border">
        {TABS.map(t => {
          const count = data.filter(o => t.match(o.status)).length
          return (
            <button key={t.key} role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)} className={cn('min-h-11 shrink-0 border-b-2 px-3 text-sm', tab === t.key ? 'border-ink-900 font-medium' : 'border-transparent text-muted-foreground')}>
              {t.label} ({count})
            </button>
          )
        })}
      </div>
      {list.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">No orders here.</p>}
      <ul className="mt-4 flex flex-col gap-3">
        {list.map(order => {
          const count = order.items.reduce((s, i) => s + i.quantity, 0)
          return (
            <li key={order.id}>
              <div className="flex flex-wrap items-center gap-4 rounded-sm bg-surface p-4 shadow-sm">
                <div className="flex -space-x-4">
                  {order.items.slice(0, 3).map(item => (
                    <div key={item.id} className="w-12 overflow-hidden rounded-sm border-2 border-surface">
                      <ProductImage src={item.imageUrl} alt="" sizes="48px" />
                    </div>
                  ))}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium">{order.orderNumber}</p>
                    <OrderStatusPill status={order.status} />
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {formatDate(order.createdAt)} · {pluralize(count, 'item')} · {formatNaira(order.total)}
                  </p>
                </div>
                <div className="flex w-full gap-2 sm:w-auto">
                  {['shipped', 'processing', 'paid'].includes(order.status) ? (
                    <Link href={`/account/orders/${order.orderNumber}`} className={buttonVariants({ size: 'sm', className: 'flex-1 sm:flex-none' })}>
                      Track
                    </Link>
                  ) : order.status === 'delivered' ? (
                    <Button size="sm" variant="outline" className="flex-1 sm:flex-none" onClick={() => buyAgain(order)}>
                      Buy again
                    </Button>
                  ) : null}
                  <Link href={`/account/orders/${order.orderNumber}`} className={buttonVariants({ size: 'sm', variant: 'outline', className: 'flex-1 sm:flex-none' })}>
                    View details <ChevronRight aria-hidden />
                  </Link>
                </div>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

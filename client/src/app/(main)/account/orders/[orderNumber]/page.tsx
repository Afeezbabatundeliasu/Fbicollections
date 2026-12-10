'use client'

import { ExternalLink, MessageCircle, PackageX } from 'lucide-react'
import Link from 'next/link'
import { use } from 'react'
import { BackLink } from '@/components/back-link'
import { OrderItemsList, OrderStatusPill, OrderTimeline, ShippingAddressBlock } from '@/components/order-parts'
import { OrderTotals } from '@/components/order-summary'
import { buttonVariants } from '@/components/ui/button'
import { EmptyState, ErrorState } from '@/components/ui/feedback'
import { Skeleton } from '@/components/ui/skeleton'
import { useMyOrder } from '@/features/orders/use-orders'
import { ApiError } from '@/lib/api'
import { courierTrackingUrl, SITE } from '@/lib/constants'
import { formatDate } from '@/lib/utils'
import { ReturnRequest } from './return-request'

export default function OrderDetailPage({ params }: { params: Promise<{ orderNumber: string }> }) {
  const { orderNumber } = use(params)
  const { data: order, isLoading, isError, error, refetch } = useMyOrder(orderNumber)

  if (isLoading) return <Skeleton className="h-96 w-full" />
  if (isError) {
    if (error instanceof ApiError && error.status === 404) {
      return <EmptyState icon={PackageX} title="Order not found" description="It may belong to a different account." action={{ label: 'All orders', href: '/account/orders' }} />
    }
    return <ErrorState message="We couldn't load this order." onRetry={() => refetch()} />
  }
  if (!order) return null

  return (
    <div>
      <BackLink href="/account/orders" label="All orders" />
      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-3xl">{order.orderNumber}</h2>
          <p className="text-sm text-muted-foreground">Placed {formatDate(order.createdAt)}</p>
        </div>
        <OrderStatusPill status={order.status} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="rounded-sm bg-surface p-6 shadow-sm" aria-label="Tracking">
          <h3 className="text-overline font-sans text-muted-foreground">Tracking</h3>
          <div className="mt-4">
            <OrderTimeline order={order} />
          </div>
          {order.trackingNumber && (
            <a href={courierTrackingUrl(order.trackingNumber)} target="_blank" rel="noreferrer" className={buttonVariants({ variant: 'outline', block: true, className: 'mt-6' })}>
              <ExternalLink /> Open {order.courier ?? 'courier'} tracking · {order.trackingNumber}
            </a>
          )}
        </section>
        <section className="rounded-sm bg-surface p-6 shadow-sm" aria-label="Delivery address">
          <h3 className="text-overline font-sans text-muted-foreground">Delivering to</h3>
          <div className="mt-4">
            <ShippingAddressBlock order={order} />
          </div>
        </section>
      </div>

      <section className="mt-6 rounded-sm bg-surface p-6 shadow-sm" aria-label="Items">
        <OrderItemsList order={order} />
        <OrderTotals className="mt-4 border-t border-border pt-4" subtotal={order.subtotal} discount={order.discount} discountCode={order.discountCode} deliveryFee={order.deliveryFee} total={order.total} />
      </section>

      <section className="mt-6 flex flex-col gap-3 rounded-sm bg-surface p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between" aria-label="Help with this order">
        <div>
          <p className="font-medium">Problem with this order?</p>
          <p className="text-sm text-muted-foreground">We reply on WhatsApp within an hour, 9am–7pm.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {SITE.returnsEnabled && <ReturnRequest order={order} />}
          <a href={`https://wa.me/${SITE.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(`Hi FBI, I need help with order ${order.orderNumber}`)}`} target="_blank" rel="noreferrer" className={buttonVariants({ variant: 'outline' })}>
            <MessageCircle /> Chat on WhatsApp
          </a>
        </div>
      </section>

      {order.status === 'delivered' && (
        <div className="mt-6 flex flex-wrap gap-3">
          {order.items.map(i => (
            <Link key={i.id} href={`/products/${i.slug}#reviews`} className={buttonVariants({ variant: 'outline', size: 'sm' })}>
              Review {i.name}
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}

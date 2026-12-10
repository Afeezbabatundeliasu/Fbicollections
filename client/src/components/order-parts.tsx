import { Check } from 'lucide-react'
import Link from 'next/link'
import { ProductImage } from '@/components/product-image'
import { Badge } from '@/components/ui/badge'
import type { Order } from '@/features/orders/types'
import { ORDER_STATUS, TRACKING_STEPS, type OrderStatus } from '@/lib/constants'
import { cn, formatDateTime, formatNaira } from '@/lib/utils'
import { addressLines } from '@/features/orders/address'

export function OrderStatusPill({ status }: { status: OrderStatus }) {
  const s = ORDER_STATUS[status]
  return (
    <Badge tone={s.tone} shape="pill">
      {s.label}
    </Badge>
  )
}

/** Paid → Preparing → Shipped → Delivered, with timestamps from order events. */
export function OrderTimeline({ order }: { order: Order }) {
  if (['cancelled', 'failed', 'refunded', 'refund_pending'].includes(order.status)) {
    const last = order.events.at(-1)
    return (
      <div className="rounded-sm bg-ink-100 p-4 text-sm">
        <p className="font-medium">{ORDER_STATUS[order.status].label}</p>
        {last?.note && <p className="mt-1 text-muted-foreground">{last.note}</p>}
      </div>
    )
  }
  const reachedIndex = TRACKING_STEPS.findLastIndex(step => order.events.some(e => e.status === step.status) || order.status === step.status)
  return (
    <ol className="flex flex-col">
      {TRACKING_STEPS.map((step, i) => {
        const done = i <= reachedIndex
        const event = order.events.findLast(e => e.status === step.status)
        return (
          <li key={step.status} className="relative flex gap-4 pb-6 last:pb-0">
            {i < TRACKING_STEPS.length - 1 && (
              <span aria-hidden className={cn('absolute top-8 left-[15px] h-[calc(100%-32px)] w-0.5', i < reachedIndex ? 'bg-ink-900' : 'bg-ink-200')} />
            )}
            <span
              className={cn(
                'flex size-8 shrink-0 items-center justify-center rounded-full border-2',
                done ? 'border-ink-900 bg-ink-900 text-white' : 'border-ink-200 bg-surface text-ink-300'
              )}
            >
              {done ? <Check className="size-4" aria-hidden /> : <span className="size-2 rounded-full bg-ink-200" />}
            </span>
            <div className="pt-1">
              <p className={cn('text-sm font-medium', !done && 'text-muted-foreground')}>
                {step.label}
                <span className="sr-only">{done ? ' (complete)' : ' (upcoming)'}</span>
              </p>
              {event && <p className="text-xs text-muted-foreground">{formatDateTime(event.createdAt)}</p>}
              {step.status === 'shipped' && done && order.trackingNumber && (
                <p className="mt-1 text-sm">
                  {order.courier ?? 'Courier'} · Tracking <span className="font-medium">{order.trackingNumber}</span>
                </p>
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

export function OrderItemsList({ order }: { order: Order }) {
  return (
    <ul className="divide-y divide-border">
      {order.items.map(item => (
        <li key={item.id} className="flex gap-4 py-4">
          <Link href={`/products/${item.slug}`} className="w-16 shrink-0">
            <ProductImage src={item.imageUrl} alt={item.name} sizes="64px" className="rounded-sm" />
          </Link>
          <div className="flex flex-1 justify-between gap-2 text-sm">
            <div>
              <p className="font-medium">{item.name}</p>
              <p className="text-muted-foreground">
                {item.color} · {item.size} · Qty {item.quantity}
              </p>
            </div>
            <p className="tabular-nums">{formatNaira(item.unitPrice * item.quantity)}</p>
          </div>
        </li>
      ))}
    </ul>
  )
}

export function ShippingAddressBlock({ order }: { order: Order }) {
  const a = order.shippingAddress
  return (
    <address className="text-sm not-italic">
      <p className="font-medium">{order.fullname}</p>
      {addressLines(a).map(line => (
        <p key={line}>{line}</p>
      ))}
      <p className="mt-1 text-muted-foreground">{order.phone}</p>
    </address>
  )
}

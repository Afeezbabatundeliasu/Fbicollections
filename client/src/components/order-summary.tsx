import type { DeliveryQuote } from '@/features/cart/api'
import { cn, formatNaira } from '@/lib/utils'

/** Totals block shared by cart, checkout, confirmation and order detail. */
const METHOD = { standard: 'Standard', express: 'Express', pickup: 'Pickup' } as const

export function OrderTotals({
  subtotal,
  delivery,
  deliveryFee,
  discount,
  discountCode,
  total,
  className,
}: {
  subtotal: number
  delivery?: DeliveryQuote | null
  deliveryFee?: number
  /** Naira off the items */
  discount?: number
  discountCode?: string | null
  total?: number
  className?: string
}) {
  const fee = delivery?.fee ?? deliveryFee
  const grand = total ?? subtotal - (discount ?? 0) + (fee ?? 0)
  return (
    <dl className={cn('flex flex-col gap-3 text-sm', className)}>
      <div className="flex justify-between">
        <dt className="text-muted-foreground">Subtotal</dt>
        <dd className="tabular-nums">{formatNaira(subtotal)}</dd>
      </div>
      {discount !== undefined && discount > 0 && (
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Discount{discountCode ? ` (${discountCode})` : ''}</dt>
          <dd className="text-success-700 tabular-nums">−{formatNaira(discount)}</dd>
        </div>
      )}
      <div className="flex justify-between">
        <dt className="text-muted-foreground">Delivery{delivery ? ` to ${delivery.state}` : ''}</dt>
        <dd className="tabular-nums">
          {fee === undefined ? 'Calculated at checkout' : fee === 0 ? 'Free' : formatNaira(fee)}
          {delivery?.method && fee !== undefined && <span className="text-muted-foreground"> · {METHOD[delivery.method]}</span>}
        </dd>
      </div>
      {delivery && <p className="-mt-1 text-xs text-muted-foreground">Arrives in {delivery.etaLabel}</p>}
      <div className="flex justify-between border-t border-border pt-3 text-base font-medium">
        <dt>Total</dt>
        <dd className="font-display text-2xl tabular-nums">{formatNaira(grand)}</dd>
      </div>
    </dl>
  )
}

/** Visa · Mastercard · Verve · Bank transfer chips (Figma). */
export function PaymentBadges({ className }: { className?: string }) {
  return (
    <ul className={cn('flex flex-wrap items-center gap-1.5', className)} aria-label="Payment methods">
      {['Visa', 'Mastercard', 'Verve', 'Bank transfer'].map(p => (
        <li key={p} className="rounded-sm border border-border bg-white px-2 py-0.5 text-[11px] font-medium">
          {p}
        </li>
      ))}
    </ul>
  )
}

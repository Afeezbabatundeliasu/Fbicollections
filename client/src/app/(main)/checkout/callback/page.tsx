'use client'

import { Clock, Truck, XCircle } from 'lucide-react'
import { motion } from 'motion/react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Suspense, useEffect } from 'react'
import { CheckoutSteps } from '@/components/checkout-steps'
import { Spinner } from '@/components/ui/spinner'
import { EASE, Reveal } from '@/components/motion'
import { OrderItemsList } from '@/components/order-parts'
import { OrderTotals } from '@/components/order-summary'
import { buttonVariants } from '@/components/ui/button'
import { ErrorState } from '@/components/ui/feedback'
import { useCurrentUser } from '@/features/auth/use-auth'
import { useCart } from '@/features/cart/cart-store'
import { useOrderByReference } from '@/features/orders/use-orders'
import { track } from '@/lib/tracking'
import { formatNaira } from '@/lib/utils'
import { addressOneLine } from '@/features/orders/address'

/**
 * Paystack returns here (popup onSuccess or hosted-page redirect with
 * ?reference= / ?trxref=). We poll until the server has verified the payment
 * with Paystack, then show the confirmation and clear the cart.
 */
function CallbackContent() {
  const params = useSearchParams()
  const reference = params.get('reference') ?? params.get('trxref')
  const { data: order, isError, refetch, isFetching } = useOrderByReference(reference)
  const { clear } = useCart()
  const { isAuthenticated } = useCurrentUser()

  const paid = order && ['paid', 'processing', 'shipped', 'delivered'].includes(order.status)

  useEffect(() => {
    if (paid) clear()
  }, [paid, clear])

  // Ad pixels: Purchase, once per order on this device (a refresh won't count it twice).
  // Same event ID as the server's event, so each platform keeps one.
  useEffect(() => {
    if (!paid || !order) return
    const key = `fbi-purchase-tracked-${order.orderNumber}`
    try {
      if (localStorage.getItem(key)) return
      localStorage.setItem(key, '1')
    } catch {
      /* storage blocked: platforms still de-duplicate by event ID */
    }
    track('Purchase', {
      orderNumber: order.orderNumber,
      value: order.total,
      items: order.items.map(i => ({ id: i.productId ?? i.slug, name: i.name, price: i.unitPrice, quantity: i.quantity })),
    })
  }, [paid, order])

  if (!reference) {
    return <ErrorState title="Missing payment reference" message="We couldn't tell which payment to check. If you were charged, your confirmation email has your order number." />
  }
  if (isError) {
    return <ErrorState title="We couldn't check your payment" message="If you were charged, don't pay again. Your order will confirm automatically and we'll email you." onRetry={() => refetch()} />
  }

  if (!order || order.status === 'pending') {
    const slow = order && !isFetching
    return (
      <div className="mx-auto flex max-w-md flex-col items-center px-4 py-24 text-center" role="status" aria-live="polite">
        {slow ? <Clock className="size-10 text-gold-700" aria-hidden /> : <Spinner size="lg" label="Confirming your payment" />}
        <h1 className="mt-6 text-3xl">{slow ? 'Still confirming your payment' : 'Confirming your payment…'}</h1>
        <p className="mt-2 text-muted-foreground">
          {slow
            ? 'Bank transfers can take a few minutes. You can leave this page; we will email you as soon as it lands. Please don’t pay twice.'
            : 'This usually takes a few seconds. Please keep this page open.'}
        </p>
        {slow && (
          <button type="button" onClick={() => refetch()} className={buttonVariants({ variant: 'outline', className: 'mt-8' })}>
            Check again
          </button>
        )}
      </div>
    )
  }

  if (!paid) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center px-4 py-24 text-center" role="alert">
        <XCircle className="size-12 text-error-700" aria-hidden />
        <h1 className="mt-6 text-3xl">{order.status === 'failed' ? 'Payment not completed' : 'We had to cancel this order'}</h1>
        <p className="mt-2 text-muted-foreground">
          {order.events.at(-1)?.note ?? 'No money was taken for items you won’t receive. Your cart is still saved.'}
        </p>
        <Link href="/cart" className={buttonVariants({ className: 'mt-8' })}>
          Back to cart
        </Link>
      </div>
    )
  }

  const METHOD = { standard: 'Standard', express: 'Express same-day', pickup: 'Pick up in store' } as const
  const channel = order.paymentChannel === 'bank_transfer' ? 'Bank transfer' : order.paymentChannel === 'card' ? 'Card' : order.paymentChannel ? order.paymentChannel.replace('_', ' ') : 'Paystack'
  const a = order.shippingAddress

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 lg:px-8">
      <div className="flex justify-center">
        <CheckoutSteps current={3} />
      </div>
      <div className="mt-8 text-center">
        <SuccessCheck />
        <h1 className="mt-4 text-[32px] md:text-[40px]">Thank you, {order.fullname.split(' ')[0]}!</h1>
        <p className="mt-2 text-muted-foreground">
          Order <span className="font-medium text-foreground">#{order.orderNumber}</span> is confirmed. We&apos;ve emailed your receipt to {order.email} and will let you know when it ships.
        </p>
      </div>

      <Reveal delay={0.4} className="mt-8 overflow-hidden rounded-md border border-border bg-surface">
        <dl className="divide-y divide-border text-sm">
          {[
            ['Delivery to', `${order.fullname}, ${addressOneLine(a)}`],
            ['Delivery', `${METHOD[order.deliveryMethod ?? 'standard']}${order.deliveryFee ? ` · ${formatNaira(order.deliveryFee)}` : ' · Free'}`],
            ['Payment', `${channel} · ${formatNaira(order.total)} · Paid`],
          ].map(([label, value]) => (
            <div key={label} className="grid grid-cols-[110px_1fr] gap-3 px-4 py-3 sm:grid-cols-[140px_1fr]">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="font-medium">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="border-t border-border px-4 py-4">
          <OrderItemsList order={order} />
          <OrderTotals className="mt-4 border-t border-border pt-4" subtotal={order.subtotal} discount={order.discount} discountCode={order.discountCode} deliveryFee={order.deliveryFee} total={order.total} />
        </div>
      </Reveal>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <Link href={isAuthenticated ? `/account/orders/${order.orderNumber}` : `/track-order?order=${order.orderNumber}`} className={buttonVariants({ block: true })}>
          <Truck /> Track your order
        </Link>
        <Link href="/shop" className={buttonVariants({ variant: 'outline', block: true })}>
          Continue shopping
        </Link>
      </div>
      {!isAuthenticated && (
        <div className="mt-6 flex flex-col gap-3 rounded-md bg-gold-50 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-medium">Save your details for next time</p>
            <p className="mt-1 text-sm text-muted-foreground">Set a password to track this order, save addresses and check out in one tap.</p>
          </div>
          <Link href={`/auth/register?email=${encodeURIComponent(order.email)}`} className={buttonVariants({ variant: 'outline', className: 'shrink-0' })}>
            Create account
          </Link>
        </div>
      )}
    </div>
  )
}

/** Circle draws, then the tick — a small moment of delight on the success state. */
function SuccessCheck() {
  return (
    <svg viewBox="0 0 56 56" className="mx-auto size-16 text-success-700" aria-hidden>
      <motion.circle
        cx="28"
        cy="28"
        r="25"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        initial={{ pathLength: 0, rotate: -90 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.6, ease: EASE }}
        style={{ originX: '50%', originY: '50%' }}
      />
      <motion.path
        d="M17 29l7 7 15-16"
        fill="none"
        stroke="currentColor"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.4, ease: EASE, delay: 0.5 }}
      />
    </svg>
  )
}

export default function CheckoutCallbackPage() {
  return (
    <Suspense>
      <CallbackContent />
    </Suspense>
  )
}

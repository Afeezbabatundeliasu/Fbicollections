'use client'

import { Lock, ShoppingBag } from 'lucide-react'
import { AnimatePresence } from 'motion/react'
import Link from 'next/link'
import { CartLineItem } from '@/components/cart-line-item'
import { PaymentBadges } from '@/components/order-summary'
import { buttonVariants } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/feedback'
import { Sheet } from '@/components/ui/sheet'
import { useCart } from '@/features/cart/cart-store'
import { useCartQuote } from '@/features/cart/use-cart-quote'
import { formatNaira, pluralize } from '@/lib/utils'

/** Mini cart: opens after "Add to cart" and from the header/tab-bar cart icon. */
export function BagDrawer() {
  const { lines, open, setOpen, itemCount, displaySubtotal } = useCart()
  const { data: quote } = useCartQuote({ state: 'Lagos' })
  const quoteById = new Map((quote?.lines ?? []).map(l => [l.variantId, l] as const))
  const subtotal = quote?.subtotal ?? displaySubtotal

  return (
    <Sheet
      open={open}
      onOpenChange={setOpen}
      title="Your cart"
      description={lines.length ? pluralize(itemCount, 'item') : undefined}
      footer={
        lines.length > 0 && (
          <div className="flex flex-col gap-3">
            <div className="flex justify-between text-base font-medium">
              <span>Subtotal</span>
              <span className="tabular-nums">{formatNaira(subtotal)}</span>
            </div>
            <p className="text-xs text-muted-foreground">Delivery is calculated by state at checkout.</p>
            <Link href="/checkout" onClick={() => setOpen(false)} className={buttonVariants({ block: true })}>
              <Lock /> Checkout · {formatNaira(subtotal)}
            </Link>
            <Link href="/cart" onClick={() => setOpen(false)} className={buttonVariants({ variant: 'outline', block: true })}>
              View cart
            </Link>
            <PaymentBadges />
          </div>
        )
      }
    >
      {lines.length === 0 ? (
        <EmptyState
          icon={ShoppingBag}
          title="Your cart is empty"
          description="Pieces you add will wait here for you."
          action={
            <Link href="/shop" onClick={() => setOpen(false)} className={buttonVariants()}>
              Start shopping
            </Link>
          }
          className="py-8"
        />
      ) : (
        <>
        <div className="mb-3">
        </div>
        <ul className="divide-y divide-border">
          <AnimatePresence initial={false}>
            {lines.map(line => (
              <CartLineItem key={line.variantId} line={line} quote={quoteById.get(line.variantId)} compact />
            ))}
          </AnimatePresence>
        </ul>
        </>
      )}
    </Sheet>
  )
}

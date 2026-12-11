'use client'

import { Info, Lock, ShoppingBag } from 'lucide-react'
import { AnimatePresence } from 'motion/react'
import Link from 'next/link'
import { BackLink } from '@/components/back-link'
import { CartLineItem } from '@/components/cart-line-item'
import { OrderTotals, PaymentBadges } from '@/components/order-summary'
import { ProductCard, ProductGrid } from '@/components/product-card'
import { PromoCode } from '@/components/promo-code'
import { buttonVariants } from '@/components/ui/button'
import { Alert, EmptyState } from '@/components/ui/feedback'
import { Skeleton } from '@/components/ui/skeleton'
import { useCart } from '@/features/cart/cart-store'
import { useCartQuote } from '@/features/cart/use-cart-quote'
import { useProducts, useRelatedProducts } from '@/features/products/use-products'
import { useOnlineStatus } from '@/hooks/use-online-status'
import { cn, formatNaira, pluralize } from '@/lib/utils'

export default function CartPage() {
  const { lines, hydrated, itemCount, displaySubtotal } = useCart()
  const quote = useCartQuote({ state: 'Lagos' }) // estimate; the real state is chosen at checkout
  const online = useOnlineStatus()
  const quoteById = new Map((quote.data?.lines ?? []).map(l => [l.variantId, l] as const))
  const blocked = quote.data?.lines.some(l => l.issue === 'unavailable' || l.issue === 'out_of_stock')

  if (!hydrated) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8" aria-busy>
        <Skeleton className="h-10 w-40" />
        <Skeleton className="mt-8 h-32 w-full" />
        <Skeleton className="mt-4 h-32 w-full" />
      </div>
    )
  }

  if (lines.length === 0) {
    return (
      <div className="mx-auto max-w-7xl px-4 pb-8 lg:px-8">
        <EmptyState icon={ShoppingBag} title="Your cart is empty" description="Pieces you add will wait here. Start with what's new — fresh drops every week." action={{ label: 'Shop new arrivals', href: '/shop?category=new-in' }} />
        <SuggestedRail eyebrow="Trending now" title="You might like" />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 pb-40 md:pb-8 lg:px-8">
      <BackLink href="/shop" label="Continue shopping" />
      <h1 className="mt-2 text-4xl">Your cart</h1>
      <p className="mt-1 text-muted-foreground">{pluralize(itemCount, 'item')}</p>

      <div className="mt-6 grid gap-10 md:grid-cols-[1fr_340px]">
        <section aria-label="Items">
          {quote.isError && (
            <Alert tone="warning" className="mb-4">
              We couldn&apos;t check the latest prices and stock. Showing your saved cart; we&apos;ll confirm everything at checkout.
            </Alert>
          )}
          {quote.data?.hasIssues && (
            <Alert tone="warning" className="mb-4" title="Some items changed">
              Stock moved since you added these. Check the notes below.
            </Alert>
          )}
          <ul className="divide-y divide-border border-y border-border">
            <AnimatePresence initial={false}>
              {lines.map(line => (
                <CartLineItem key={line.variantId} line={line} quote={quoteById.get(line.variantId)} />
              ))}
            </AnimatePresence>
          </ul>
        </section>

        <aside aria-label="Order summary" className="md:sticky md:top-28 md:self-start">
          <div className="rounded-sm bg-surface p-6 shadow-sm">
            <h2 className="text-xl">Summary</h2>
            <div className="mt-4">
              <PromoCode quote={quote.data} loading={quote.isFetching} />
            </div>
            <OrderTotals className="mt-4" subtotal={quote.data?.subtotal ?? displaySubtotal} discount={quote.data?.discount?.amount} discountCode={quote.data?.discount?.code} total={quote.data ? quote.data.subtotal - (quote.data.discount?.amount ?? 0) : undefined} />
            <p className="mt-2 text-xs text-muted-foreground">Delivery is calculated by state at checkout.</p>
            <div className="mt-3">
            </div>
            <Link
              href="/checkout"
              aria-disabled={blocked || !online}
              className={cn(buttonVariants({ block: true }), 'mt-6 max-md:hidden', (blocked || !online) && 'pointer-events-none bg-ink-200 text-ink-500')}
            >
              <Lock /> Checkout securely
            </Link>
            {blocked && <p className="mt-2 text-sm text-error-700">Remove sold-out items to continue.</p>}
            <PaymentBadges className="mt-4" />
          </div>
          <p className="mt-3 flex items-start gap-2 rounded-sm bg-info-50 p-3 text-xs text-info-700">
            <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden /> Need it today? Choose Express same-day delivery at checkout (Lagos, order before 12 noon).
          </p>
        </aside>
      </div>

      <SuggestedRail eyebrow="Pairs well with" title="Complete the look" category={lines[0] ? quoteById.get(lines[0].variantId)?.slug : undefined} />

      {/* Mobile sticky checkout bar */}
      <div className="pb-safe fixed inset-x-0 bottom-16 z-30 border-t border-border bg-surface px-4 py-3 md:hidden">
        <Link
          href="/checkout"
          aria-disabled={blocked || !online}
          className={cn(buttonVariants({ block: true }), (blocked || !online) && 'pointer-events-none bg-ink-200 text-ink-500')}
        >
          <Lock /> Checkout securely · {formatNaira(quote.data ? quote.data.subtotal - (quote.data.discount?.amount ?? 0) : displaySubtotal)}
        </Link>
      </div>
    </div>
  )
}

/** "Complete the look" (related to the first cart item) or "You might like" (best sellers) — hidden if empty. */
function SuggestedRail({ eyebrow, title, category }: { eyebrow: string; title: string; category?: string }) {
  const related = useRelatedProducts(category ?? '')
  const popular = useProducts({ sort: 'popular', limit: 4, inStock: true }, !category)
  const products = (category ? related.data : popular.data?.products)?.slice(0, 4) ?? []
  if (!products.length) return null
  return (
    <section className="mt-16" aria-label={title}>
      <div className="flex items-end justify-between">
        <div>
          <p className="text-overline text-brand-text">{eyebrow}</p>
          <h2 className="mt-2 text-[28px]">{title}</h2>
        </div>
        <Link href="/shop" className="flex min-h-11 items-center text-sm hover:text-brand-text">
          View all →
        </Link>
      </div>
      <ProductGrid className="mt-6">
        {products.map((p, i) => (
          <ProductCard key={p.id} product={p} index={i} />
        ))}
      </ProductGrid>
    </section>
  )
}

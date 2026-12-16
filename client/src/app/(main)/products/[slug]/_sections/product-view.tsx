'use client'

import { Check, Heart, Minus, PackageX, Plus, Ruler, ShieldCheck, ShoppingBag, Truck } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import Link from 'next/link'
import { useEffect, useMemo, useRef, useState } from 'react'
import { BackLink } from '@/components/back-link'
import { SizeDisplayToggle } from '@/components/size-display-toggle'
import { EASE, Reveal } from '@/components/motion'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ColorSwatch, Price, RatingStars, SizeChip } from '@/components/ui/commerce'
import { EmptyState, ErrorState } from '@/components/ui/feedback'
import { Skeleton, SkeletonText } from '@/components/ui/skeleton'
import { useToggleWishlist } from '@/features/account/use-account'
import { useCart } from '@/features/cart/cart-store'
import type { ProductDetail } from '@/features/products/types'
import { useDeliveryZones, useProduct } from '@/features/products/use-products'
import { ApiError } from '@/lib/api'
import { LOW_STOCK_THRESHOLD } from '@/lib/constants'
import { notify } from '@/lib/notify'
import { fitNote, isFreeSizeProduct, sizeLabel, useSizeDisplay } from '@/lib/sizes'
import { track } from '@/lib/tracking'
import { cn, formatNaira } from '@/lib/utils'
import { Gallery } from './gallery'
import { RelatedProducts } from './related-products'
import { Reviews } from './reviews'

export function ProductView({ slug, initialData }: { slug: string; initialData: ProductDetail | null }) {
  const { data: product, isLoading, isError, error, refetch } = useProduct(slug, initialData)

  if (isLoading) return <ProductSkeleton />
  if (isError || !product) {
    if (error instanceof ApiError && error.status === 404) {
      return <EmptyState icon={PackageX} title="This piece is no longer available" description="It may have sold out for good. Here's what's new instead." action={{ label: 'Shop new in', href: '/shop?category=new-in' }} />
    }
    return <ErrorState message="We couldn't load this product." onRetry={() => refetch()} />
  }
  return <ProductContent product={product} />
}

function ProductContent({ product }: { product: ProductDetail }) {
  const { add, setOpen } = useCart()
  const { isSaved, toggle } = useToggleWishlist()
  const sizeGroupRef = useRef<HTMLDivElement>(null)

  // Colours in variant order, each with its hex and whether any size is in stock
  const colors = useMemo(() => {
    const map = new Map<string, { hex: string; inStock: boolean }>()
    for (const v of product.variants) {
      const c = map.get(v.color)
      map.set(v.color, { hex: v.colorHex, inStock: (c?.inStock ?? false) || v.stock > 0 })
    }
    return [...map.entries()].map(([name, info]) => ({ name, ...info }))
  }, [product.variants])

  const [color, setColor] = useState(() => colors.find(c => c.inStock)?.name ?? colors[0]?.name ?? '')
  const sizesForColor = product.variants.filter(v => v.color === color)
  const [sizeDisplay] = useSizeDisplay()
  // Free size: one size for everyone, so a badge replaces the size picker (the only size is picked automatically)
  const freeSize = isFreeSizeProduct(product.variants.map(v => v.size))
  const fit = fitNote(product.fitFrom, product.fitTo)
  const [size, setSize] = useState<string | null>(() => (sizesForColor.length === 1 && sizesForColor[0].stock > 0 ? sizesForColor[0].size : null))
  const [sizeError, setSizeError] = useState(false)

  const variant = sizesForColor.find(v => v.size === size) ?? null
  const totalStock = product.variants.reduce((s, v) => s + v.stock, 0)
  const soldOut = totalStock === 0
  const colorSoldOut = sizesForColor.every(v => v.stock === 0)

  const chooseColor = (name: string) => {
    setColor(name)
    const next = product.variants.filter(v => v.color === name)
    setSize(next.length === 1 && next[0].stock > 0 ? next[0].size : next.some(v => v.size === size && v.stock > 0) ? size : null)
  }

  const [qty, setQty] = useState(1)
  const onSale = Boolean(product.compareAtPrice && product.compareAtPrice > product.price)
  const { data: zones } = useDeliveryZones()
  const lagos = zones?.find(z => z.state === 'Lagos')
  const lagosFrom = lagos ? Math.min(lagos.fee, ...lagos.areas.map(a => a.fee)) : null
  const dispatchNote = useDispatchNote()

  const [justAdded, setJustAdded] = useState(false)
  useEffect(() => {
    if (!justAdded) return
    const t = setTimeout(() => setJustAdded(false), 1800)
    return () => clearTimeout(t)
  }, [justAdded])

  // Ad pixels: one product view per product (no-op without cookie consent)
  useEffect(() => {
    track('ViewContent', { items: [{ id: product.id, name: product.name, price: product.price, quantity: 1 }] })
  }, [product.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const addToBag = () => {
    if (!variant) {
      setSizeError(true)
      sizeGroupRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      sizeGroupRef.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus()
      return
    }
    add({
      variantId: variant.id,
      productId: product.id,
      slug: product.slug,
      name: product.name,
      size: variant.size,
      color: variant.color,
      imageUrl: product.images[0]?.url ?? null,
      unitPrice: product.price,
      quantity: Math.min(qty, variant.stock),
      maxQuantity: variant.stock,
    })
    track('AddToCart', { items: [{ id: product.id, name: product.name, price: product.price, quantity: Math.min(qty, variant.stock) }] })
    notify.success(`${product.name} (${variant.size}) added to your cart`)
    setJustAdded(true)
    setTimeout(() => setOpen(true), 350) // let the button confirm first
  }

  const ctaText = soldOut ? 'Sold out' : colorSoldOut ? `Sold out in ${color}` : variant ? `Add to cart · ${formatNaira(product.price)}` : 'Add to cart'
  // Label swaps to "Added" with a check for a moment after adding
  const ctaLabel = (
    <AnimatePresence mode="wait" initial={false}>
      <motion.span
        key={justAdded ? 'added' : ctaText}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.2, ease: EASE }}
        className="inline-flex items-center gap-2"
      >
        {justAdded ? (
          <>
            <Check aria-hidden /> Added to cart
          </>
        ) : (
          ctaText
        )}
      </motion.span>
    </AnimatePresence>
  )

  return (
    <div className="mx-auto max-w-7xl px-4 pt-2 pb-32 md:pb-8 lg:px-8">
      <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
        <ol className="flex flex-wrap items-center gap-1">
          <li className="md:hidden">
            <BackLink href={product.categorySlug ? `/shop?category=${product.categorySlug}` : '/shop'} label="Back" />
          </li>
          <li className="hidden md:block">
            <Link href="/" className="hover:text-foreground">
              Home
            </Link>
          </li>
          {product.parentCategorySlug && (
            <li className="hidden md:block">
              /{' '}
              <Link href={`/shop?category=${product.parentCategorySlug}`} className="hover:text-foreground">
                {product.parentCategoryName}
              </Link>
            </li>
          )}
          {product.categorySlug && (
            <li className="hidden md:block">
              /{' '}
              <Link href={`/shop?category=${product.categorySlug}`} className="text-foreground hover:underline">
                {product.categoryName}
              </Link>
            </li>
          )}
        </ol>
      </nav>

      <div className="mt-2 grid gap-8 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-16">
        <Gallery images={product.images} name={product.name} soldOut={soldOut} />

        <motion.div className="md:sticky md:top-28 md:self-start" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE, delay: 0.1 }}>
          <div className="flex flex-wrap gap-1">
            {soldOut && <Badge tone="ink">Sold out</Badge>}
            {onSale && <Badge tone="error">-{Math.round((1 - product.price / product.compareAtPrice!) * 100)}%</Badge>}
            {product.isFeatured && <Badge tone="neutral" className="bg-white">Bestseller</Badge>}
          </div>
          <h1 className="mt-2 text-[28px] leading-tight md:text-[36px]">{product.name}</h1>
          {product.ratingCount > 0 && (
            <a href="#reviews" className="inline-flex min-h-9 items-center gap-2 text-xs text-muted-foreground hover:underline">
              <RatingStars value={product.ratingAvg} />
              {product.ratingAvg.toFixed(1)} · {product.ratingCount} reviews
            </a>
          )}
          <div className="mt-2 flex flex-wrap items-baseline gap-x-3">
            <Price price={product.price} compareAt={product.compareAtPrice} size="lg" />
            {onSale && <span className="text-sm text-success-700">You save {formatNaira(product.compareAtPrice! - product.price)}</span>}
          </div>

          {colors.length > 0 && (
            <div className="mt-6">
              <p className="text-sm">
                Colour: <span className="font-medium">{color}</span>
              </p>
              <div role="radiogroup" aria-label="Colour" className="mt-2 flex flex-wrap gap-1">
                {colors.map(c => (
                  <ColorSwatch key={c.name} name={c.inStock ? c.name : `${c.name} (sold out)`} hex={c.hex} selected={c.name === color} onSelect={() => chooseColor(c.name)} />
                ))}
              </div>
            </div>
          )}

          <div className="mt-6" ref={sizeGroupRef}>
            {freeSize ? (
              <div>
                <p className="text-sm">Size</p>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="inline-flex min-h-11 items-center rounded-sm border border-ink-900 px-4 text-sm font-medium">Free size</span>
                  <span className="text-sm text-muted-foreground">{fit ?? 'One size, made to fit most body types'}</span>
                </div>
              </div>
            ) : (
            <>
            <div className="flex items-center justify-between">
              <p className="text-sm" id="size-label">
                Size{size ? ': ' : ''}
                <span className="font-medium">{size && sizeLabel(size, 'number').full}</span>
              </p>
              <div className="flex items-center gap-3">
                <SizeDisplayToggle />
                <Link href="/help/size-guide" className="inline-flex min-h-11 items-center gap-1 text-sm underline underline-offset-4">
                  <Ruler className="size-4" aria-hidden /> Size guide
                </Link>
              </div>
            </div>
            <div role="radiogroup" aria-labelledby="size-label" aria-describedby={sizeError ? 'size-error' : undefined} className="mt-2 flex flex-wrap gap-2">
              {sizesForColor.map(v => (
                <SizeChip
                  key={v.id}
                  size={v.size}
                  label={sizeLabel(v.size, sizeDisplay).text}
                  description={sizeLabel(v.size, sizeDisplay).full}
                  selected={v.size === size}
                  soldOut={v.stock === 0}
                  onSelect={() => {
                    setSize(v.size)
                    setSizeError(false)
                  }}
                />
              ))}
            </div>
            {sizeError && (
              <p id="size-error" role="alert" className="mt-2 text-sm text-error-700">
                Choose a size to continue
              </p>
            )}
            </>
            )}
            {!soldOut && (
              <p className="mt-3 flex items-center gap-2 text-sm" role="status">
                <span className={cn('size-2 rounded-full', colorSoldOut ? 'bg-error-700' : 'bg-success-700')} aria-hidden />
                {colorSoldOut
                  ? `Sold out in ${color}`
                  : `In stock${variant && variant.stock <= LOW_STOCK_THRESHOLD ? ` · Only ${variant.stock} left in ${variant.size}` : ''}${dispatchNote ? `. ${dispatchNote}` : ''}`}
              </p>
            )}
          </div>

          {/* Inline CTA (tablet/desktop). Mobile uses the sticky bar below. */}
          {/* All three controls share the 48px height so their tops and bottoms line up */}
          <div className="mt-6 hidden items-stretch gap-3 md:flex">
            <QtyStepper value={qty} max={variant?.stock ?? 10} onChange={setQty} disabled={soldOut || colorSoldOut} />
            <Button className="h-12 min-w-0 flex-1" onClick={addToBag} disabled={soldOut || colorSoldOut}>
              {!soldOut && !colorSoldOut && !justAdded && <ShoppingBag aria-hidden />}
              {ctaLabel}
            </Button>
            <WishlistButton saved={isSaved(product.id)} onClick={() => toggle(product.id)} name={product.name} />
          </div>

          <ul className="mt-6 divide-y divide-border rounded-sm border border-border bg-surface text-sm">
            {[
              {
                icon: Truck,
                title: lagos && lagosFrom !== null ? `Lagos delivery from ${formatNaira(lagosFrom)} · ${lagos.etaMinDays}–${lagos.etaMaxDays} days` : 'Nationwide delivery',
                body: `Fee depends on your area and shows at checkout${lagos?.expressFee ? ` · Express same-day ${formatNaira(lagos.expressFee)}` : ''}`,
              },
              { icon: ShieldCheck, title: 'Secure payment', body: 'Card or bank transfer, processed by Paystack' },
            ].map(({ icon: Icon, title, body }) => (
              <li key={title} className="flex items-start gap-3 p-3">
                <Icon className="mt-0.5 size-4 shrink-0 text-gold-700" aria-hidden />
                <span>
                  <span className="block font-medium">{title}</span>
                  <span className="block text-xs text-muted-foreground">{body}</span>
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-8 flex flex-col divide-y divide-border border-y border-border">
            <details open className="group py-4">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between font-medium">
                Description <span className="text-xl group-open:rotate-45 transition-transform" aria-hidden>+</span>
              </summary>
              <p className="mt-2 text-sm leading-relaxed text-ink-700">{product.description}</p>
            </details>
            {product.details.length > 0 && (
              <details className="group py-4">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between font-medium">
                  Fabric &amp; care <span className="text-xl group-open:rotate-45 transition-transform" aria-hidden>+</span>
                </summary>
                <ul className="mt-2 list-disc pl-5 text-sm leading-relaxed text-ink-700">
                  {product.details.map(d => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
              </details>
            )}
            <details className="group py-4">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between font-medium">
                Delivery <span className="text-xl transition-transform group-open:rotate-45" aria-hidden>+</span>
              </summary>
              <p className="mt-2 text-sm leading-relaxed text-ink-700">
                Lagos 1–2 working days, other cities 2–5 days. The fee depends on your area and shows at checkout, or pick up free at our Lagos Island store.{' '}
                <Link href="/help/delivery" className="underline underline-offset-4">
                  Delivery details
                </Link>
              </p>
            </details>
          </div>
        </motion.div>
      </div>

      <Reveal>
        <Reviews slug={product.slug} ratingAvg={product.ratingAvg} ratingCount={product.ratingCount} />
      </Reveal>
      <RelatedProducts slug={product.slug} category={product.categorySlug} />

      {/* Sticky add-to-bag bar — mobile only, replaces the tab bar on this page, thumb-reachable */}
      <div className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface px-4 pt-3 md:hidden">
        <div className="flex gap-3 pb-3">
          <WishlistButton saved={isSaved(product.id)} onClick={() => toggle(product.id)} name={product.name} />
          <Button className="h-12 min-w-0 flex-1" onClick={addToBag} disabled={soldOut || colorSoldOut}>
            {ctaLabel}
          </Button>
        </div>
      </div>
    </div>
  )
}

/** "Order within 3 hrs for same-day dispatch" — before the 12:00 Lagos cut-off on weekdays. */
function useDispatchNote() {
  const [note, setNote] = useState<string | null>(null)
  useEffect(() => {
    const lagos = new Date(Date.now() + 60 * 60 * 1000) // UTC+1, no DST
    const day = lagos.getUTCDay()
    const mins = lagos.getUTCHours() * 60 + lagos.getUTCMinutes()
    const left = 12 * 60 - mins
    if (day === 0 || day === 6 || left <= 0) return setNote(null)
    setNote(left >= 60 ? `Order within ${Math.floor(left / 60)} hr${left >= 120 ? 's' : ''} for same-day dispatch` : `Order within ${left} min for same-day dispatch`)
  }, [])
  return note
}

function QtyStepper({ value, max, onChange, disabled }: { value: number; max: number; onChange: (v: number) => void; disabled?: boolean }) {
  return (
    <div className="flex h-12 shrink-0 items-center rounded-sm border border-ink-300" role="group" aria-label="Quantity">
      <button type="button" disabled={disabled || value <= 1} onClick={() => onChange(value - 1)} className="flex size-11 items-center justify-center disabled:opacity-30" aria-label="One less">
        <Minus className="size-4" />
      </button>
      <span className="w-8 text-center text-sm tabular-nums" aria-live="polite">
        {value}
      </span>
      <button type="button" disabled={disabled || value >= Math.min(max, 10)} onClick={() => onChange(value + 1)} className="flex size-11 items-center justify-center disabled:opacity-30" aria-label="One more">
        <Plus className="size-4" />
      </button>
    </div>
  )
}

function WishlistButton({ saved, onClick, name }: { saved: boolean; onClick: () => void; name: string }) {
  return (
    <Button variant="outline" size="icon" className={cn('size-12 shrink-0', saved && 'border-ink-900')} onClick={onClick} aria-pressed={saved} aria-label={saved ? `Remove ${name} from wishlist` : `Save ${name} to wishlist`}>
      <Heart className={cn('!size-5', saved && 'fill-ink-900')} />
    </Button>
  )
}

function ProductSkeleton() {
  return (
    <div className="mx-auto grid max-w-7xl gap-8 px-4 py-8 md:grid-cols-[1.3fr_1fr] lg:px-8" aria-busy>
      <div className="grid grid-cols-2 gap-2">
        <Skeleton className="col-span-2 aspect-[4/5] md:col-span-1" />
        <Skeleton className="hidden aspect-[4/5] md:block" />
      </div>
      <div className="flex flex-col gap-4">
        <Skeleton className="h-10 w-3/4" />
        <Skeleton className="h-6 w-1/4" />
        <div className="flex gap-2">
          {[1, 2, 3, 4].map(i => (
            <Skeleton key={i} className="h-11 w-14" />
          ))}
        </div>
        <Skeleton className="h-14 w-full" />
        <SkeletonText lines={4} />
      </div>
    </div>
  )
}

'use client'

import { Heart } from 'lucide-react'
import { motion } from 'motion/react'
import Link from 'next/link'
import { EASE } from '@/components/motion'
import { ProductImage } from '@/components/product-image'
import { Badge } from '@/components/ui/badge'
import { Price, RatingStars } from '@/components/ui/commerce'
import { Skeleton } from '@/components/ui/skeleton'
import { useToggleWishlist } from '@/features/account/use-account'
import type { ProductCard as ProductCardData } from '@/features/products/types'
import { colourHex } from '@/lib/colours'
import { LOW_STOCK_THRESHOLD } from '@/lib/constants'
import { isFreeSizeProduct } from '@/lib/sizes'
import { cn } from '@/lib/utils'

const NEW_DAYS = 30

/** Figma card badges: NEW IN (ink), BESTSELLER (white), -20% (red), ONLY 2 LEFT (ivory). `badge` lets a rail force its label. */
export function ProductCard({ product, priority, index = 0, badge }: { product: ProductCardData; priority?: boolean; index?: number; badge?: 'new' | 'bestseller' }) {
  const { isSaved, toggle } = useToggleWishlist()
  const saved = isSaved(product.id)
  const soldOut = product.totalStock === 0
  const lowStock = !soldOut && product.totalStock <= LOW_STOCK_THRESHOLD
  const isNew = Date.now() - new Date(product.createdAt).getTime() < NEW_DAYS * 24 * 60 * 60 * 1000
  const onSale = Boolean(product.compareAtPrice && product.compareAtPrice > product.price)

  return (
    // Cards rise in as they scroll into view, staggered across each row of 4
    <motion.article
      className="group relative flex flex-col"
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.55, ease: EASE, delay: (index % 4) * 0.07 }}
    >
      <Link href={`/products/${product.slug}`} className="block rounded-sm focus-visible:outline-offset-4">
        <div className="relative overflow-hidden rounded-sm">
          <ProductImage
            src={product.imageUrl}
            alt={product.name}
            sizes="(min-width: 1280px) 25vw, (min-width: 768px) 33vw, 50vw"
            priority={priority}
            className={cn('transition-transform duration-500', !soldOut && 'group-hover:scale-[1.02]', soldOut && 'opacity-70')}
          />
          {product.hoverImageUrl && !soldOut && (
            <div className="absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100 max-md:hidden">
              <ProductImage src={product.hoverImageUrl} alt="" sizes="25vw" />
            </div>
          )}
          {!soldOut && (
            <span className="absolute inset-x-2 bottom-2 hidden translate-y-2 rounded-sm bg-surface/95 py-2 text-center text-xs font-medium tracking-[0.08em] uppercase opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100 md:block">
              View piece
            </span>
          )}
          <div className="absolute top-2 left-2 flex flex-col items-start gap-1">
            {soldOut ? (
              <Badge tone="ink">Sold out</Badge>
            ) : lowStock ? (
              <Badge tone="neutral" className="bg-ivory text-gold-800">Only {product.totalStock} left</Badge>
            ) : onSale ? (
              <Badge tone="error">-{Math.round((1 - product.price / product.compareAtPrice!) * 100)}%</Badge>
            ) : badge === 'bestseller' ? (
              <Badge tone="neutral" className="bg-white text-ink-900">Bestseller</Badge>
            ) : badge === 'new' || isNew ? (
              <Badge tone="ink">New in</Badge>
            ) : null}
          </div>
        </div>
        <div className="mt-3 flex flex-col gap-1">
          <h3 className="font-sans text-sm leading-snug font-medium">{product.name}</h3>
          <Price price={product.price} compareAt={product.compareAtPrice} size="sm" />
          {product.ratingCount > 0 && <RatingStars value={product.ratingAvg} count={product.ratingCount} />}
          {product.colors.length > 0 && (
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              {product.colors.slice(0, 4).map(c => (
                <span key={c} className="size-2.5 rounded-full border border-ink-200" style={{ background: colourHex(c) }} title={c} aria-hidden />
              ))}
              <span className="ml-1">
                {product.colors.length} colour{product.colors.length === 1 ? '' : 's'}
              </span>
            </p>
          )}
          {isFreeSizeProduct(product.sizes ?? []) && <p className="text-xs font-medium tracking-[0.04em] text-ink-700">Free size</p>}
        </div>
      </Link>
      <button
        type="button"
        onClick={() => toggle(product.id)}
        aria-pressed={saved}
        aria-label={saved ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
        className="absolute top-2 right-2 flex size-11 items-center justify-center rounded-full bg-surface/90 shadow-sm transition-all hover:scale-105 hover:bg-surface active:scale-95"
      >
        <motion.span
          key={saved ? 'on' : 'off'}
          initial={{ scale: saved ? 0.5 : 1 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 500, damping: 15 }}
          className="flex"
        >
          <Heart className={cn('size-5', saved ? 'fill-ink-900 text-ink-900' : 'text-ink-700')} />
        </motion.span>
      </button>
    </motion.article>
  )
}

export function ProductCardSkeleton() {
  return (
    <div aria-hidden className="flex flex-col">
      <Skeleton className="aspect-[4/5] w-full" />
      <Skeleton className="mt-3 h-4 w-3/4" />
      <Skeleton className="mt-2 h-4 w-1/3" />
    </div>
  )
}

export function ProductGrid({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn('grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-6', className)}>{children}</div>
}

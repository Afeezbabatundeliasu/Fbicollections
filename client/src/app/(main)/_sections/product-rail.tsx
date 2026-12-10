'use client'

import { ProductCard, ProductCardSkeleton, ProductGrid } from '@/components/product-card'
import { ProductCarousel } from '@/components/product-carousel'
import { ErrorState } from '@/components/ui/feedback'
import type { ProductFilters } from '@/features/products/types'
import { useProducts } from '@/features/products/use-products'
import { SectionHead } from './section-head'

/** `carousel`: swipeable row that moves on its own (New arrivals); otherwise a 4-up grid. */
export function ProductRail({ eyebrow, title, filters, href, linkLabel, badge, carousel }: { eyebrow: string; title: string; filters: ProductFilters; href: string; linkLabel: string; badge?: 'new' | 'bestseller'; carousel?: boolean }) {
  const { data, isLoading, isError, refetch } = useProducts(filters)
  if (!isLoading && !isError && !data?.products.length) return null // empty: skip quietly

  return (
    <section className="mx-auto max-w-7xl px-4 pt-16 lg:px-8" aria-label={title}>
      <SectionHead eyebrow={eyebrow} title={title} href={href} linkLabel={linkLabel} />
      {isError ? (
        <ErrorState message="We couldn't load these pieces." onRetry={() => refetch()} />
      ) : carousel ? (
        <div className="mt-6">
          {isLoading ? (
            <ProductGrid>{Array.from({ length: 4 }, (_, i) => <ProductCardSkeleton key={i} />)}</ProductGrid>
          ) : (
            <ProductCarousel label={title}>{data!.products.map((p, i) => <ProductCard key={p.id} product={p} priority={i < 2} index={0} badge={badge} />)}</ProductCarousel>
          )}
        </div>
      ) : (
        <ProductGrid className="mt-6">
          {isLoading ? Array.from({ length: 4 }, (_, i) => <ProductCardSkeleton key={i} />) : data!.products.map((p, i) => <ProductCard key={p.id} product={p} priority={i < 2} index={i} badge={badge} />)}
        </ProductGrid>
      )}
    </section>
  )
}

'use client'

import Link from 'next/link'
import { ProductCard, ProductCardSkeleton, ProductGrid } from '@/components/product-card'
import { useRelatedProducts } from '@/features/products/use-products'

/** Same-category best sellers. Empty or failed → section hidden (non-essential). */
export function RelatedProducts({ slug, category }: { slug: string; category?: string | null }) {
  const { data, isLoading, isError } = useRelatedProducts(slug)
  if (isError || (!isLoading && !data?.length)) return null

  return (
    <section className="mt-20" aria-labelledby="related-title">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-overline text-brand-text">Complete the look</p>
          <h2 id="related-title" className="mt-2 text-[28px] md:text-[32px]">
            You may also like
          </h2>
        </div>
        {category && (
          <Link href={`/shop?category=${category}`} className="flex min-h-11 items-center text-sm hover:text-brand-text">
            View all →
          </Link>
        )}
      </div>
      <ProductGrid className="mt-6">
        {isLoading ? Array.from({ length: 4 }, (_, i) => <ProductCardSkeleton key={i} />) : data!.slice(0, 4).map((p, i) => <ProductCard key={p.id} product={p} index={i} />)}
      </ProductGrid>
    </section>
  )
}

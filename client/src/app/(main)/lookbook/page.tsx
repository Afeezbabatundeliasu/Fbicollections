'use client'

import { Sparkles } from 'lucide-react'
import Image from 'next/image'
import { Reveal } from '@/components/motion'
import { ProductCard, ProductCardSkeleton, ProductGrid } from '@/components/product-card'
import { EmptyState } from '@/components/ui/feedback'
import { useHomepage } from '@/features/content/use-homepage'
import { useProducts } from '@/features/products/use-products'
import { CATEGORY_IMAGES } from '@/lib/category-images'
import { cloudinaryLoader } from '@/lib/image'

/** Lookbook: the current edit from Admin → Content (Lookbook), shoppable below. */
export default function LookbookPage() {
  const { data: c, isLoading: contentLoading } = useHomepage()
  const lb = c?.lookbook
  const { data, isLoading } = useProducts({ collection: lb?.collection || undefined, limit: 24 }, Boolean(lb?.collection))

  return (
    <div>
      <section className="relative isolate overflow-hidden bg-ink-900 text-white">
        <Image src={lb?.imageUrl || CATEGORY_IMAGES.dresses} alt="" fill priority sizes="100vw" loader={cloudinaryLoader} className="-z-10 object-cover opacity-60" />
        <div className="mx-auto flex min-h-[420px] max-w-7xl flex-col justify-end px-4 py-12 md:min-h-[520px] lg:px-8">
          <p className="text-overline text-gold-500">{lb?.eyebrow || 'Lookbook'}</p>
          <h1 className="mt-3 max-w-2xl text-[40px] leading-tight md:text-[64px]">{lb?.title || (contentLoading ? ' ' : 'The Lagos Edit')}</h1>
          {lb?.body && <p className="mt-4 max-w-lg text-ink-200">{lb.body}</p>}
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 pt-12 lg:px-8">
        <Reveal>
          <p className="text-overline text-brand-text">Shop the edit</p>
          <h2 className="mt-2 text-[28px]">{lb?.collection || 'Every piece'}</h2>
        </Reveal>
        {!contentLoading && !lb?.collection ? (
          <EmptyState icon={Sparkles} title="The next edit is coming" description="We're styling a new lookbook. Meanwhile, see what just landed." action={{ label: 'Shop new in', href: '/shop?category=new-in' }} />
        ) : !isLoading && data?.products.length === 0 ? (
          <EmptyState icon={Sparkles} title="This edit has sold through" description="Every piece found a home. See what just landed instead." action={{ label: 'Shop new in', href: '/shop?category=new-in' }} />
        ) : (
          <ProductGrid className="mt-6">
            {isLoading || contentLoading ? Array.from({ length: 8 }, (_, i) => <ProductCardSkeleton key={i} />) : data!.products.map((p, i) => <ProductCard key={p.id} product={p} index={i} priority={i < 4} />)}
          </ProductGrid>
        )}
      </div>
    </div>
  )
}

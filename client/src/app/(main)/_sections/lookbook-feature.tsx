'use client'

import Image from 'next/image'
import Link from 'next/link'
import { Reveal } from '@/components/motion'
import { ProductImage } from '@/components/product-image'
import { buttonVariants } from '@/components/ui/button'
import type { HomepageContent } from '@/features/content/use-homepage'
import { useProducts } from '@/features/products/use-products'
import { CATEGORY_IMAGES } from '@/lib/category-images'
import { cloudinaryLoader } from '@/lib/image'
import { formatNaira } from '@/lib/utils'

/** Figma 01 lookbook split: photo left, ink panel right with 2 pieces from the collection. */
export function LookbookFeature({ lookbook }: { lookbook: HomepageContent['lookbook'] }) {
  const { data } = useProducts({ collection: lookbook.collection || undefined, limit: 2, inStock: true })
  if (!lookbook.title) return null
  return (
    <section className="mx-auto max-w-7xl px-4 pt-16 lg:px-8" aria-labelledby="lookbook-title">
      <Reveal className="grid overflow-hidden rounded-md bg-ink-900 text-white md:grid-cols-2">
        <div className="relative aspect-[4/5] bg-ink-800 md:aspect-auto md:min-h-[480px]">
          <Image src={lookbook.imageUrl || CATEGORY_IMAGES.dresses} alt="" fill sizes="(min-width: 768px) 50vw, 100vw" loader={cloudinaryLoader} className="object-cover" />
        </div>
        <div className="flex flex-col justify-center p-6 md:p-12">
          <p className="text-overline text-gold-500">{lookbook.eyebrow || 'Lookbook'}</p>
          <h2 id="lookbook-title" className="mt-3 text-4xl md:text-5xl">
            {lookbook.title}
          </h2>
          {lookbook.body && <p className="mt-4 max-w-md text-sm text-ink-200">{lookbook.body}</p>}
          {data && data.products.length > 0 && (
            <ul className="mt-6 grid gap-3 sm:grid-cols-2">
              {data.products.map(p => (
                <li key={p.id}>
                  <Link href={`/products/${p.slug}`} className="flex items-center gap-3 rounded-sm bg-white/5 p-2 hover:bg-white/10">
                    <ProductImage src={p.imageUrl} alt="" sizes="40px" className="w-10 shrink-0 rounded-sm" />
                    <span className="min-w-0 text-xs">
                      <span className="block truncate">{p.name}</span>
                      <span className="text-gold-500">{formatNaira(p.price)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Link href="/lookbook" className={buttonVariants({ variant: 'accent', className: 'mt-8 self-start' })}>
            Explore the lookbook
          </Link>
        </div>
      </Reveal>
    </section>
  )
}

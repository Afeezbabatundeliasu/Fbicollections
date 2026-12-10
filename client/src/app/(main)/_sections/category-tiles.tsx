'use client'

import Link from 'next/link'
import { Stagger, StaggerItem } from '@/components/motion'
import { ProductImage } from '@/components/product-image'
import { Skeleton } from '@/components/ui/skeleton'
import { useCategories } from '@/features/products/use-products'
import { categoryImage } from '@/lib/category-images'
import { SectionHead } from './section-head'

/** Figma 01 "Find your fit": 3:4 tiles for the 4 groups, name + "Shop now". Hidden on error (header nav still works). */
export function CategoryTiles() {
  const { data, isLoading, isError } = useCategories()
  if (isError) return null
  const tiles = (data ?? []).filter(c => !c.parentId).slice(0, 4)

  return (
    <section className="mx-auto max-w-7xl px-4 pt-16 lg:px-8" aria-labelledby="cats-title">
      <SectionHead id="cats-title" eyebrow="Shop by category" title="Find your fit" href="/shop" linkLabel="All categories" />
      {isLoading ? (
        <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="aspect-[3/4]" />
          ))}
        </div>
      ) : (
        <Stagger gap={0.1} className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
          {tiles.map(c => (
            <StaggerItem key={c.id}>
              <Link href={`/shop?category=${c.slug}`} className="group relative block overflow-hidden rounded-sm">
                <ProductImage src={categoryImage(c.slug, c.imageUrl)} alt="" ratio="aspect-[3/4]" sizes="(min-width: 768px) 25vw, 50vw" className="transition-transform duration-700 ease-out group-hover:scale-[1.05]" />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink-900/80 to-transparent p-4 pt-20 text-white">
                  <p className="font-display text-xl md:text-2xl">{c.name}</p>
                  <p className="mt-1 text-xs underline underline-offset-4">Shop now</p>
                </div>
              </Link>
            </StaggerItem>
          ))}
        </Stagger>
      )}
    </section>
  )
}

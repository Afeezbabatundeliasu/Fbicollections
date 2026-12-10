import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ListingView } from '@/components/listing/listing-view'
import { ProductCardSkeleton, ProductGrid } from '@/components/product-card'

const COPY: Record<string, { title: string; intro: string }> = {
  dresses: { title: 'Dresses', intro: 'Party, bandage, corporate and casual dresses.' },
  tops: { title: 'Tops', intro: 'Shirts, tank tops and everyday basics.' },
  bottoms: { title: 'Bottoms', intro: 'Jeans, jorts, palazzos and tailored trousers.' },
  sets: { title: 'Sets', intro: '2-piece sets and travel-ready co-ords.' },
  'new-in': { title: 'New in', intro: 'The latest pieces from the studio.' },
}

type Props = { searchParams: Promise<{ category?: string; onSale?: string }> }

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { category, onSale } = await searchParams
  const copy = category ? COPY[category] : undefined
  return { title: onSale === 'true' ? 'Sale' : copy?.title ?? 'Shop all', description: copy?.intro }
}

export default async function ShopPage({ searchParams }: Props) {
  const { category, onSale } = await searchParams
  const copy = category ? COPY[category] : undefined
  const title = onSale === 'true' ? 'Sale' : copy?.title ?? 'Shop all'

  return (
    // useSearchParams inside ListingView needs a Suspense boundary
    <Suspense fallback={<ListingFallback title={title} />}>
      <ListingView title={title} intro={onSale === 'true' ? 'Selected pieces, reduced.' : copy?.intro} />
    </Suspense>
  )
}

function ListingFallback({ title }: { title: string }) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 lg:px-8">
      <h1 className="text-4xl">{title}</h1>
      <ProductGrid className="mt-16">
        {Array.from({ length: 8 }, (_, i) => (
          <ProductCardSkeleton key={i} />
        ))}
      </ProductGrid>
    </div>
  )
}

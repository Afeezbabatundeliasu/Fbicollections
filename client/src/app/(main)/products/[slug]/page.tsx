import type { Metadata } from 'next'
import type { ProductDetail } from '@/features/products/types'
import { SITE } from '@/lib/constants'
import { serverGet } from '@/lib/server-api'
import { ProductView } from './_sections/product-view'

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const product = await serverGet<ProductDetail>(`/products/${slug}`)
  if (!product) return { title: 'Product not found' }
  const image = product.images[0]?.url
  return {
    title: product.name,
    description: product.description.slice(0, 155),
    alternates: { canonical: `/products/${product.slug}` },
    openGraph: { title: product.name, description: product.description.slice(0, 155), images: image ? [{ url: image, width: 1200, height: 1500 }] : [] },
  }
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params
  // Server-fetched for first paint + SEO; the client hydrates it and keeps stock fresh.
  const product = await serverGet<ProductDetail>(`/products/${slug}`, 60)

  const jsonLd = product && {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description,
    image: product.images.map(i => i.url),
    brand: { '@type': 'Brand', name: SITE.name },
    ...(product.ratingCount > 0 && { aggregateRating: { '@type': 'AggregateRating', ratingValue: product.ratingAvg, reviewCount: product.ratingCount } }),
    offers: {
      '@type': 'Offer',
      priceCurrency: 'NGN',
      price: product.price,
      availability: product.variants.some(v => v.stock > 0) ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      url: `${SITE.url}/products/${product.slug}`,
    },
  }

  return (
    <>
      {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />}
      <ProductView slug={slug} initialData={product} />
    </>
  )
}

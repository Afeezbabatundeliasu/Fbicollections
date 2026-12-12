'use client'

import { DEFAULT_SECTIONS, useHomepage } from '@/features/content/use-homepage'
import { CategoryTiles } from './_sections/category-tiles'
import { Hero } from './_sections/hero'
import { LookbookFeature } from './_sections/lookbook-feature'
import { Newsletter } from './_sections/newsletter'
import { ProductRail } from './_sections/product-rail'
import { PromoBanner } from './_sections/promo-banner'
import { StyledByYou } from './_sections/styled-by-you'
import { Testimonials } from './_sections/testimonials'
import { TrustStrip } from './_sections/trust-strip'

/**
 * Figma 01 Home. Section order + visibility come from Admin → Content &
 * banners (published). The content arrives with the page (fetched in
 * (main)/layout.tsx), so the hero shows your own photos in the first paint.
 * If that server fetch failed, the hero shows placeholders (never the
 * built-in photos) until the browser loads the content.
 */
export default function HomePage() {
  const { data: c, isPending } = useHomepage()
  const order = c?.sections?.filter(s => s.visible).map(s => s.key) ?? DEFAULT_SECTIONS.filter(k => k !== 'instagram')

  const render = (key: string) => {
    switch (key) {
      case 'hero':
        return <Hero key={key} content={c?.hero} loading={isPending} />
      case 'trust':
        return <TrustStrip key={key} items={c?.trust} />
      case 'categories':
        return <CategoryTiles key={key} />
      case 'new_arrivals':
        return <ProductRail key={key} eyebrow="Just landed" title="New arrivals" filters={{ sort: 'newest', limit: 10, inStock: true }} href="/shop?category=new-in" linkLabel="Shop new in" badge="new" carousel />
      case 'best_sellers':
        return <ProductRail key={key} eyebrow="Most loved" title="Best sellers" filters={{ sort: 'popular', limit: 4, inStock: true }} href="/shop?sort=popular" linkLabel="Shop best sellers" badge="bestseller" />
      case 'promo':
        return c ? <PromoBanner key={key} promo={c.promo} /> : null
      case 'lookbook':
        return c ? <LookbookFeature key={key} lookbook={c.lookbook} /> : null
      case 'testimonials':
        return c ? <Testimonials key={key} items={c.testimonials} /> : null
      case 'instagram':
        return c ? <StyledByYou key={key} items={c.ugc} /> : null
      case 'newsletter':
        return <Newsletter key={key} content={c?.newsletter ?? { title: '', body: '' }} />
      default:
        return null
    }
  }

  return <>{order.map(render)}</>
}

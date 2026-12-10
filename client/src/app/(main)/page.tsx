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
 * banners (published). Until content loads (or if it fails) the default
 * order renders, so the page is never blank.
 */
export default function HomePage() {
  const { data: c } = useHomepage()
  const order = c?.sections?.filter(s => s.visible).map(s => s.key) ?? DEFAULT_SECTIONS.filter(k => k !== 'instagram')

  const render = (key: string) => {
    switch (key) {
      case 'hero':
        return <Hero key={key} content={c?.hero} />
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

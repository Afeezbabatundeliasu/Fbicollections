import { Stagger, StaggerItem } from '@/components/motion'
import { RatingStars } from '@/components/ui/commerce'
import type { HomepageContent } from '@/features/content/use-homepage'
import { SectionHead } from './section-head'

/** Figma 01 "Loved across Nigeria": 3 quote cards (swipe on mobile). */
export function Testimonials({ items }: { items: HomepageContent['testimonials'] }) {
  const list = items.filter(t => t.quote.trim())
  if (!list.length) return null
  return (
    <section className="mx-auto max-w-7xl px-4 pt-16 lg:px-8" aria-labelledby="reviews-title">
      <SectionHead id="reviews-title" eyebrow="Reviews" title="Loved across Nigeria" />
      <Stagger as="ul" className="no-scrollbar -mx-4 mt-6 flex snap-x gap-4 overflow-x-auto px-4 md:mx-0 md:grid md:grid-cols-3 md:px-0">
        {list.map((t, i) => (
          <StaggerItem as="li" key={i} className="w-[85%] shrink-0 snap-start rounded-md border border-border bg-surface p-6 md:w-auto">
            <RatingStars value={5} />
            <blockquote className="mt-4 text-[15px] leading-relaxed">“{t.quote}”</blockquote>
            <p className="mt-4 text-xs text-muted-foreground">
              {t.name}
              {t.city ? ` · ${t.city}` : ''}
            </p>
          </StaggerItem>
        ))}
      </Stagger>
    </section>
  )
}

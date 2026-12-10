import Link from 'next/link'
import { buttonVariants } from '@/components/ui/button'

export function BrandStory() {
  return (
    <section className="mt-16 bg-gold-50" aria-labelledby="story-title">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-16 md:grid-cols-2 md:items-center lg:px-8">
        <div className="aspect-[8/9] rounded-sm bg-gold-200" role="img" aria-label="Our Lagos studio (lookbook image, 8:9)" />
        <div>
          <p className="text-overline text-brand-text">Our studio</p>
          <h2 id="story-title" className="mt-2 text-3xl md:text-4xl">
            Designed in Lagos, finished by hand.
          </h2>
          <p className="mt-4 text-muted-foreground">
            Every FBI piece is cut and finished by a small team in our Lagos studio. We work with Abeokuta adire dyers and Iseyin aso-oke weavers, and we
            check every seam before it leaves us.
          </p>
          <Link href="/shop" className={buttonVariants({ variant: 'outline', className: 'mt-8' })}>
            Explore the collection
          </Link>
        </div>
      </div>
    </section>
  )
}

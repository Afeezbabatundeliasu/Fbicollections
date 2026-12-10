'use client'

import { Reveal } from '@/components/motion'
import { NewsletterForm } from '@/components/newsletter-form'
import type { HomepageContent } from '@/features/content/use-homepage'

/** Figma 01 "Be first to the next drop" card. */
export function Newsletter({ content }: { content: HomepageContent['newsletter'] }) {
  return (
    <section className="mx-auto max-w-7xl px-4 pt-16 lg:px-8" aria-labelledby="newsletter-title">
      <Reveal className="rounded-md bg-gold-100 px-6 py-10 text-center md:py-14">
        <h2 id="newsletter-title" className="text-[28px] md:text-[32px]">
          {content.title || 'Be first to the next drop'}
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-700">{content.body || 'Early access to new collections, restocks and members-only sales.'}</p>
        <NewsletterForm source="homepage" className="mx-auto mt-6 max-w-md text-left" />
      </Reveal>
    </section>
  )
}

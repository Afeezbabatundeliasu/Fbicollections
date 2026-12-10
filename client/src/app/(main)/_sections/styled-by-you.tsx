import Image from 'next/image'
import type { HomepageContent } from '@/features/content/use-homepage'
import { SOCIAL } from '@/lib/constants'
import { cloudinaryLoader } from '@/lib/image'
import { SectionHead } from './section-head'

/** Figma 01 "Styled by you": square customer photos uploaded in admin, each linking to its post. */
export function StyledByYou({ items }: { items: HomepageContent['ugc'] }) {
  if (!items.length) return null
  return (
    <section className="mx-auto max-w-7xl px-4 pt-16 lg:px-8" aria-labelledby="ugc-title">
      <SectionHead id="ugc-title" eyebrow={SOCIAL.instagramHandle} title="Styled by you" href={SOCIAL.instagram} linkLabel="Follow on Instagram" />
      <ul className="mt-6 grid grid-cols-3 gap-2 md:grid-cols-6 md:gap-3">
        {items.slice(0, 6).map(u => (
          <li key={u.imageUrl}>
            <a href={u.link || SOCIAL.instagram} target="_blank" rel="noreferrer" className="group relative block aspect-square overflow-hidden rounded-sm bg-image">
              <Image src={u.imageUrl} alt={u.handle ? `Styled by ${u.handle}` : 'Customer photo'} fill sizes="(min-width: 768px) 16vw, 33vw" loader={cloudinaryLoader} className="object-cover transition-transform duration-500 group-hover:scale-105" />
              {u.handle && <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink-900/70 to-transparent p-2 text-[11px] text-white opacity-0 transition-opacity group-hover:opacity-100">{u.handle}</span>}
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}

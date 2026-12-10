import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import { Reveal } from '@/components/motion'

/** Eyebrow + Playfair title + "link →" used by every home section (Figma 01). */
export function SectionHead({ eyebrow, title, href, linkLabel, id }: { eyebrow: string; title: string; href?: string; linkLabel?: string; id?: string }) {
  return (
    <Reveal className="flex items-end justify-between gap-4">
      <div>
        <p className="text-overline text-brand-text">{eyebrow}</p>
        <h2 id={id} className="mt-2 text-[28px] md:text-[32px]">
          {title}
        </h2>
      </div>
      {href && (
        <Link href={href} className="group flex min-h-11 shrink-0 items-center gap-1 text-sm hover:text-brand-text">
          {linkLabel ?? 'View all'} <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden />
        </Link>
      )}
    </Reveal>
  )
}

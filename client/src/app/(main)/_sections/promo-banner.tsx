'use client'

import { ArrowRight, Check, Copy } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { Reveal } from '@/components/motion'
import { Button, buttonVariants } from '@/components/ui/button'
import type { HomepageContent } from '@/features/content/use-homepage'

/** Figma 01 gold promo card: a copy-code button when there is a code, otherwise a link (e.g. "Shop the sale"). */
export function PromoBanner({ promo }: { promo: HomepageContent['promo'] }) {
  const [copied, setCopied] = useState(false)
  if (!promo.title) return null
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(promo.code)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      /* clipboard blocked — the code is visible anyway */
    }
  }
  return (
    <section className="mx-auto max-w-7xl px-4 pt-16 lg:px-8" aria-label="Offer">
      <Reveal className="flex flex-col gap-6 rounded-md bg-gold-500 px-6 py-8 text-ink-900 md:flex-row md:items-center md:justify-between md:px-10">
        <div>
          {promo.eyebrow && <p className="text-overline">{promo.eyebrow}</p>}
          <h2 className="mt-2 text-[28px] md:text-[32px]">{promo.title}</h2>
          {promo.body && <p className="mt-2 text-sm">{promo.body}</p>}
        </div>
        {promo.code ? (
          <Button variant="primary" onClick={copy} className="shrink-0" aria-live="polite">
            {copied ? <Check /> : <Copy />} {copied ? 'Copied' : `Copy code ${promo.code}`}
          </Button>
        ) : (
          promo.ctaLabel &&
          promo.ctaLink && (
            <Link href={promo.ctaLink} className={buttonVariants({ variant: 'primary', className: 'shrink-0' })}>
              {promo.ctaLabel} <ArrowRight />
            </Link>
          )
        )}
      </Reveal>
    </section>
  )
}

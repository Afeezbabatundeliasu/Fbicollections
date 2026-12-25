'use client'

import { ArrowRight } from 'lucide-react'
import { motion } from 'motion/react'
import Image from 'next/image'
import Link from 'next/link'
import { EASE } from '@/components/motion'
import { buttonVariants } from '@/components/ui/button'
import { heroIsLive, type HomepageContent } from '@/features/content/use-homepage'
import { DEFAULT_HIGHLIGHTS, resolveHeroTiles } from '@/lib/home-defaults'
import { cloudinaryLoader } from '@/lib/image'
import { HeroOrnament, HeroSky } from '@/components/seasonal/decorations'

const FALLBACK: HomepageContent['hero'] = {
  eyebrow: 'New season · Lagos Island',
  headline: 'Wear confidence, every day.',
  subtext: 'Dresses, tops, bottoms and co-ord sets for work, owambe and weekends — at prices that make sense.',
  primaryLabel: 'Shop dresses',
  primaryLink: '/shop?category=dresses',
  secondaryLabel: 'Shop new in',
  secondaryLink: '/shop?category=new-in',
  imageUrl: null,
  showFrom: null,
  until: null,
}

const container = { hidden: {}, show: { transition: { staggerChildren: 0.06, delayChildren: 0.1 } } }
const word = { hidden: { opacity: 0, y: '0.6em' }, show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } } }
const rise = (delay: number) => ({ initial: { opacity: 0, y: 16 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.6, ease: EASE, delay } })

/** Small photo tile in the collage, linking to its category. */
function Tile({ src, label, href, delay, className, priority }: { src: string; label: string; href: string; delay: number; className?: string; priority?: boolean }) {
  return (
    <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE, delay }} className={className}>
      <Link href={href} className="group relative block h-full overflow-hidden rounded-md bg-ink-800 shadow-2xl ring-1 ring-white/10">
        <Image src={src} alt="" fill priority={priority} sizes="(min-width: 1024px) 22vw, 40vw" loader={cloudinaryLoader} className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]" />
        <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-3 py-1.5 text-xs font-medium text-ink-900 shadow-sm">
          {label} <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" aria-hidden />
        </span>
      </Link>
    </motion.div>
  )
}

/**
 * Home hero: ink to bronze gradient with soft gold glows (never flat black),
 * white copy on the left, a 3-photo collage on the
 * right (on mobile the collage comes first). All 3 collage photos, their labels
 * and links, and the ✓ lines come from Admin → Content (built-in defaults otherwise).
 * The schedule (show from / until) only switches the words, not the photos.
 */
/** Shown while the content is still loading: no built-in photos, so nothing flashes before yours. */
function TilePlaceholder({ className }: { className?: string }) {
  return <div className={`animate-pulse rounded-md bg-white/10 ring-1 ring-white/10 ${className ?? ''}`} aria-hidden />
}

export function Hero({ content, loading = false }: { content?: HomepageContent['hero']; loading?: boolean }) {
  const h = content && heroIsLive(content) ? content : FALLBACK
  const [main, top, bottom] = resolveHeroTiles(content)
  const highlights = (content?.highlights ?? DEFAULT_HIGHLIGHTS).filter(x => x.trim())

  return (
    <section className="relative isolate overflow-hidden bg-gradient-to-br from-ink-900 via-[#251B12] to-[#4A3519] text-white" aria-labelledby="hero-title">
      {/* Warm gold glows over the ink to bronze gradient, so it never reads as flat black */}
      <div className="pointer-events-none absolute -top-40 right-[-10%] -z-10 size-[620px] rounded-full bg-gold-500/25 blur-3xl" aria-hidden />
      <div className="pointer-events-none absolute -bottom-48 -left-24 -z-10 size-[460px] rounded-full bg-gold-700/20 blur-3xl" aria-hidden />
      {/* Seasonal decorations (Admin → Content → Seasonal decorations): snow or sparks, plus the tree or the year */}
      <HeroSky />
      <HeroOrnament placement="corner" />

      <div className="relative mx-auto grid max-w-7xl items-center gap-8 px-4 py-8 md:py-12 lg:grid-cols-[1fr_1.05fr] lg:gap-12 lg:px-8 lg:py-16">
        {/* Collage */}
        <div className="grid h-[420px] grid-cols-[1.45fr_1fr] grid-rows-2 gap-3 sm:h-[520px] lg:order-last lg:h-[600px]">
          {loading && !content ? (
            <>
              <TilePlaceholder className="row-span-2" />
              <TilePlaceholder />
              <TilePlaceholder />
            </>
          ) : (
            <>
              <Tile src={main.imageUrl} label={main.label} href={main.link} delay={0.05} className="row-span-2" priority />
              <Tile src={top.imageUrl} label={top.label} href={top.link} delay={0.18} priority />
              <Tile src={bottom.imageUrl} label={bottom.label} href={bottom.link} delay={0.3} />
            </>
          )}
        </div>

        {/* Copy */}
        <div className="max-w-xl">
          <motion.p className="text-overline text-gold-500" {...rise(0)}>
            {h.eyebrow}
          </motion.p>
          <motion.h1 id="hero-title" className="mt-4 text-[40px] leading-[1.05] text-white md:text-[56px] lg:text-[64px]" variants={container} initial="hidden" animate="show" aria-label={h.headline}>
            {h.headline.split(' ').map((w, i) => (
              <span key={i} className="inline-block overflow-hidden pb-1 align-bottom" aria-hidden>
                <motion.span className="inline-block" variants={word}>
                  {w}&nbsp;
                </motion.span>
              </span>
            ))}
          </motion.h1>
          {h.subtext && (
            <motion.p className="mt-5 max-w-md text-[17px] leading-relaxed text-ink-200" {...rise(0.45)}>
              {h.subtext}
            </motion.p>
          )}
          <motion.div className="mt-8 flex flex-col gap-3 sm:flex-row" {...rise(0.6)}>
            <Link href={h.primaryLink || '/shop'} className={buttonVariants({ variant: 'accent', size: 'lg' })}>
              {h.primaryLabel}
            </Link>
            {h.secondaryLabel && (
              <Link href={h.secondaryLink || '/shop'} className={buttonVariants({ variant: 'outline', size: 'lg', className: 'border-white/70 text-white hover:bg-white hover:text-ink-900' })}>
                {h.secondaryLabel}
              </Link>
            )}
          </motion.div>
          {highlights.length > 0 && (
            <motion.ul className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-ink-200" {...rise(0.75)}>
              {highlights.map(line => (
                <li key={line}>
                  <span className="text-gold-500" aria-hidden>
                    ✓
                  </span>{' '}
                  {line}
                </li>
              ))}
            </motion.ul>
          )}
          <HeroOrnament placement="inline" />
        </div>
      </div>
    </section>
  )
}

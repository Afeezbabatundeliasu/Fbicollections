'use client'

import { ChevronLeft, ChevronRight, ZoomIn } from 'lucide-react'
import { AnimatePresence, motion, type PanInfo } from 'motion/react'
import Image from 'next/image'
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { EASE } from '@/components/motion'
import { ProductImage } from '@/components/product-image'
import { Sheet } from '@/components/ui/sheet'
import type { ProductImage as ProductImageT } from '@/features/products/types'
import { cloudinaryLoader } from '@/lib/image'
import { cn } from '@/lib/utils'

const SWIPE_DISTANCE = 60
const SWIPE_VELOCITY = 400

const slide = {
  enter: (dir: number) => ({ x: dir > 0 ? '100%' : dir < 0 ? '-100%' : 0, opacity: dir === 0 ? 0 : 1 }),
  center: { x: 0, opacity: 1 },
  exit: (dir: number) => ({ x: dir > 0 ? '-100%' : '100%', opacity: 1 }),
}

/**
 * Product gallery (Figma 04): desktop = vertical thumbnail column on the left
 * + 4:5 stage; mobile = full-bleed swipe carousel with dots. Zoom opens the
 * photo in a dialog. Keys ← → work when the stage has focus.
 */
export function Gallery({ images, name, soldOut }: { images: ProductImageT[]; name: string; soldOut: boolean }) {
  const list = images.length ? images : [{ id: 'placeholder', url: '', alt: name, publicId: null, sort: 0 }]
  const count = list.length
  const [[index, dir], setState] = useState<[number, number]>([0, 0])
  const thumbsRef = useRef<HTMLUListElement>(null)

  const paginate = useCallback((step: number) => setState(([i]) => [(i + step + count) % count, step]), [count])
  const select = (i: number) => setState(([cur]) => [i, i === cur ? 0 : i > cur ? 1 : -1])

  // Images changed (e.g. admin re-ordered) → stay in range
  useEffect(() => {
    if (index >= count) setState([0, 0])
  }, [count, index])

  // Keep the active thumbnail in view inside the column (without scrolling the page)
  useEffect(() => {
    const col = thumbsRef.current
    const thumb = col?.children[index] as HTMLElement | undefined
    if (!col || !thumb) return
    col.scrollTo({ top: thumb.offsetTop - col.clientHeight / 2 + thumb.clientHeight / 2, behavior: 'smooth' })
  }, [index])

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.x < -SWIPE_DISTANCE || info.velocity.x < -SWIPE_VELOCITY) paginate(1)
    else if (info.offset.x > SWIPE_DISTANCE || info.velocity.x > SWIPE_VELOCITY) paginate(-1)
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') paginate(1)
    if (e.key === 'ArrowLeft') paginate(-1)
  }

  const current = list[index] ?? list[0]
  const [zoom, setZoom] = useState(false)

  return (
    <div className={cn('w-full md:grid md:grid-cols-[88px_minmax(0,1fr)] md:sticky md:top-24 md:items-start md:gap-4 md:self-start', soldOut && 'opacity-80')}>
      {/* Desktop: vertical thumbnail column on the LEFT (Figma 04) */}
      {count > 1 && (
        <ul ref={thumbsRef} className="no-scrollbar hidden max-h-[720px] flex-col gap-3 overflow-y-auto md:flex" aria-label="Choose a photo">
          {list.map((img, i) => (
            <li key={img.id}>
              <button type="button" onClick={() => select(i)} aria-label={`Show photo ${i + 1}`} aria-current={i === index} className="relative block w-full overflow-hidden rounded-sm">
                <ProductImage src={img.url || null} alt="" sizes="88px" className={cn('transition-opacity duration-300', i === index ? 'opacity-100' : 'opacity-60 hover:opacity-100')} />
                {i === index && <motion.span layoutId="gallery-thumb-ring" className="pointer-events-none absolute inset-0 rounded-sm ring-2 ring-ink-900 ring-inset" transition={{ duration: 0.3, ease: EASE }} />}
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* Main stage: swipe / drag / arrows / ← → keys */}
      <div className={cn('group relative -mx-4 self-start overflow-hidden bg-image md:mx-0 md:rounded-sm', count <= 1 && 'md:col-span-2')} role="region" aria-roledescription="carousel" aria-label={`${name} photos`} tabIndex={0} onKeyDown={onKeyDown}>
        <div className="relative aspect-[4/5] w-full">
          <AnimatePresence initial={false} custom={dir}>
            <motion.div
              key={current.id}
              custom={dir}
              variants={slide}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ x: { duration: 0.45, ease: EASE }, opacity: { duration: 0.3 } }}
              drag={count > 1 ? 'x' : false}
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.18}
              onDragEnd={onDragEnd}
              className="absolute inset-0 cursor-grab active:cursor-grabbing"
              aria-roledescription="slide"
              aria-label={`${index + 1} of ${count}`}
            >
              <ProductImage src={current.url || null} alt={current.alt} sizes="(min-width: 768px) 620px, 100vw" priority={index === 0} ratio="h-full w-full" className="[&_img]:pointer-events-none [&_img]:object-[center_20%]" />
            </motion.div>
          </AnimatePresence>
        </div>

        {current.url && (
          <button type="button" onClick={() => setZoom(true)} className="absolute top-3 right-3 flex size-11 items-center justify-center rounded-full bg-surface/90 shadow-sm hover:bg-surface" aria-label="Zoom photo">
            <ZoomIn className="size-5" />
          </button>
        )}
        {count > 1 && (
          <>
            <StageArrow side="left" onClick={() => paginate(-1)} />
            <StageArrow side="right" onClick={() => paginate(1)} />
            {/* Mobile: dots instead of thumbnails */}
            <div className="absolute inset-x-0 bottom-3 flex justify-center gap-1.5 md:hidden" aria-hidden>
              {list.map((img, i) => (
                <span key={img.id} className={cn('h-1.5 rounded-full bg-white/70 transition-all', i === index ? 'w-5 bg-white' : 'w-1.5')} />
              ))}
            </div>
            <span className="sr-only" aria-live="polite">
              Photo {index + 1} of {count}
            </span>
          </>
        )}
      </div>

      <Sheet open={zoom} onOpenChange={setZoom} title={name} side="center" className="max-w-3xl">
        <div className="relative aspect-[4/5] w-full overflow-hidden bg-image">
          {current.url && <Image src={current.url} alt={current.alt} fill sizes="(min-width: 768px) 768px, 100vw" loader={cloudinaryLoader} className="object-contain" />}
        </div>
      </Sheet>
    </div>
  )
}

function StageArrow({ side, onClick }: { side: 'left' | 'right'; onClick: () => void }) {
  const Icon = side === 'left' ? ChevronLeft : ChevronRight
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={side === 'left' ? 'Previous photo' : 'Next photo'}
      className={cn(
        'absolute top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-surface/90 shadow-md transition-all duration-200 hover:bg-surface',
        'md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100',
        side === 'left' ? 'left-3' : 'right-3'
      )}
    >
      <Icon className="size-5" />
    </button>
  )
}

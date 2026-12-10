'use client'

import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * Swipeable product row that moves on its own (Figma: "New arrivals" rail).
 * - Native scroll-snap: thumb swipe on phones, arrows on desktop.
 * - Autoplay every `interval` ms, one card at a time, looping back to the start.
 * - Pauses on mouse hover, keyboard focus, touch (8s) and when the tab is hidden.
 *   With "reduce motion" on it still advances, slower and without sliding.
 * - Visible pause/play button (moving content needs one for accessibility).
 * Card widths: 2 per screen on phones (with a peek), 3 on tablet, 4 on desktop.
 */
export function ProductCarousel({ children, label, interval = 4000 }: { children: ReactNode[]; label: string; interval?: number }) {
  const track = useRef<HTMLUListElement>(null)
  const [index, setIndex] = useState(0)
  const [pages, setPages] = useState(1)
  const [userPaused, setUserPaused] = useState(false)
  const [hoverPaused, setHoverPaused] = useState(false)
  const [reduced, setReduced] = useState(false)
  const touchTimer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const step = () => {
    const el = track.current
    const first = el?.children[0] as HTMLElement | undefined
    if (!el || !first) return 0
    const gap = parseFloat(getComputedStyle(el).columnGap || '0') || 0
    return first.offsetWidth + gap
  }

  const measure = useCallback(() => {
    const el = track.current
    if (!el) return
    const s = step()
    if (!s) return
    const maxIndex = Math.max(0, Math.round((el.scrollWidth - el.clientWidth) / s))
    setPages(maxIndex + 1)
    setIndex(Math.min(maxIndex, Math.round(el.scrollLeft / s)))
  }, [])

  /**
   * Scrolls to the exact snap position of the next/previous card. Scrolling by a
   * computed width (the old way) landed a few px off a snap point, and with
   * snap-mandatory the browser then snapped back: that was the shake on phones.
   * The track is position:relative, so each card's offsetLeft is measured from it.
   */
  const go = useCallback((dir: 1 | -1, behavior: ScrollBehavior = 'smooth') => {
    const el = track.current
    if (!el) return
    const pad = parseFloat(getComputedStyle(el).scrollPaddingLeft || '0') || 0
    const snaps = Array.from(el.children as HTMLCollectionOf<HTMLElement>).map(c => Math.max(0, c.offsetLeft - pad))
    const max = el.scrollWidth - el.clientWidth
    const points = [...new Set(snaps.map(x => Math.min(Math.round(x), max)))].sort((a, b) => a - b)
    const now = el.scrollLeft
    const atEnd = now >= max - 4
    const atStart = now <= 4
    let left: number
    if (dir === 1) left = atEnd ? 0 : (points.find(p => p > now + 4) ?? max)
    else left = atStart ? max : ([...points].reverse().find(p => p < now - 4) ?? 0)
    el.scrollTo({ left, behavior })
  }, [])

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReduced(mq.matches)
    const onChange = () => setReduced(mq.matches)
    mq.addEventListener('change', onChange)
    // Re-measure whenever the row changes size (images loading, rotation, resize)
    const ro = new ResizeObserver(measure)
    if (track.current) ro.observe(track.current)
    measure()
    return () => {
      mq.removeEventListener('change', onChange)
      ro.disconnect()
    }
  }, [measure, children.length])

  // Autoplay. With "reduce motion" on (common on Windows: Settings → Animation effects off)
  // it still advances, but slower and without the sliding animation.
  const playing = !userPaused && !hoverPaused
  useEffect(() => {
    if (!playing) return
    const t = setInterval(() => {
      const el = track.current
      if (!el || document.hidden || el.scrollWidth <= el.clientWidth + 4) return
      go(1, reduced ? 'auto' : 'smooth')
    }, reduced ? interval * 1.5 : interval)
    return () => clearInterval(t)
  }, [playing, interval, go, reduced])

  const pauseForTouch = () => {
    setHoverPaused(true)
    clearTimeout(touchTimer.current)
    touchTimer.current = setTimeout(() => setHoverPaused(false), 8000)
  }

  return (
    <div
      className="relative"
      role="region"
      aria-roledescription="carousel"
      aria-label={label}
      // Real mouse only — on phones a tap fires mouseenter with no mouseleave, which froze it
      onPointerEnter={e => e.pointerType === 'mouse' && setHoverPaused(true)}
      onPointerLeave={e => e.pointerType === 'mouse' && setHoverPaused(false)}
      onFocusCapture={e => (e.target as HTMLElement).matches(':focus-visible') && setHoverPaused(true)}
      onBlurCapture={() => setHoverPaused(false)}
      onTouchStart={pauseForTouch}
    >
      <ul
        ref={track}
        onScroll={measure}
        className="no-scrollbar relative -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto overscroll-x-contain px-4 md:mx-0 md:scroll-px-0 md:px-0 lg:gap-6"
      >
        {children.map((child, i) => (
          <li key={i} className="w-[calc((100%-1rem)/2.15)] shrink-0 snap-start md:w-[calc((100%-2rem)/3)] lg:w-[calc((100%-4.5rem)/4)]" aria-roledescription="slide" aria-label={`${i + 1} of ${children.length}`}>
            {child}
          </li>
        ))}
      </ul>

      {pages > 1 && (
        <div className="mt-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-1.5" aria-hidden>
            {Array.from({ length: pages }, (_, i) => (
              <span key={i} className={cn('h-1.5 rounded-full transition-all duration-300', i === index ? 'w-6 bg-ink-900' : 'w-1.5 bg-ink-200')} />
            ))}
          </div>
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => setUserPaused(p => !p)} className="flex size-11 items-center justify-center rounded-full text-ink-700 hover:bg-ink-100" aria-label={userPaused ? 'Play slideshow' : 'Pause slideshow'}>
              {userPaused ? <Play className="size-4" /> : <Pause className="size-4" />}
            </button>
            <button type="button" onClick={() => go(-1)} className="flex size-11 items-center justify-center rounded-full border border-ink-200 hover:border-ink-900" aria-label="Previous products">
              <ChevronLeft className="size-4" />
            </button>
            <button type="button" onClick={() => go(1)} className="flex size-11 items-center justify-center rounded-full border border-ink-200 hover:border-ink-900" aria-label="Next products">
              <ChevronRight className="size-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

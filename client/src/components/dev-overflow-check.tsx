'use client'

import { useEffect } from 'react'

/**
 * Development only: logs any element sticking out past the right edge of the
 * screen (the usual cause of "I can zoom out / the page tilts" on phones).
 * Open DevTools → Console on a phone-sized screen and look for
 * "[overflow]". Renders nothing and does nothing in production.
 */
export function DevOverflowCheck() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'development') return
    const clips = (el: Element | null): boolean => {
      for (let p = el?.parentElement; p && p !== document.body; p = p.parentElement) {
        const o = getComputedStyle(p).overflowX
        if (o === 'hidden' || o === 'clip' || o === 'auto' || o === 'scroll') return true
      }
      return false
    }
    const check = () => {
      const w = document.documentElement.clientWidth
      const offenders = Array.from(document.body.querySelectorAll<HTMLElement>('*')).filter(el => {
        const r = el.getBoundingClientRect()
        return r.width > 0 && (r.right > w + 1 || r.left < -1) && !clips(el)
      })
      // Report only the outermost ones, not every child inside them
      const outer = offenders.filter(el => !offenders.some(o => o !== el && o.contains(el)))
      outer.forEach(el => console.warn('[overflow] sticks out past the screen edge:', el, Math.round(el.getBoundingClientRect().right), 'px vs', w, 'px'))
    }
    const t = setTimeout(check, 1500)
    window.addEventListener('resize', check)
    return () => {
      clearTimeout(t)
      window.removeEventListener('resize', check)
    }
  }, [])
  return null
}

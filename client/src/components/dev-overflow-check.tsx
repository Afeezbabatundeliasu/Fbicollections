'use client'

import { useEffect, useState } from 'react'

/**
 * Finds anything sticking out past the screen edge (the cause of "the page
 * moves sideways" on phones).
 *
 * - In development: logs "[overflow]" warnings in the console.
 * - On the live site: open any page with ?check-overflow (e.g.
 *   fbicollections.com/?check-overflow) and a small report appears on screen,
 *   with offenders outlined in red. It stays on while you browse; add
 *   ?check-overflow=off to turn it off. Shoppers never see it.
 */
const KEY = 'fbi-check-overflow'

interface Offender {
  label: string
  right: number
}

export function DevOverflowCheck() {
  const [onScreen, setOnScreen] = useState(false)
  const [report, setReport] = useState<{ docWidth: number; screen: number; offenders: Offender[] } | null>(null)

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get('check-overflow')
    try {
      if (q === 'off') sessionStorage.removeItem(KEY)
      else if (q !== null) sessionStorage.setItem(KEY, '1')
    } catch {
      /* ignore */
    }
    let live = false
    try {
      live = sessionStorage.getItem(KEY) === '1'
    } catch {
      /* ignore */
    }
    const dev = process.env.NODE_ENV === 'development'
    if (!dev && !live) return
    setOnScreen(live)

    const clips = (el: Element | null): boolean => {
      for (let p = el?.parentElement; p && p !== document.body; p = p.parentElement) {
        const o = getComputedStyle(p).overflowX
        if (o === 'hidden' || o === 'clip' || o === 'auto' || o === 'scroll') return true
      }
      return false
    }
    const describe = (el: HTMLElement) => {
      const cls = typeof el.className === 'string' ? el.className.split(/\s+/).slice(0, 4).join('.') : ''
      const text = (el.textContent ?? '').trim().slice(0, 30)
      return `<${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}${cls ? `.${cls}` : ''}>${text ? ` "${text}"` : ''}`
    }
    const check = () => {
      const w = document.documentElement.clientWidth
      document.querySelectorAll('[data-overflow-flag]').forEach(el => {
        ;(el as HTMLElement).style.outline = ''
        el.removeAttribute('data-overflow-flag')
      })
      const offenders = Array.from(document.body.querySelectorAll<HTMLElement>('*')).filter(el => {
        if (el.closest('[data-overflow-report]')) return false
        const r = el.getBoundingClientRect()
        return r.width > 0 && (r.right > w + 1 || r.left < -1) && !clips(el)
      })
      // Only the outermost ones, not every child inside them
      const outer = offenders.filter(el => !offenders.some(o => o !== el && o.contains(el)))
      outer.forEach(el => {
        console.warn('[overflow] sticks out past the screen edge:', el, Math.round(el.getBoundingClientRect().right), 'px vs', w, 'px')
        if (live) {
          el.style.outline = '3px solid red'
          el.setAttribute('data-overflow-flag', '')
        }
      })
      setReport({
        docWidth: document.documentElement.scrollWidth,
        screen: w,
        offenders: outer.slice(0, 8).map(el => ({ label: describe(el), right: Math.round(el.getBoundingClientRect().right) })),
      })
    }
    const t = setTimeout(check, 1500)
    const i = live ? setInterval(check, 3000) : undefined
    window.addEventListener('resize', check)
    return () => {
      clearTimeout(t)
      clearInterval(i)
      window.removeEventListener('resize', check)
    }
  }, [])

  if (!onScreen || !report) return null
  const ok = report.docWidth <= report.screen && report.offenders.length === 0
  return (
    <div data-overflow-report className="fixed top-2 left-2 z-[200] max-h-[40vh] w-[calc(100vw-16px)] max-w-md overflow-auto rounded-md bg-ink-900/95 p-3 text-xs text-white shadow-lg">
      <p className="font-semibold">
        {ok ? '✓ Nothing sticks out' : '✗ Something sticks out'} · page {report.docWidth}px / screen {report.screen}px
      </p>
      {report.offenders.map((o, idx) => (
        <p key={idx} className="mt-1 break-all text-ink-200">
          {o.label} → right edge {o.right}px
        </p>
      ))}
      <p className="mt-2 text-ink-300">Screenshot this and send it. Turn off: add ?check-overflow=off</p>
    </div>
  )
}

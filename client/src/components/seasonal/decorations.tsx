'use client'

import { newYearNumber } from '@/lib/season'
import { useSeason } from './use-season'

/**
 * Festive decorations, drawn in code (no image files, nothing extra to download).
 * Motion stops for visitors with "reduce motion" on (see .fx-* rules in globals.css).
 */

/** Santa hat (Christmas) or a gold sparkle (New Year), sitting on top of the logo. The logo file itself is untouched. */
export function LogoBadge({ size = 48 }: { size?: number }) {
  const season = useSeason()
  if (season === 'christmas') {
    const w = Math.round(size * 0.8)
    return (
      <svg
        className="fx-sway pointer-events-none absolute"
        width={w}
        height={Math.round(w * 0.86)}
        viewBox="0 0 44 38"
        aria-hidden
        style={{ top: -Math.round(size * 0.36), left: Math.round(size * 0.4), transform: 'rotate(-12deg)' }}
      >
        <path d="M4 30 C8 14 20 4 32 6 C38 7 41 12 40 18 C36 14 30 13 27 16 C24 20 24 26 26 30 Z" fill="#c0392b" />
        <path d="M27 16 C30 13 36 14 40 18" stroke="#8e2a20" strokeWidth="1.5" fill="none" />
        <rect x="1" y="27" width="28" height="9" rx="4.5" fill="#fbf8f3" stroke="#e6d5b0" />
        <circle cx="40" cy="20" r="4" fill="#fbf8f3" stroke="#e6d5b0" />
      </svg>
    )
  }
  if (season === 'newyear') {
    return (
      <svg className="fx-twinkle pointer-events-none absolute -top-1.5 -right-2.5" width="22" height="22" viewBox="0 0 24 24" aria-hidden>
        <path d="M12 1l1.6 6.4L20 9l-6.4 1.6L12 17l-1.6-6.4L4 9l6.4-1.6z" fill="#bc9e62" />
      </svg>
    )
  }
  return null
}

function ChristmasTree({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 150 200" className={className} role="img" aria-label="Christmas tree">
      <path d="M75 22 L118 92 H96 L132 146 H104 L142 186 H8 L46 146 H18 L54 92 H32 Z" fill="#2e5e3e" />
      <path d="M75 22 L118 92 H96 L132 146 H104 L142 186 H75 Z" fill="#24503a" />
      <path d="M44 100 Q75 116 106 98 M30 152 Q75 172 120 150" stroke="#bc9e62" strokeWidth="2.5" fill="none" />
      <rect x="66" y="186" width="18" height="12" fill="#6b5222" />
      <path d="M75 4 L80 16 L93 16 L83 24 L87 36 L75 29 L63 36 L67 24 L57 16 L70 16 Z" fill="#e6d5b0" className="fx-twinkle" />
      <circle cx="60" cy="76" r="5" fill="#c0392b" />
      <circle cx="90" cy="84" r="5" fill="#bc9e62" />
      <circle cx="56" cy="128" r="5" fill="#bc9e62" />
      <circle cx="98" cy="124" r="5" fill="#c0392b" />
      <circle cx="76" cy="136" r="4" fill="#f3ebda" />
      <circle cx="42" cy="172" r="5" fill="#c0392b" />
      <circle cx="108" cy="170" r="5" fill="#bc9e62" />
      <circle cx="78" cy="168" r="4" fill="#f3ebda" />
    </svg>
  )
}

/** Gold firework burst drawn in code: 12 rays in gold, cream and a touch of red. */
function FireworkBurst({ className }: { className?: string }) {
  const colours = ['#e6d5b0', '#bc9e62', '#c0392b']
  const rays = Array.from({ length: 12 }, (_, i) => {
    const a = (i * 30 * Math.PI) / 180
    const outer = i % 2 ? 30 : 38
    return { x1: 42 + 14 * Math.cos(a), y1: 42 + 14 * Math.sin(a), x2: 42 + outer * Math.cos(a), y2: 42 + outer * Math.sin(a), c: colours[i % 3] }
  })
  const dots = Array.from({ length: 12 }, (_, i) => {
    const a = ((i * 30 + 15) * Math.PI) / 180
    return { cx: 42 + 24 * Math.cos(a), cy: 42 + 24 * Math.sin(a) }
  })
  return (
    <svg viewBox="0 0 84 84" className={className} aria-hidden>
      <g strokeLinecap="round" strokeWidth="2.4">
        {rays.map((r, i) => (
          <line key={i} x1={r.x1.toFixed(1)} y1={r.y1.toFixed(1)} x2={r.x2.toFixed(1)} y2={r.y2.toFixed(1)} stroke={r.c} />
        ))}
      </g>
      {dots.map((d, i) => (
        <circle key={i} cx={d.cx.toFixed(1)} cy={d.cy.toFixed(1)} r="1.6" fill="#f3ebda" />
      ))}
      <circle cx="42" cy="42" r="4" fill="#f3e3b8" className="fx-twinkle" />
    </svg>
  )
}

/** "Happy New Year" + the gold year, with a firework and confetti. Sits under the ✓ lines, never over the photos. */
function NewYearMark() {
  const year = newYearNumber()
  return (
    <div className="pointer-events-none relative mt-10 flex max-w-[440px] items-center gap-4 border-t border-gold-500/35 pt-6 sm:gap-5" role="img" aria-label={`Happy New Year ${year}`}>
      <FireworkBurst className="fx-twinkle size-16 flex-none sm:size-[84px]" />
      <div>
        <p className="text-sm font-semibold tracking-[0.2em] text-gold-200 uppercase">Happy New Year</p>
        <p
          className="font-display mt-3 bg-clip-text text-[60px] leading-[0.9] font-semibold text-transparent sm:text-[76px]"
          style={{ backgroundImage: 'linear-gradient(180deg, #f3e3b8 0%, #bc9e62 55%, #8a6d36 100%)' }}
        >
          {year}
        </p>
      </div>
      <svg viewBox="0 0 120 60" className="absolute -top-3.5 right-0 w-[120px] sm:-right-6" aria-hidden>
        <rect x="10" y="10" width="5" height="12" fill="#bc9e62" transform="rotate(25 12 16)" />
        <circle cx="38" cy="40" r="3" fill="#c0392b" />
        <rect x="58" y="6" width="5" height="12" fill="#e6d5b0" transform="rotate(-30 60 12)" />
        <circle cx="84" cy="30" r="2.5" fill="#f3ebda" className="fx-twinkle" />
        <path d="M96 8 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" fill="#bc9e62" className="fx-twinkle" />
        <rect x="104" y="40" width="4" height="10" fill="#c0392b" transform="rotate(40 106 45)" />
      </svg>
    </div>
  )
}

/** Light snow (Christmas) or twinkling gold sparks (New Year) across the hero. Sits behind the hero's text and buttons. */
export function HeroSky() {
  const season = useSeason()
  if (!season) return null
  if (season === 'christmas') {
    const flakes = [6, 15, 24, 33, 42, 51, 60, 69, 78, 87, 95]
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        {flakes.map((left, i) => (
          <span
            key={left}
            className="fx-snow absolute -top-3 rounded-full bg-white/85"
            style={{ left: `${left}%`, width: 3 + (i % 3), height: 3 + (i % 3), animationDuration: `${9 + (i % 5) * 1.3}s`, animationDelay: `${-(i * 1.7) % 12}s` }}
          />
        ))}
      </div>
    )
  }
  const sparks = [
    [70, 6],
    [86, 14],
    [60, 26],
    [93, 38],
    [12, 88],
    [46, 94],
    [30, 10],
  ]
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {sparks.map(([left, top], i) => (
        <span key={i} className="fx-twinkle absolute size-1 rounded-full bg-gold-200" style={{ left: `${left}%`, top: `${top}%`, animationDelay: `${-i * 0.4}s` }} />
      ))}
    </div>
  )
}

/**
 * The tree (Christmas) or the gold year (New Year).
 * Christmas: tree under the buttons on phones, in the hero's corner on large screens.
 * New Year: always under the ✓ lines on the left (phones and large screens), so it never covers the photos.
 */
export function HeroOrnament({ placement }: { placement: 'inline' | 'corner' }) {
  const season = useSeason()
  if (!season) return null
  if (season === 'newyear') return placement === 'inline' ? <NewYearMark /> : null
  if (placement === 'inline') {
    return (
      <div className="pointer-events-none mt-6 flex justify-end lg:hidden">
        <ChristmasTree className="h-[120px] w-[90px]" />
      </div>
    )
  }
  return (
    <div className="pointer-events-none absolute right-6 bottom-6 z-10 hidden lg:block">
      <ChristmasTree className="h-[200px] w-[150px] drop-shadow-lg" />
    </div>
  )
}

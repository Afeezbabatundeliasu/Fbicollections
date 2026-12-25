import type { ReactNode } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { cn } from '@/lib/utils'

/**
 * Brand rule: always the supplied logo file (public/logo.png — gold mark on a
 * white circle), min 40px, never recoloured or redrawn. The circle carries its
 * own white background, so it reads on ivory and on ink alike.
 */
/** badge: an extra drawn on top of the logo, e.g. the seasonal Santa hat (the logo image itself never changes) */
export function Logo({ size = 44, withWordmark = true, className, badge }: { size?: number; withWordmark?: boolean; className?: string; badge?: ReactNode }) {
  const px = Math.max(40, size)
  return (
    <Link href="/" className={cn('inline-flex min-h-11 items-center gap-3', className)} aria-label="FBI Collections — home">
      <span className="relative shrink-0">
        <Image src="/logo.png" alt="" width={px} height={px} className="block rounded-full" priority />
        {badge}
      </span>
      {withWordmark && <span className="font-display text-lg tracking-[0.12em] uppercase">FBI Collections</span>}
    </Link>
  )
}

import Image from 'next/image'
import Link from 'next/link'
import { cn } from '@/lib/utils'

/**
 * Brand rule: always the supplied logo file (public/logo.png — gold mark on a
 * white circle), min 40px, never recoloured or redrawn. The circle carries its
 * own white background, so it reads on ivory and on ink alike.
 */
export function Logo({ size = 44, withWordmark = true, className }: { size?: number; withWordmark?: boolean; className?: string }) {
  const px = Math.max(40, size)
  return (
    <Link href="/" className={cn('inline-flex min-h-11 items-center gap-3', className)} aria-label="FBI Collections — home">
      <Image src="/logo.png" alt="" width={px} height={px} className="shrink-0 rounded-full" priority />
      {withWordmark && <span className="font-display text-lg tracking-[0.12em] uppercase">FBI Collections</span>}
    </Link>
  )
}

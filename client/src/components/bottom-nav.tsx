'use client'

import { Heart, Home, LayoutGrid, ShoppingBag, User } from 'lucide-react'
import { motion } from 'motion/react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { CountBadge } from '@/components/motion'
import { useCurrentUser } from '@/features/auth/use-auth'
import { useCart } from '@/features/cart/cart-store'
import { cn } from '@/lib/utils'

/**
 * Mobile tab bar (84px incl. safe area). Hidden on product pages, where the
 * sticky add-to-bag bar takes this space, and in checkout.
 */
export function BottomNav() {
  const pathname = usePathname()
  const { itemCount, hydrated, setOpen } = useCart()
  const { isAuthenticated } = useCurrentUser()

  if (pathname.startsWith('/products/') || pathname.startsWith('/checkout')) return null

  const items = [
    { href: '/', label: 'Home', icon: Home, active: pathname === '/' },
    { href: '/shop', label: 'Shop', icon: LayoutGrid, active: pathname.startsWith('/shop') || pathname.startsWith('/search') },
    { href: '/wishlist', label: 'Saved', icon: Heart, active: pathname.startsWith('/wishlist') },
    { href: isAuthenticated ? '/account' : '/auth/login', label: 'Account', icon: User, active: pathname.startsWith('/account') },
  ]

  return (
    // left-0 + w-full + max-w-[100vw] + contain:paint: the bar can never be (or paint) wider than the
    // screen — its sliding gold marker and the cart badge used to poke past the right edge,
    // which let phones drag the page sideways.
    <nav aria-label="Primary" className="pb-safe fixed bottom-0 left-0 z-40 w-full max-w-[100vw] overflow-hidden border-t border-border bg-surface [contain:paint] md:hidden">
      <ul className="grid h-16 grid-cols-5 [&>li]:min-w-0">
        {items.slice(0, 2).map(item => (
          <NavItem key={item.href} {...item} />
        ))}
        <li>
          <button type="button" onClick={() => setOpen(true)} className="flex h-full w-full min-w-0 flex-col items-center justify-center gap-1 text-[11px]">
            <span className="relative">
              <ShoppingBag className="size-5" aria-hidden />
              {hydrated && itemCount > 0 && (
                <CountBadge
                  count={itemCount}
                  className="absolute -top-2 -right-2.5 flex min-w-5 items-center justify-center rounded-full bg-accent px-1 text-[11px] leading-5 font-medium text-ink-900"
                />
              )}
            </span>
            Cart
          </button>
        </li>
        {items.slice(2).map(item => (
          <NavItem key={item.href} {...item} />
        ))}
      </ul>
    </nav>
  )
}

function NavItem({ href, label, icon: Icon, active }: { href: string; label: string; icon: typeof Home; active: boolean }) {
  return (
    <li>
      <Link
        href={href}
        aria-current={active ? 'page' : undefined}
        className={cn('relative flex h-full min-w-0 flex-col items-center justify-center gap-1 overflow-hidden text-[11px] transition-colors', active ? 'font-medium text-foreground' : 'text-muted-foreground')}
      >
        {/* Gold bar slides between tabs */}
        {/* Gold marker fades in on the active tab (a spring sliding across tabs overshot the screen edge) */}
        {active && <motion.span initial={{ opacity: 0, scaleX: 0.4 }} animate={{ opacity: 1, scaleX: 1 }} transition={{ duration: 0.25 }} className="absolute top-0 h-0.5 w-8 rounded-full bg-gold-500" />}
        <Icon className={cn('size-5', active && 'stroke-[2.25]')} aria-hidden />
        <span className="max-w-full truncate">{label}</span>
      </Link>
    </li>
  )
}

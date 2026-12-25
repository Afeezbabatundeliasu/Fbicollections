'use client'

import { ArrowLeft, ChevronRight, Heart, Info, LayoutDashboard, Lock, LogOut, Menu, MessageCircle, MessageSquare, Search, ShoppingBag, Truck, User } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { AccountMenu } from '@/components/account-menu'
import { Logo } from '@/components/logo'
import { LogoBadge } from '@/components/seasonal/decorations'
import { useSeason } from '@/components/seasonal/use-season'
import { seasonMessage } from '@/lib/season'
import { CountBadge, EASE } from '@/components/motion'
import { Sheet } from '@/components/ui/sheet'
import { useCurrentUser, useLogout } from '@/features/auth/use-auth'
import { useCart } from '@/features/cart/cart-store'
import { useHomepage } from '@/features/content/use-homepage'
import { OCCASIONS } from '@/features/products/types'
import { useCategories } from '@/features/products/use-products'
import { CATEGORY_IMAGES } from '@/lib/category-images'
import { SITE } from '@/lib/constants'
import { cloudinaryLoader } from '@/lib/image'
import { cn } from '@/lib/utils'
import { DEFAULT_ANNOUNCEMENTS } from '@/lib/home-defaults'

/** Figma 02 main menu. `mega` items open the shared mega menu on hover/focus. */
const NAV = [
  { href: '/shop?category=new-in', label: 'New In' },
  { href: '/shop?category=dresses', label: 'Dresses', mega: true },
  { href: '/shop?category=tops', label: 'Tops', mega: true },
  { href: '/shop?category=bottoms', label: 'Bottoms', mega: true },
  { href: '/shop?category=sets', label: 'Sets', mega: true },
  { href: '/shop?onSale=true', label: 'Sale' },
  { href: '/lookbook', label: 'Lookbook' },
]


/** Message comes from Admin → Content & banners (published); the rest rotate after it. */
function AnnouncementBar() {
  const { data: content } = useHomepage()
  // First line + extra rotating lines from Admin → Content; built-in lines until content loads
  const a = content?.announcement
  const base = a ? (a.enabled ? [a.message, ...(a.messages ?? DEFAULT_ANNOUNCEMENTS.slice(1))].map(x => x?.trim()).filter(Boolean) : []) : DEFAULT_ANNOUNCEMENTS
  // Seasonal line (Admin → Content → Seasonal decorations) goes first while its season is on
  const festive = seasonMessage(content?.seasonal, useSeason())
  const items = festive ? [festive, ...base] : base
  const [i, setI] = useState(0)
  useEffect(() => {
    if (items.length < 2) return
    const t = setInterval(() => setI(n => (n + 1) % items.length), 4500)
    return () => clearInterval(t)
  }, [items.length])
  if (!items.length) return null
  return (
    <div className="relative h-8 overflow-hidden bg-ink-900 text-xs text-white" aria-live="off">
      <AnimatePresence mode="wait" initial={false}>
        <motion.p
          key={i}
          initial={{ y: 16, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -16, opacity: 0 }}
          transition={{ duration: 0.35, ease: EASE }}
          className="absolute inset-0 flex items-center justify-center px-4 text-center"
        >
          {items[i % items.length]}
        </motion.p>
      </AnimatePresence>
    </div>
  )
}

function SearchBox({ onDone, autoFocus }: { onDone?: () => void; autoFocus?: boolean }) {
  const router = useRouter()
  const [q, setQ] = useState('')
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!q.trim()) return
    router.push(`/search?q=${encodeURIComponent(q.trim())}`)
    onDone?.()
  }
  return (
    <form role="search" onSubmit={submit} className="relative w-full">
      <label htmlFor="site-search" className="sr-only">
        Search products
      </label>
      <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <input
        id="site-search"
        type="search"
        enterKeyHint="search"
        autoFocus={autoFocus}
        value={q}
        onChange={e => setQ(e.target.value)}
        placeholder="Search dresses, tops, sets…"
        className="h-11 w-full rounded-full border border-ink-200 bg-surface pr-4 pl-11 text-base focus-visible:border-ring focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25"
      />
    </form>
  )
}

export function SiteHeader() {
  const pathname = usePathname()
  const { itemCount, hydrated, setOpen } = useCart()
  const { user, isAuthenticated, isStaff } = useCurrentUser()
  const logout = useLogout()
  const { data: categories } = useCategories()
  const { data: content } = useHomepage()
  const [menuOpen, setMenuOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [megaOpen, setMegaOpen] = useState(false)
  const closeTimer = useRef<ReturnType<typeof setTimeout>>(undefined)

  // Close menus on navigation
  useEffect(() => {
    setMegaOpen(false)
    setMenuOpen(false)
  }, [pathname])

  const openMega = () => {
    clearTimeout(closeTimer.current)
    setMegaOpen(true)
  }
  const closeMegaSoon = () => {
    clearTimeout(closeTimer.current)
    closeTimer.current = setTimeout(() => setMegaOpen(false), 150)
  }

  const parents = (categories ?? []).filter(c => !c.parentId)
  const childrenOf = (slug: string) => {
    const p = parents.find(x => x.slug === slug)
    return p ? (categories ?? []).filter(c => c.parentId === p.id).sort((a, b) => a.sort - b.sort) : []
  }
  const accountHref = isAuthenticated ? '/account' : `/auth/login?redirect=${encodeURIComponent(pathname)}`

  // Checkout gets a distraction-free header (Figma 07): back · logo · secure
  if (pathname === '/checkout') {
    return (
      <header className="border-b border-border bg-ivory">
        <div className="mx-auto grid h-16 max-w-6xl grid-cols-3 items-center px-4 lg:h-[72px] lg:px-8">
          <Link href="/cart" className="flex min-h-11 items-center gap-2 text-sm">
            <ArrowLeft className="size-4" aria-hidden /> <span className="max-sm:sr-only underline underline-offset-4">Back to cart</span>
          </Link>
          <Logo className="justify-self-center" withWordmark={false} size={44} />
          <p className="flex items-center justify-self-end gap-1.5 text-sm text-success-700">
            <Lock className="size-4" aria-hidden /> <span className="sm:hidden">Secure</span>
            <span className="max-sm:hidden">Secure checkout</span>
          </p>
        </div>
      </header>
    )
  }

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-ivory/95 backdrop-blur supports-[backdrop-filter]:bg-ivory/85" onMouseLeave={closeMegaSoon} onKeyDown={e => e.key === 'Escape' && setMegaOpen(false)}>
      <AnnouncementBar />
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-4 lg:h-[72px] lg:px-8">
        {/* Mobile: logo left · icons · hamburger at the far right. Desktop unchanged. */}
        <Logo withWordmark={false} size={48} badge={<LogoBadge size={48} />} />

        <nav aria-label="Main" className="ml-auto hidden lg:block">
          <ul className="flex items-center">
            {NAV.map(item => (
              <li key={item.href} onMouseEnter={item.mega ? openMega : closeMegaSoon}>
                <Link
                  href={item.href}
                  onFocus={item.mega ? openMega : undefined}
                  aria-expanded={item.mega ? megaOpen : undefined}
                  aria-controls={item.mega ? 'mega-menu' : undefined}
                  className={cn(
                    'relative flex h-11 items-center px-3 text-sm tracking-wide hover:text-brand-text',
                    "after:absolute after:inset-x-3 after:bottom-2 after:h-px after:origin-left after:scale-x-0 after:bg-current after:transition-transform after:duration-300 after:content-[''] hover:after:scale-x-100",
                    item.label === 'Sale' && 'text-error-700'
                  )}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="ml-auto flex items-center lg:ml-4">
          <button type="button" className="flex size-11 items-center justify-center" onClick={() => setSearchOpen(true)} aria-label="Search">
            <Search className="size-5" />
          </button>
          <Link href="/wishlist" className="hidden size-11 items-center justify-center md:flex" aria-label="Wishlist">
            <Heart className="size-5" />
          </Link>
          <AccountMenu />
          <button type="button" onClick={() => setOpen(true)} className="relative flex size-11 items-center justify-center" aria-label={`Cart, ${itemCount} items`}>
            <ShoppingBag className="size-5" />
            {hydrated && itemCount > 0 && (
              <CountBadge count={itemCount} className="absolute top-1 right-0.5 flex min-w-5 items-center justify-center rounded-full bg-accent px-1 text-[11px] leading-5 font-medium text-ink-900" />
            )}
          </button>
          <button
            type="button"
            className="-mr-2 flex size-11 items-center justify-center lg:hidden"
            onClick={() => setMenuOpen(true)}
            aria-label="Open menu"
            aria-expanded={menuOpen}
          >
            <Menu className="size-6" />
          </button>
        </div>
      </div>

      {/* Mega menu (desktop) — Figma 02 */}
      <AnimatePresence>
        {megaOpen && (
          <motion.div
            id="mega-menu"
            role="region"
            aria-label="Shop menu"
            onMouseEnter={openMega}
            onClick={e => (e.target as HTMLElement).closest('a') && setMegaOpen(false)}
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: EASE }}
            className="absolute inset-x-0 top-full hidden border-t border-gold-200 bg-ivory shadow-lg lg:block"
          >
            <div className="mx-auto grid max-w-7xl grid-cols-[1fr_1fr_1fr_1fr_1.6fr] gap-8 px-8 py-8">
              {[
                { title: 'Dresses', slug: 'dresses', items: childrenOf('dresses') },
                { title: 'Tops', slug: 'tops', items: childrenOf('tops') },
                { title: 'Bottoms & sets', slug: 'bottoms', items: [...childrenOf('bottoms'), ...childrenOf('sets')] },
              ].map(col => (
                <div key={col.title}>
                  <Link href={`/shop?category=${col.slug}`} className="text-overline text-brand-text hover:underline">
                    {col.title}
                  </Link>
                  <ul className="mt-3">
                    {col.items.map(c => (
                      <li key={c.id}>
                        <Link href={`/shop?category=${c.slug}`} className="flex min-h-10 items-center text-[15px] hover:text-brand-text">
                          {c.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              <div>
                <p className="text-overline text-brand-text">Shop by occasion</p>
                <ul className="mt-3">
                  {OCCASIONS.map(o => (
                    <li key={o}>
                      <Link href={`/shop?occasion=${encodeURIComponent(o)}`} className="flex min-h-10 items-center text-[15px] hover:text-brand-text">
                        {o}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="grid grid-cols-2 gap-4">
                {[
                  { title: content?.lookbook.title || 'The Lagos Edit', href: '/lookbook', image: content?.lookbook.imageUrl || CATEGORY_IMAGES.dresses },
                  { title: 'Co-ords & sets', href: '/shop?category=sets', image: CATEGORY_IMAGES.sets },
                ].map(card => (
                  <Link key={card.href} href={card.href} className="group">
                    <div className="relative aspect-[4/5] overflow-hidden rounded-sm bg-image">
                      {card.image && <Image src={card.image} alt="" fill sizes="200px" loader={cloudinaryLoader} className="object-cover transition-transform duration-500 group-hover:scale-105" />}
                    </div>
                    <p className="mt-2 font-display text-lg">{card.title}</p>
                    <p className="text-xs underline underline-offset-4">Shop now</p>
                  </Link>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <Sheet open={searchOpen} onOpenChange={setSearchOpen} title="Search" side="bottom">
        <SearchBox autoFocus onDone={() => setSearchOpen(false)} />
      </Sheet>

      {/* Mobile menu — Figma 02 right */}
      {/* Opens from the right, the same side as the hamburger */}
      <Sheet open={menuOpen} onOpenChange={setMenuOpen} title="Menu" side="right">
        <SearchBox onDone={() => setMenuOpen(false)} />
        <nav aria-label="Mobile" className="mt-4" onClick={e => (e.target as HTMLElement).closest('a') && setMenuOpen(false)}>
          <ul className="border-t border-border">
            {NAV.map(item => {
              const kids = item.mega ? childrenOf(item.href.split('=')[1]) : []
              return (
                <li key={item.href} className="border-b border-border">
                  {kids.length ? (
                    <details className="group">
                      <summary className={cn('flex h-14 cursor-pointer list-none items-center justify-between font-medium')}>
                        {item.label}
                        <ChevronRight className="size-4 transition-transform group-open:rotate-90" aria-hidden />
                      </summary>
                      <ul className="pb-3 pl-3">
                        <li>
                          <Link href={item.href} className="flex min-h-11 items-center text-sm">
                            All {item.label.toLowerCase()}
                          </Link>
                        </li>
                        {kids.map(c => (
                          <li key={c.id}>
                            <Link href={`/shop?category=${c.slug}`} className="flex min-h-11 items-center text-sm">
                              {c.name}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </details>
                  ) : (
                    <Link href={item.href} className={cn('flex h-14 items-center justify-between font-medium', item.label === 'Sale' && 'text-error-700')}>
                      {item.label}
                      <ChevronRight className="size-4" aria-hidden />
                    </Link>
                  )}
                </li>
              )
            })}
          </ul>
          <ul className="mt-6 flex flex-col text-sm">
            <li>
              <Link href={accountHref} className="flex h-11 items-center gap-3">
                <User className="size-4" aria-hidden /> {isAuthenticated ? `My account · ${user?.fullname.split(' ')[0]}` : 'Sign in or create an account'}
              </Link>
            </li>
            <li>
              <Link href="/track-order" className="flex h-11 items-center gap-3">
                <Truck className="size-4" aria-hidden /> Track an order
              </Link>
            </li>
            <li>
              <Link href="/help/delivery" className="flex h-11 items-center gap-3">
                <Info className="size-4" aria-hidden /> Help &amp; FAQs
              </Link>
            </li>
            <li>
              <a href={`mailto:${SITE.supportEmail}`} className="flex h-11 items-center gap-3">
                <MessageSquare className="size-4" aria-hidden /> Contact us
              </a>
            </li>
            {isStaff && (
              <li>
                <Link href="/admin" className="flex h-11 items-center gap-3">
                  <LayoutDashboard className="size-4" aria-hidden /> Admin dashboard
                </Link>
              </li>
            )}
            {isAuthenticated && (
              <li>
                <button type="button" className="flex h-11 items-center gap-3" onClick={() => { logout.mutate(); setMenuOpen(false) }}>
                  <LogOut className="size-4" aria-hidden /> Sign out
                </button>
              </li>
            )}
          </ul>
          <a href={`https://wa.me/${SITE.whatsapp.replace(/\D/g, '')}`} target="_blank" rel="noreferrer" className="mt-8 flex items-center gap-3 rounded-sm bg-surface p-3 text-sm">
            <MessageCircle className="size-5 text-success-700" aria-hidden />
            <span>
              <span className="block font-medium">Need a hand? Chat with customer care</span>
              <span className="block text-xs text-muted-foreground">WhatsApp {SITE.whatsapp} · 9am–7pm</span>
            </span>
          </a>
        </nav>
      </Sheet>
    </header>
  )
}

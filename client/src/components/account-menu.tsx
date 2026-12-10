'use client'

import { ChevronDown, Heart, LayoutDashboard, LogIn, LogOut, MapPin, Package, User, UserPlus } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { EASE } from '@/components/motion'
import { useCurrentUser, useLogout } from '@/features/auth/use-auth'
import { cloudinaryLoader } from '@/lib/image'
import { cn } from '@/lib/utils'

type Item = { href: string; label: string; icon: typeof User }

const SIGNED_IN: Item[] = [
  { href: '/account', label: 'My profile', icon: User },
  { href: '/account/orders', label: 'Orders & tracking', icon: Package },
  { href: '/account/addresses', label: 'Addresses', icon: MapPin },
  { href: '/wishlist', label: 'Saved items', icon: Heart },
]

/**
 * Profile icon in the desktop header → dropdown menu (mobile uses the drawer).
 * Follows the WAI-ARIA menu button pattern: Enter/Space/↓ opens and focuses the
 * first item, ↑/↓/Home/End move, Esc closes and returns focus, Tab or a click
 * outside closes.
 */
export function AccountMenu() {
  const pathname = usePathname()
  const router = useRouter()
  const { user, isAuthenticated, isStaff } = useCurrentUser()
  const logout = useLogout()
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const menuId = useId()

  const items = () => Array.from(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])
  const focusItem = (i: number) => {
    const list = items()
    if (list.length) list[(i + list.length) % list.length].focus()
  }

  // Close on navigation and on clicks outside
  useEffect(() => setOpen(false), [pathname])
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  // Keyboard opening focuses an item once the menu has rendered
  const pendingFocus = useRef<number | null>(null)
  useEffect(() => {
    if (open && pendingFocus.current !== null) {
      focusItem(pendingFocus.current)
      pendingFocus.current = null
    }
    // focusItem only reads the DOM; re-running when it changes identity isn't needed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const openAndFocus = (index: number) => {
    pendingFocus.current = index
    setOpen(true)
  }

  const onButtonKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      openAndFocus(0)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      openAndFocus(-1)
    }
  }

  const onMenuKey = (e: KeyboardEvent) => {
    const list = items()
    const i = list.indexOf(document.activeElement as HTMLElement)
    const moves: Record<string, number> = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: -1 }
    if (e.key in moves) {
      e.preventDefault()
      focusItem(moves[e.key])
    } else if (e.key === 'Escape') {
      e.preventDefault()
      setOpen(false)
      buttonRef.current?.focus()
    } else if (e.key === 'Tab') {
      setOpen(false)
    }
  }

  const signOut = () => {
    setOpen(false)
    logout.mutate(undefined, { onSettled: () => router.replace('/') })
  }

  const firstName = user?.fullname.split(' ')[0]
  const loginHref = `/auth/login?redirect=${encodeURIComponent(pathname)}`
  const itemClass = 'flex min-h-11 w-full items-center gap-3 px-4 text-left text-sm outline-none hover:bg-gold-50 focus-visible:bg-gold-50'

  return (
    <div ref={rootRef} className="relative hidden md:block">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen(o => !o)}
        onKeyDown={onButtonKey}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={isAuthenticated ? `Account menu for ${firstName}` : 'Account menu'}
        className="flex h-11 items-center gap-1 px-2"
      >
        {user?.avatarUrl ? (
          <Image loader={cloudinaryLoader} src={user.avatarUrl} alt="" width={28} height={28} className="size-7 rounded-full object-cover" />
        ) : (
          <User className="size-5" />
        )}
        <ChevronDown className={cn('size-3.5 transition-transform duration-200', open && 'rotate-180')} aria-hidden />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            ref={menuRef}
            id={menuId}
            role="menu"
            aria-label="Account"
            onKeyDown={onMenuKey}
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.16, ease: EASE }}
            className="absolute top-full right-0 z-50 mt-2 w-64 origin-top-right overflow-hidden rounded-sm border border-border bg-surface py-2 shadow-lg"
          >
            {isAuthenticated && user ? (
              <>
                <div className="border-b border-border px-4 pt-1 pb-3" role="presentation">
                  <p className="truncate font-medium">Hi, {firstName}</p>
                  <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                </div>
                <div className="py-1" role="presentation">
                  {SIGNED_IN.map(({ href, label, icon: Icon }) => (
                    <Link key={href} href={href} role="menuitem" tabIndex={-1} className={cn(itemClass, pathname === href && 'font-medium')} onClick={() => setOpen(false)}>
                      <Icon className="size-4 text-gold-700" aria-hidden /> {label}
                    </Link>
                  ))}
                  {isStaff && (
                    <Link href="/admin" role="menuitem" tabIndex={-1} className={itemClass} onClick={() => setOpen(false)}>
                      <LayoutDashboard className="size-4 text-gold-700" aria-hidden /> Admin dashboard
                    </Link>
                  )}
                </div>
                <div className="border-t border-border pt-1" role="presentation">
                  <button type="button" role="menuitem" tabIndex={-1} className={itemClass} onClick={signOut} disabled={logout.isPending}>
                    <LogOut className="size-4" aria-hidden /> {logout.isPending ? 'Signing out…' : 'Sign out'}
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="px-4 pt-1 pb-3 text-sm text-muted-foreground" role="presentation">
                  Sign in to track orders and checkout faster.
                </p>
                <Link href={loginHref} role="menuitem" tabIndex={-1} className={itemClass} onClick={() => setOpen(false)}>
                  <LogIn className="size-4 text-gold-700" aria-hidden /> Sign in
                </Link>
                <Link href="/auth/register" role="menuitem" tabIndex={-1} className={itemClass} onClick={() => setOpen(false)}>
                  <UserPlus className="size-4 text-gold-700" aria-hidden /> Create an account
                </Link>
                <Link href="/wishlist" role="menuitem" tabIndex={-1} className={itemClass} onClick={() => setOpen(false)}>
                  <Heart className="size-4 text-gold-700" aria-hidden /> Saved items
                </Link>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

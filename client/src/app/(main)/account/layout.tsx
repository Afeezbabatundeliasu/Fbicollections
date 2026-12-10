'use client'

import { Heart, LogOut, MapPin, Package, User } from 'lucide-react'
import { motion } from 'motion/react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import type { ReactNode } from 'react'
import { RequireAuth } from '@/components/require-auth'
import { useCurrentUser, useLogout } from '@/features/auth/use-auth'
import { cn } from '@/lib/utils'

const TABS = [
  { href: '/account', label: 'Profile', icon: User },
  { href: '/account/orders', label: 'Orders', icon: Package },
  { href: '/account/addresses', label: 'Addresses', icon: MapPin },
  { href: '/wishlist', label: 'Wishlist', icon: Heart },
]

export default function AccountLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const { user } = useCurrentUser()
  const logout = useLogout()

  return (
    <RequireAuth>
      <div className="mx-auto max-w-6xl px-4 py-8 lg:px-8">
        <p className="text-overline text-brand-text">My account</p>
        <h1 className="mt-1 text-4xl">Hello, {user?.fullname.split(' ')[0]}</h1>

        <div className="mt-6 grid gap-8 md:grid-cols-[220px_1fr]">
          <nav aria-label="Account" className="no-scrollbar -mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
            <ul className="flex gap-2 md:flex-col md:gap-1">
              {TABS.map(({ href, label, icon: Icon }) => {
                const active = href === '/account' ? pathname === href : pathname.startsWith(href)
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      aria-current={active ? 'page' : undefined}
                      className={cn('relative flex h-11 items-center gap-2 rounded-sm px-3 text-sm whitespace-nowrap transition-colors', active ? 'text-white' : 'hover:bg-ink-100')}
                    >
                      {active && <motion.span layoutId="account-tab" className="absolute inset-0 rounded-sm bg-ink-900" transition={{ type: 'spring', stiffness: 420, damping: 36 }} />}
                      <Icon className="relative size-4" aria-hidden /> <span className="relative">{label}</span>
                    </Link>
                  </li>
                )
              })}
              <li>
                <button
                  type="button"
                  onClick={() => logout.mutate(undefined, { onSettled: () => router.replace('/') })}
                  className="flex h-11 items-center gap-2 rounded-sm px-3 text-sm whitespace-nowrap text-error-700 hover:bg-error-50"
                >
                  <LogOut className="size-4" aria-hidden /> Sign out
                </button>
              </li>
            </ul>
          </nav>
          <div>{children}</div>
        </div>
      </div>
    </RequireAuth>
  )
}

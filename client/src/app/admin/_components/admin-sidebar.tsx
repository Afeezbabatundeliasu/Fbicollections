'use client'

import { ExternalLink, LogOut } from 'lucide-react'
import { motion } from 'motion/react'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import { useLogout } from '@/features/auth/use-auth'
import type { AdminMe } from '@/features/admin/api'
import { useClickOutside } from '@/hooks/use-click-outside'
import { cn } from '@/lib/utils'
import { ADMIN_NAV, initials, isActivePath } from './admin-nav'

/** Dark sidebar (Figma A01): brand block, permission-filtered nav with badges, profile card. */
export function AdminSidebar({ me, onNavigate }: { me: AdminMe | undefined; onNavigate?: () => void }) {
  const pathname = usePathname()
  const items = ADMIN_NAV.filter(item => !item.permission || me?.permissions.includes(item.permission))

  return (
    <div className="flex h-full flex-col bg-ink-900 text-ink-200">
      <Link href="/admin" onClick={onNavigate} className="flex items-center gap-3 px-5 py-5">
        <Image src="/logo.png" alt="" width={44} height={44} className="rounded-full" />
        <span className="leading-tight">
          <span className="block text-sm font-medium text-white">FBI Collections</span>
          <span className="block text-xs text-ink-300">Store admin</span>
        </span>
      </Link>

      <nav aria-label="Admin" className="flex-1 overflow-y-auto px-3 pb-4">
        <ul className="flex flex-col gap-0.5">
          {!me
            ? Array.from({ length: 9 }, (_, i) => (
                <li key={i} className="mx-3 my-3 h-4 rounded-sm bg-ink-800" aria-hidden />
              ))
            : items.map(({ href, label, icon: Icon, badge }) => {
                const active = isActivePath(pathname, href)
                const count = badge ? me.badges[badge] : 0
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      onClick={onNavigate}
                      aria-current={active ? 'page' : undefined}
                      className={cn('relative flex h-11 items-center gap-3 rounded-sm px-3 text-sm transition-colors', active ? 'text-gold-500' : 'hover:bg-ink-800 hover:text-white')}
                    >
                      {active && <motion.span layoutId="admin-nav" className="absolute inset-0 rounded-sm bg-ink-800" transition={{ type: 'spring', stiffness: 420, damping: 36 }} />}
                      <Icon className="relative size-[18px]" aria-hidden />
                      <span className="relative flex-1">{label}</span>
                      {count > 0 && (
                        <span className="relative min-w-6 rounded-full bg-gold-500 px-1.5 text-center text-[11px] leading-5 font-medium text-ink-900" aria-label={`${count} need attention`}>
                          {count > 99 ? '99+' : count}
                        </span>
                      )}
                    </Link>
                  </li>
                )
              })}
        </ul>
      </nav>

      <ProfileCard me={me} onNavigate={onNavigate} />
    </div>
  )
}

function ProfileCard({ me, onNavigate }: { me: AdminMe | undefined; onNavigate?: () => void }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const logout = useLogout()
  const router = useRouter()
  useClickOutside(ref, () => setOpen(false))

  return (
    <div ref={ref} className="relative p-3">
      {open && (
        <div className="absolute inset-x-3 bottom-[calc(100%-4px)] overflow-hidden rounded-sm bg-surface text-sm text-foreground shadow-lg" role="menu">
          <Link href="/" onClick={onNavigate} className="flex h-11 items-center gap-2 px-4 hover:bg-ink-100" role="menuitem">
            <ExternalLink className="size-4" aria-hidden /> View store
          </Link>
          <button
            type="button"
            role="menuitem"
            className="flex h-11 w-full items-center gap-2 px-4 text-error-700 hover:bg-error-50"
            onClick={() => logout.mutate(undefined, { onSettled: () => router.replace('/auth/login') })}
          >
            <LogOut className="size-4" aria-hidden /> Sign out
          </button>
        </div>
      )}
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex w-full items-center gap-3 rounded-sm bg-ink-800 px-3 py-2.5 text-left hover:bg-ink-700"
      >
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-gold-500 text-xs font-medium text-ink-900">{me ? initials(me.fullname) : ''}</span>
        <span className="min-w-0 leading-tight">
          <span className="block truncate text-sm font-medium text-white">{me?.fullname ?? '…'}</span>
          <span className="block text-xs text-ink-300">{me?.roleLabel}</span>
        </span>
      </button>
    </div>
  )
}

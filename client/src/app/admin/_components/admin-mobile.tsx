'use client'

import * as Dialog from '@radix-ui/react-dialog'
import { Menu, MoreHorizontal, Search } from 'lucide-react'
import { motion } from 'motion/react'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { Sheet } from '@/components/ui/sheet'
import type { AdminMe } from '@/features/admin/api'
import { cn } from '@/lib/utils'
import { ADMIN_NAV, findNavItem, isActivePath } from './admin-nav'
import { AdminSidebar } from './admin-sidebar'
import { GlobalSearch, NotificationsMenu } from './admin-topbar'

/** Mobile header (Figma A01 mobile): menu · logo · page title · search · bell, on ink. */
export function AdminMobileHeader({ me }: { me: AdminMe | undefined }) {
  const pathname = usePathname()
  const [drawer, setDrawer] = useState(false)
  const [search, setSearch] = useState(false)
  const title = findNavItem(pathname)?.title ?? 'Admin'

  return (
    <>
      <header className="sticky top-0 z-30 flex h-14 items-center gap-1 bg-ink-900 px-2 text-white lg:hidden">
        <button type="button" onClick={() => setDrawer(true)} className="flex size-11 items-center justify-center rounded-full hover:bg-ink-800" aria-label="Open admin menu">
          <Menu className="size-5" />
        </button>
        <Image src="/logo.png" alt="" width={32} height={32} className="rounded-full" />
        <p className="flex-1 truncate text-center font-medium">{title}</p>
        <button type="button" onClick={() => setSearch(true)} className="flex size-11 items-center justify-center rounded-full hover:bg-ink-800" aria-label="Search">
          <Search className="size-5" />
        </button>
        <NotificationsMenu dark />
      </header>

      {/* Full sidebar as a left drawer */}
      <Dialog.Root open={drawer} onOpenChange={setDrawer}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-ink-900/60 data-[state=closed]:animate-[fade-out_200ms_ease-in] data-[state=open]:animate-[fade-in_200ms_ease-out]" />
          <Dialog.Content className="fixed inset-y-0 left-0 z-50 w-[84%] max-w-xs data-[state=closed]:animate-[slide-out-left_200ms_ease-in] data-[state=open]:animate-[slide-in-left_240ms_var(--ease-out-soft)]">
            <Dialog.Title className="sr-only">Admin menu</Dialog.Title>
            <Dialog.Description className="sr-only">Navigate the store admin</Dialog.Description>
            <AdminSidebar me={me} onNavigate={() => setDrawer(false)} />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <Sheet open={search} onOpenChange={setSearch} title="Search" side="bottom">
        <GlobalSearch autoFocus className="max-w-none" onNavigate={() => setSearch(false)} />
        <div className="h-64" aria-hidden />
      </Sheet>
    </>
  )
}

/** Bottom tab bar: Home · Orders · Products · Customers · More (Figma). Tabs a role can't use are dropped. */
export function AdminTabBar({ me }: { me: AdminMe | undefined }) {
  const pathname = usePathname()
  const [more, setMore] = useState(false)
  const allowed = ADMIN_NAV.filter(item => !item.permission || me?.permissions.includes(item.permission))
  const tabs = allowed.filter(i => i.tab)
  const rest = allowed.filter(i => !i.tab)
  const moreActive = rest.some(i => isActivePath(pathname, i.href))

  return (
    <>
      <nav aria-label="Admin tabs" className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface lg:hidden">
        <ul className="grid h-16" style={{ gridTemplateColumns: `repeat(${tabs.length + (rest.length ? 1 : 0)}, minmax(0, 1fr))` }}>
          {tabs.map(({ href, label, icon: Icon, badge }) => {
            const active = isActivePath(pathname, href)
            const count = badge && me ? me.badges[badge] : 0
            return (
              <li key={href}>
                <Link href={href} aria-current={active ? 'page' : undefined} className={cn('relative flex h-full flex-col items-center justify-center gap-1 text-[11px]', active ? 'font-medium text-foreground' : 'text-muted-foreground')}>
                  {active && <motion.span layoutId="admin-tab" className="absolute top-0 h-0.5 w-8 rounded-full bg-gold-500" />}
                  <span className="relative">
                    <Icon className="size-5" aria-hidden />
                    {count > 0 && <span className="absolute -top-1.5 -right-2.5 min-w-4 rounded-full bg-gold-500 px-1 text-center text-[10px] leading-4 font-medium text-ink-900">{count}</span>}
                  </span>
                  {href === '/admin' ? 'Home' : label}
                </Link>
              </li>
            )
          })}
          {rest.length > 0 && (
            <li>
              <button type="button" onClick={() => setMore(true)} className={cn('relative flex h-full w-full flex-col items-center justify-center gap-1 text-[11px]', moreActive ? 'font-medium text-foreground' : 'text-muted-foreground')}>
                {moreActive && <motion.span layoutId="admin-tab" className="absolute top-0 h-0.5 w-8 rounded-full bg-gold-500" />}
                <MoreHorizontal className="size-5" aria-hidden />
                More
              </button>
            </li>
          )}
        </ul>
      </nav>

      <Sheet open={more} onOpenChange={setMore} title="More" side="bottom">
        <ul className="grid grid-cols-3 gap-2">
          {rest.map(({ href, label, icon: Icon, badge }) => {
            const count = badge && me ? me.badges[badge] : 0
            return (
              <li key={href}>
                <Link
                  href={href}
                  onClick={() => setMore(false)}
                  className={cn('relative flex h-24 flex-col items-center justify-center gap-2 rounded-sm border text-center text-xs', isActivePath(pathname, href) ? 'border-ink-900 bg-ivory' : 'border-border hover:bg-ivory')}
                >
                  <Icon className="size-5 text-gold-700" aria-hidden />
                  {label}
                  {count > 0 && <span className="absolute top-2 right-2 rounded-full bg-gold-500 px-1.5 text-[10px] leading-4 font-medium text-ink-900">{count}</span>}
                </Link>
              </li>
            )
          })}
        </ul>
      </Sheet>
    </>
  )
}

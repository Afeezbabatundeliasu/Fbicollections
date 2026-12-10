'use client'

import { Bell, Package, Search, Star, Store, Tag, TriangleAlert, User } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import Link from 'next/link'
import { useRef, useState } from 'react'
import { EASE } from '@/components/motion'
import { OrderStatusPill } from '@/components/order-parts'
import type { AdminMe } from '@/features/admin/api'
import { useAdminNotifications, useAdminSearch } from '@/features/admin/use-admin'
import { useClickOutside } from '@/hooks/use-click-outside'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { cn, formatDateTime, formatNaira } from '@/lib/utils'
import { Spinner } from '@/components/ui/spinner'
import { initials } from './admin-nav'

const pop = { initial: { opacity: 0, y: -6 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -6 }, transition: { duration: 0.18, ease: EASE } }

/** Desktop topbar (Figma A01): global search · View store · notifications · avatar. */
export function AdminTopbar({ me }: { me: AdminMe | undefined }) {
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-4 border-b border-border bg-ivory/95 px-8 backdrop-blur">
      <GlobalSearch />
      <div className="ml-auto flex items-center gap-2">
        <Link href="/" className="flex h-11 items-center gap-2 px-2 text-sm underline underline-offset-4 hover:text-brand-text">
          <Store className="size-4" aria-hidden /> View store
        </Link>
        <NotificationsMenu />
        <span className="flex size-9 items-center justify-center rounded-full bg-gold-500 text-xs font-medium text-ink-900" title={me ? `${me.fullname} · ${me.roleLabel}` : undefined}>
          {me ? initials(me.fullname) : ''}
        </span>
      </div>
    </header>
  )
}

export function GlobalSearch({ className, autoFocus, onNavigate }: { className?: string; autoFocus?: boolean; onNavigate?: () => void }) {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const debounced = useDebouncedValue(q.trim(), 250)
  const { data, isFetching } = useAdminSearch(debounced)
  useClickOutside(ref, () => setOpen(false))

  const close = () => {
    setOpen(false)
    setQ('')
    onNavigate?.()
  }
  const total = data ? data.orders.length + data.products.length + data.customers.length : 0
  const show = open && debounced.length >= 2

  return (
    <div ref={ref} className={cn('relative w-full max-w-sm', className)}>
      <label htmlFor="admin-search" className="sr-only">
        Search orders, products, customers
      </label>
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <input
        id="admin-search"
        type="search"
        autoFocus={autoFocus}
        value={q}
        onChange={e => {
          setQ(e.target.value)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        placeholder="Search orders, products, customers…"
        autoComplete="off"
        className="h-11 w-full rounded-sm border border-ink-200 bg-surface pr-9 pl-9 text-sm focus-visible:border-ring focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25"
      />
      {isFetching && <Spinner size="sm" tone="ink" label="Searching" className="absolute top-1/2 right-3 -translate-y-1/2" />}

      <AnimatePresence>
        {show && data && (
          <motion.div {...pop} className="absolute top-[calc(100%+6px)] z-40 w-full min-w-80 overflow-hidden rounded-sm border border-border bg-surface shadow-lg" role="listbox">
            {total === 0 ? (
              <p className="p-4 text-sm text-muted-foreground">No matches for “{debounced}”.</p>
            ) : (
              <div className="max-h-[60vh] overflow-y-auto py-1 text-sm">
                {data.orders.length > 0 && <GroupLabel>Orders</GroupLabel>}
                {data.orders.map(o => (
                  <ResultLink key={o.id} href={`/admin/orders/${o.id}`} onClick={close} icon={Package}>
                    <span className="flex-1">
                      <span className="font-medium">{o.orderNumber}</span> · {o.fullname}
                    </span>
                    <span className="tabular-nums">{formatNaira(o.total)}</span>
                    <OrderStatusPill status={o.status} />
                  </ResultLink>
                ))}
                {data.products.length > 0 && <GroupLabel>Products</GroupLabel>}
                {data.products.map(p => (
                  <ResultLink key={p.id} href={`/admin/products/${p.id}`} onClick={close} icon={Tag}>
                    <span className="flex-1">{p.name}</span>
                    <span className="tabular-nums">{formatNaira(p.price)}</span>
                    {!p.isActive && <span className="text-xs text-muted-foreground">Draft</span>}
                  </ResultLink>
                ))}
                {data.customers.length > 0 && <GroupLabel>Customers</GroupLabel>}
                {data.customers.map(c => (
                  <ResultLink key={c.id} href={`/admin/customers/${c.id}`} onClick={close} icon={User}>
                    <span className="flex-1">
                      {c.fullname} <span className="text-muted-foreground">· {c.email}</span>
                    </span>
                  </ResultLink>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

const GroupLabel = ({ children }: { children: string }) => <p className="text-overline px-4 pt-3 pb-1 text-muted-foreground">{children}</p>

function ResultLink({ href, onClick, icon: Icon, children }: { href: string; onClick: () => void; icon: typeof Package; children: React.ReactNode }) {
  return (
    <Link href={href} onClick={onClick} className="flex min-h-11 items-center gap-3 px-4 py-2 hover:bg-ivory focus-visible:bg-ivory">
      <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      {children}
    </Link>
  )
}

const KIND_ICON = { order: Package, stock: TriangleAlert, review: Star }

export function NotificationsMenu({ dark }: { dark?: boolean }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const { data } = useAdminNotifications()
  useClickOutside(ref, () => setOpen(false))
  const unread = data?.unread ?? 0

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
        aria-label={unread ? `Notifications, ${unread} new` : 'Notifications'}
        className={cn('relative flex size-11 items-center justify-center rounded-full', dark ? 'text-white hover:bg-ink-800' : 'hover:bg-ink-100')}
      >
        <Bell className="size-5" />
        {unread > 0 && <span className="absolute top-2.5 right-2.5 size-2 rounded-full bg-gold-500" aria-hidden />}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div {...pop} className="absolute right-0 z-40 mt-2 w-[min(360px,calc(100vw-24px))] overflow-hidden rounded-sm border border-border bg-surface text-foreground shadow-lg">
            <p className="border-b border-border px-4 py-3 text-sm font-medium">Notifications</p>
            {!data?.items.length ? (
              <p className="p-4 text-sm text-muted-foreground">You&apos;re all caught up.</p>
            ) : (
              <ul className="max-h-[60vh] divide-y divide-border overflow-y-auto">
                {data.items.map(n => {
                  const Icon = KIND_ICON[n.kind]
                  return (
                    <li key={n.id}>
                      <Link href={n.href} onClick={() => setOpen(false)} className="flex gap-3 px-4 py-3 text-sm hover:bg-ivory">
                        <Icon className={cn('mt-0.5 size-4 shrink-0', n.kind === 'stock' ? 'text-warning-700' : 'text-gold-700')} aria-hidden />
                        <span>
                          <span className="block font-medium">{n.title}</span>
                          <span className="block text-muted-foreground">{n.body}</span>
                          {n.at && <span className="block text-xs text-muted-foreground">{formatDateTime(n.at)}</span>}
                        </span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

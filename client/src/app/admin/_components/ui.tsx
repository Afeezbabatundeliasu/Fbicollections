'use client'

import { ChevronLeft, ChevronRight, Search, TrendingDown, TrendingUp, X } from 'lucide-react'
import { motion } from 'motion/react'
import Link from 'next/link'
import { useEffect, useId, useState, type ReactNode } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Sheet } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import type { PaymentState } from '@/features/admin/api'
import { ORDER_STATUS, type OrderStatus } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { initials } from './admin-nav'

/**
 * Admin UI kit (Figma A01–A10): one look for every module — white cards on
 * ivory, uppercase table heads, dot pills, Playfair numbers. Reuse these
 * instead of one-offs.
 */

// ───── Page layout ─────
export function PageHeader({ title, subtitle, actions, back }: { title: string; subtitle?: ReactNode; actions?: ReactNode; back?: { href: string; label: string } }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {back && (
          <Link href={back.href} className="mb-2 inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ChevronLeft className="size-4" aria-hidden /> {back.label}
          </Link>
        )}
        <h1 className="text-[28px] leading-tight lg:text-[32px]">{title}</h1>
        {subtitle && <div className="mt-1 text-sm text-muted-foreground">{subtitle}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function Card({ title, action, children, className, bodyClassName, id }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; bodyClassName?: string; id?: string }) {
  return (
    <section id={id} className={cn('rounded-md border border-border bg-surface', className)}>
      {(title || action) && (
        <div className="flex items-center justify-between gap-4 px-4 pt-4 sm:px-5 sm:pt-5">
          {typeof title === 'string' ? <h2 className="font-sans text-base font-semibold">{title}</h2> : title}
          {action}
        </div>
      )}
      <div className={cn('p-4 sm:p-5', bodyClassName)}>{children}</div>
    </section>
  )
}

export function CardLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="text-sm underline underline-offset-4 hover:text-brand-text">
      {children}
    </Link>
  )
}

// ───── KPIs ─────
export function StatCard({ label, value, change, changeSuffix = '% vs last period', hint }: { label: string; value: ReactNode; change?: number | null; changeSuffix?: string; hint?: string }) {
  const up = (change ?? 0) >= 0
  return (
    <div className="rounded-md border border-border bg-surface p-4 sm:p-5">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-2 font-display text-[26px] leading-none sm:text-[32px]">{value}</p>
      {change !== undefined && change !== null ? (
        <p className={cn('mt-3 flex items-center gap-1 text-xs', up ? 'text-success-700' : 'text-error-700')}>
          {up ? <TrendingUp className="size-3.5" aria-hidden /> : <TrendingDown className="size-3.5" aria-hidden />}
          {up ? '+' : ''}
          {change}
          {changeSuffix}
        </p>
      ) : (
        hint && <p className="mt-3 text-xs text-muted-foreground">{hint}</p>
      )}
    </div>
  )
}

// ───── Tabs with counts (animated underline) ─────
export function Tabs<T extends string>({ tabs, value, onChange, counts, id }: { tabs: { value: T; label: string }[]; value: T; onChange: (v: T) => void; counts?: Partial<Record<T, number>>; id: string }) {
  return (
    <div role="tablist" className="-mx-4 flex gap-1 overflow-x-auto border-b border-border px-4 sm:mx-0 sm:px-0">
      {tabs.map(t => {
        const active = t.value === value
        return (
          <button
            key={t.value}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(t.value)}
            className={cn('relative flex min-h-11 shrink-0 items-center gap-2 px-3 text-sm whitespace-nowrap', active ? 'font-medium text-foreground' : 'text-muted-foreground hover:text-foreground')}
          >
            {t.label}
            {counts?.[t.value] !== undefined && (
              <span className={cn('rounded-full px-2 py-0.5 text-xs', active ? 'bg-ink-900 text-white' : 'bg-ink-100 text-ink-700')}>{counts[t.value]}</span>
            )}
            {active && <motion.span layoutId={`tab-${id}`} className="absolute inset-x-2 -bottom-px h-0.5 bg-ink-900" />}
          </button>
        )
      })}
    </div>
  )
}

// ───── Search with debounce ─────
export function SearchInput({ value, onChange, placeholder, className }: { value: string; onChange: (v: string) => void; placeholder: string; className?: string }) {
  const [local, setLocal] = useState(value)
  useEffect(() => setLocal(value), [value])
  useEffect(() => {
    const t = setTimeout(() => local !== value && onChange(local), 300)
    return () => clearTimeout(t)
  }, [local, value, onChange])
  return (
    <label className={cn('relative block', className)}>
      <span className="sr-only">{placeholder}</span>
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <input
        type="search"
        value={local}
        onChange={e => setLocal(e.target.value)}
        placeholder={placeholder}
        className="h-11 w-full rounded-sm border border-ink-300 bg-surface pr-3 pl-9 text-sm placeholder:text-ink-300 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/25 focus-visible:outline-none"
      />
    </label>
  )
}

/** Compact native select for toolbars. */
export function MiniSelect<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; label: string }) {
  return (
    <label className="relative">
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={e => onChange(e.target.value as T)}
        className="h-11 appearance-none rounded-sm border border-ink-300 bg-surface pr-9 pl-3 text-sm focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/25 focus-visible:outline-none"
      >
        {options.map(o => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronRight className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 rotate-90 text-muted-foreground" aria-hidden />
    </label>
  )
}

// ───── Table ─────
export function Table({ head, children, className }: { head: ReactNode[]; children: ReactNode; className?: string }) {
  return (
    <div className={cn('overflow-x-auto rounded-md border border-border bg-surface', className)}>
      <table className="w-full min-w-[720px] text-left text-sm">
        <thead>
          <tr className="border-b border-border">
            {head.map((h, i) => (
              <th key={i} scope="col" className="px-4 py-3 text-xs font-medium tracking-[0.12em] whitespace-nowrap text-muted-foreground uppercase">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">{children}</tbody>
      </table>
    </div>
  )
}

/**
 * Long text in a table cell: cut with "…" on one line so rows stay aligned
 * (e.g. an address typed into the name field). Hover shows the full text.
 * Table cells grow to fit their text, so the width cap has to sit on this inner span.
 */
export function Truncate({ children, title, className }: { children: ReactNode; title?: string; className?: string }) {
  return (
    <span className={cn('block max-w-[14rem] truncate lg:max-w-[18rem] xl:max-w-[24rem]', className)} title={title ?? (typeof children === 'string' ? children : undefined)}>
      {children}
    </span>
  )
}

export function TableSkeleton({ rows = 6, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div className="rounded-md border border-border bg-surface p-4" aria-busy aria-label="Loading">
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="flex gap-4 border-b border-border py-3 last:border-0">
          {Array.from({ length: cols }).map((__, c) => (
            <Skeleton key={c} className={cn('h-5', c === 0 ? 'w-1/4' : 'flex-1')} />
          ))}
        </div>
      ))}
    </div>
  )
}

/** Mobile list row (cards replace tables under 768px). */
export function MobileRow({ href, children, className }: { href?: string; children: ReactNode; className?: string }) {
  const cls = cn('block rounded-md border border-border bg-surface p-4', href && 'hover:border-ink-300', className)
  return href ? (
    <Link href={href} className={cls}>
      {children}
    </Link>
  ) : (
    <div className={cls}>{children}</div>
  )
}

// ───── Pagination (numbered) ─────
export function Pagination({ page, totalPages, total, label, onChange }: { page: number; totalPages: number; total: number; label: string; onChange: (p: number) => void }) {
  if (totalPages <= 1) return <p className="mt-4 text-sm text-muted-foreground">{total.toLocaleString('en-NG')} {label}</p>
  const pages = Array.from(new Set([1, page - 1, page, page + 1, totalPages])).filter(p => p >= 1 && p <= totalPages).sort((a, b) => a - b)
  return (
    <nav aria-label="Pagination" className="mt-4 flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-muted-foreground">
        Page {page} of {totalPages} · {total.toLocaleString('en-NG')} {label}
      </p>
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon" disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Previous page">
          <ChevronLeft />
        </Button>
        {pages.map((p, i) => (
          <span key={p} className="flex items-center">
            {i > 0 && p - pages[i - 1] > 1 && <span className="px-1 text-muted-foreground">…</span>}
            <button
              onClick={() => onChange(p)}
              aria-current={p === page ? 'page' : undefined}
              className={cn('size-11 rounded-sm text-sm', p === page ? 'bg-ink-900 text-white' : 'hover:bg-ink-100')}
            >
              {p}
            </button>
          </span>
        ))}
        <Button variant="ghost" size="icon" disabled={page >= totalPages} onClick={() => onChange(page + 1)} aria-label="Next page">
          <ChevronRight />
        </Button>
      </div>
    </nav>
  )
}

// ───── Pills ─────
const DOT: Record<string, string> = {
  success: 'bg-success-700',
  error: 'bg-error-700',
  warning: 'bg-warning-700',
  info: 'bg-info-700',
  brand: 'bg-gold-700',
  neutral: 'bg-ink-500',
  ink: 'bg-white',
}
export function DotPill({ tone, children }: { tone: keyof typeof DOT; children: ReactNode }) {
  return (
    <Badge tone={tone as 'success'} shape="pill" className="gap-1.5">
      <span className={cn('size-1.5 rounded-full', DOT[tone])} aria-hidden />
      {children}
    </Badge>
  )
}

const FULFIL_LABEL: Partial<Record<OrderStatus, string>> = { paid: 'To pack', processing: 'Processing', shipped: 'Shipped', delivered: 'Delivered' }
export function FulfilmentPill({ status }: { status: OrderStatus }) {
  const meta = ORDER_STATUS[status]
  return <DotPill tone={meta.tone}>{FULFIL_LABEL[status] ?? meta.label}</DotPill>
}

const PAY: Record<PaymentState, { label: string; tone: keyof typeof DOT }> = {
  paid: { label: 'Paid', tone: 'success' },
  pending: { label: 'Awaiting', tone: 'warning' },
  failed: { label: 'Failed', tone: 'error' },
  refunded: { label: 'Refunded', tone: 'neutral' },
}
export function PaymentPill({ status }: { status: PaymentState }) {
  return <DotPill tone={PAY[status].tone}>{PAY[status].label}</DotPill>
}

export function Avatar({ name, src, size = 'md' }: { name: string; src?: string | null; size?: 'sm' | 'md' | 'lg' }) {
  const cls = { sm: 'size-8 text-xs', md: 'size-10 text-sm', lg: 'size-16 text-xl' }[size]
  // eslint-disable-next-line @next/next/no-img-element
  if (src) return <img src={src} alt="" className={cn('shrink-0 rounded-full object-cover', cls)} />
  return <span className={cn('flex shrink-0 items-center justify-center rounded-full bg-gold-100 font-medium text-gold-800', cls)}>{initials(name)}</span>
}

// ───── Inputs ─────
export function Switch({ checked, onChange, label, description, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; description?: ReactNode; disabled?: boolean }) {
  const id = useId()
  return (
    <div className="flex min-h-11 items-center justify-between gap-4 py-1">
      <label htmlFor={id} className="cursor-pointer">
        <span className="block text-sm font-medium">{label}</span>
        {description && <span className="block text-sm text-muted-foreground">{description}</span>}
      </label>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none disabled:opacity-50',
          checked ? 'bg-ink-900' : 'bg-ink-200'
        )}
      >
        <motion.span layout transition={{ type: 'spring', stiffness: 500, damping: 35 }} className={cn('size-5 rounded-full bg-white shadow-sm', checked ? 'ml-6' : 'ml-1')} />
      </button>
    </div>
  )
}

/** Free-text chips (tags, collections). Enter or comma adds; Backspace removes the last. */
export function ChipsInput({ label, value, onChange, placeholder, hint, suggestions = [] }: { label: string; value: string[]; onChange: (v: string[]) => void; placeholder?: string; hint?: string; suggestions?: string[] }) {
  const id = useId()
  const [draft, setDraft] = useState('')
  const add = (raw: string) => {
    const v = raw.trim()
    if (v && !value.includes(v)) onChange([...value, v])
    setDraft('')
  }
  const left = suggestions.filter(s => !value.includes(s))
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <div className="flex min-h-12 flex-wrap items-center gap-2 rounded-sm border border-ink-300 bg-surface px-3 py-2 focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/25">
        {value.map(v => (
          <span key={v} className="inline-flex items-center gap-1 rounded-full bg-ink-100 py-1 pr-1 pl-3 text-sm">
            {v}
            <button type="button" onClick={() => onChange(value.filter(x => x !== v))} className="flex size-6 items-center justify-center rounded-full hover:bg-ink-200" aria-label={`Remove ${v}`}>
              <X className="size-3" />
            </button>
          </span>
        ))}
        <input
          id={id}
          value={draft}
          onChange={e => setDraft(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter' || e.key === ',') {
              e.preventDefault()
              add(draft)
            } else if (e.key === 'Backspace' && !draft && value.length) onChange(value.slice(0, -1))
          }}
          onBlur={() => draft && add(draft)}
          placeholder={value.length ? '' : placeholder}
          className="min-w-[120px] flex-1 bg-transparent text-sm outline-none placeholder:text-ink-300"
        />
      </div>
      {left.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {left.map(s => (
            <button key={s} type="button" onClick={() => add(s)} className="min-h-9 rounded-full border border-dashed border-ink-300 px-3 text-xs text-ink-700 hover:border-ink-700">
              + {s}
            </button>
          ))}
        </div>
      )}
      {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
    </div>
  )
}

// ───── Dialogs ─────
export function Modal({ open, onOpenChange, title, description, children, footer, wide }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; description?: string; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={title} description={description} side="center" footer={footer} className={wide ? 'max-w-2xl' : undefined}>
      {children}
    </Sheet>
  )
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  body,
  confirmLabel,
  destructive,
  loading,
  onConfirm,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  title: string
  body: ReactNode
  confirmLabel: string
  destructive?: boolean
  loading?: boolean
  onConfirm: () => void
}) {
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button variant={destructive ? 'destructive' : 'primary'} loading={loading} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      }
    >
      <div className="text-sm text-ink-700">{body}</div>
    </Modal>
  )
}

/**
 * Sticky save bar for editors.
 * Phones: fixed just ABOVE the bottom tab bar (4rem + safe area), so the tabs never cover it.
 * Desktop: sticky at the top of the content.
 */
export function SaveBar({ dirty, saving, onDiscard, onSave, saveLabel = 'Save', error }: { dirty: boolean; saving: boolean; onDiscard: () => void; onSave?: () => void; saveLabel?: string; error?: string | null }) {
  return (
    <div data-savebar className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-40 border-t border-border bg-surface/95 px-4 py-3 shadow-[0_-4px_12px_rgb(0_0_0/0.06)] backdrop-blur lg:sticky lg:top-0 lg:bottom-auto lg:z-20 lg:-mx-8 lg:mb-6 lg:border-t-0 lg:border-b lg:px-8 lg:shadow-none">
      <div className="flex items-center justify-between gap-3">
        <p className={cn('hidden text-sm sm:block', error ? 'text-error-700' : 'text-muted-foreground')} role={error ? 'alert' : undefined}>
          {error ?? (dirty ? 'Unsaved changes' : 'All changes saved')}
        </p>
        <div className="flex flex-1 gap-2 sm:flex-none">
          <Button variant="outline" className="flex-1 sm:flex-none" disabled={!dirty || saving} onClick={onDiscard}>
            Discard
          </Button>
          <Button type={onSave ? 'button' : 'submit'} className="flex-1 sm:flex-none" loading={saving} disabled={!dirty} onClick={onSave}>
            {saveLabel}
          </Button>
        </div>
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-error-700 sm:hidden">{error}</p>}
    </div>
  )
}

export const fmtCompact = (n: number) =>
  n >= 1_000_000 ? `₦${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1)}m` : n >= 1000 ? `₦${Math.round(n / 1000)}k` : `₦${n}`

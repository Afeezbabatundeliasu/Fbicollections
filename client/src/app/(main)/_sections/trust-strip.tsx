'use client'

import { MessageCircle, ShieldCheck, Store, Truck } from 'lucide-react'
import { Stagger, StaggerItem } from '@/components/motion'
import { DEFAULT_TRUST } from '@/lib/home-defaults'

/** Icons stay in this order; the words come from Admin → Content ("Why shop with us"). */
const ICONS = [Truck, MessageCircle, ShieldCheck, Store]

/** Figma 01 trust row: 4 icon-in-circle items; scrolls sideways on mobile. */
export function TrustStrip({ items }: { items?: { title: string; body: string }[] }) {
  const list = DEFAULT_TRUST.map((d, i) => ({ icon: ICONS[i], title: items?.[i]?.title?.trim() || d.title, body: items?.[i]?.body?.trim() ?? d.body }))
  return (
    <section aria-label="Why shop with us" className="mx-auto max-w-7xl px-4 lg:px-8">
      <Stagger as="ul" className="no-scrollbar -mx-4 flex snap-x gap-6 overflow-x-auto border-b border-border px-4 py-6 md:mx-0 md:grid md:grid-cols-4 md:px-0">
        {list.map(({ icon: Icon, title, body }) => (
          <StaggerItem as="li" key={title} className="flex min-w-56 snap-start items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-gold-100 text-gold-800">
              <Icon className="size-4" aria-hidden />
            </span>
            <span>
              <span className="block text-sm font-medium">{title}</span>
              <span className="block text-xs text-muted-foreground">{body}</span>
            </span>
          </StaggerItem>
        ))}
      </Stagger>
    </section>
  )
}

import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** Figma 13 status pages (404 / 500 / offline): icon in a soft circle, Playfair title, actions. */
export function StatusPage({ icon: Icon, tone = 'neutral', title, body, actions, children }: { icon: LucideIcon; tone?: 'neutral' | 'error'; title: string; body: string; actions: ReactNode; children?: ReactNode }) {
  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center md:py-24">
      <span className={cn('mx-auto flex size-16 items-center justify-center rounded-full', tone === 'error' ? 'bg-error-50 text-error-700' : 'bg-gold-100 text-gold-800')}>
        <Icon className="size-7" aria-hidden />
      </span>
      <h1 className="mt-6 text-[32px] md:text-[40px]">{title}</h1>
      <p className="mt-2 text-muted-foreground">{body}</p>
      <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">{actions}</div>
      {children}
    </div>
  )
}

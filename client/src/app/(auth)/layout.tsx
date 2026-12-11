import { X } from 'lucide-react'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { Logo } from '@/components/logo'
import { MarketingPixels } from '@/components/marketing-pixels'
import { OfflineBanner } from '@/components/offline-banner'

/** Focused layout for auth: brand panel on desktop, plain card on mobile, always a close (×) back to the shop. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh md:grid md:grid-cols-2">
      <aside className="hidden flex-col justify-between bg-ink-900 p-12 text-white md:flex">
        <Logo size={96} withWordmark={false} />
        <div>
          <p className="text-overline text-gold-500">Wear confidence at affordable price</p>
          <p className="mt-4 max-w-sm font-display text-4xl leading-tight">Save your favourites, check out faster and track every order.</p>
        </div>
        <p className="text-sm text-ink-300">Payments secured by Paystack</p>
      </aside>
      <main id="main" className="relative flex flex-col">
        <OfflineBanner />
        <MarketingPixels />
        <div className="flex items-center justify-between px-4 py-2 md:justify-end">
          <span className="md:hidden">
            <Logo withWordmark={false} />
          </span>
          <Link href="/" className="flex size-11 items-center justify-center rounded-sm hover:bg-ink-100" aria-label="Close and return to the shop">
            <X className="size-5" />
          </Link>
        </div>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 pb-16">{children}</div>
      </main>
    </div>
  )
}

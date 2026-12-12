import type { ReactNode } from 'react'
import { BagDrawer } from '@/components/bag-drawer'
import { BottomNav } from '@/components/bottom-nav'
import { CookieConsent } from '@/components/cookie-consent'
import { HideOnCheckout } from '@/components/hide-on-checkout'
import { MarketingPixels } from '@/components/marketing-pixels'
import { OfflineBanner } from '@/components/offline-banner'
import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'
import { DevOverflowCheck } from '@/components/dev-overflow-check'
import { VisitPing } from '@/components/visit-ping'

export default function MainLayout({ children }: { children: ReactNode }) {
  return (
    // overflow-x-clip: nothing in the store can make the page wider than the phone
    // (clip, not hidden, so the sticky header keeps working).
    // relative: an absolutely-positioned element only gets trimmed by a box that is
    // positioned; without it, it escapes the trim and widens the page.
    <div className="relative overflow-x-clip">
      <OfflineBanner />
      <SiteHeader />
      <main id="main" className="clip-x relative min-h-[60vh]">
        {children}
      </main>
      <HideOnCheckout>
        <div className="clip-x relative">
          <SiteFooter />
        </div>
      </HideOnCheckout>
      <BottomNav />
      <BagDrawer />
      <VisitPing />
      <MarketingPixels />
      <CookieConsent />
      <DevOverflowCheck />
    </div>
  )
}

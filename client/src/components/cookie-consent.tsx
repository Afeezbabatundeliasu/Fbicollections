'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { anyPixel, useMarketingConfig } from '@/features/marketing'
import { onOpenConsentSettings, openConsentSettings, setConsent, useConsent } from '@/lib/tracking'

/**
 * Cookie banner (NDPA 2023). Only appears when at least one ad platform is switched on
 * in Admin → Integrations: with none on there's nothing to ask about.
 * Sits above the bottom nav on phones; both buttons are equal weight so "no" is as easy as "yes".
 */
export function CookieConsent() {
  const consent = useConsent()
  const { data: cfg } = useMarketingConfig()
  const [reopened, setReopened] = useState(false)

  useEffect(() => onOpenConsentSettings(() => setReopened(true)), [])

  const show = consent !== undefined && (reopened || (consent === null && anyPixel(cfg)))
  if (!show) return null

  const choose = (v: 'granted' | 'denied') => {
    setConsent(v)
    setReopened(false)
    // Rejecting after accepting: reload so pixel scripts already running are removed
    if (v === 'denied' && consent === 'granted') window.location.reload()
  }

  return (
    <section
      role="dialog"
      aria-live="polite"
      aria-labelledby="cookie-title"
      className="fixed inset-x-2 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-50 mx-auto max-w-xl rounded-lg border border-border bg-surface p-4 shadow-lg md:inset-x-auto md:right-6 md:bottom-6 md:left-auto md:p-5"
    >
      <h2 id="cookie-title" className="text-base font-semibold">
        Cookies on FBI Collections
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        We use essential cookies to run the shop. With your OK, we also use marketing cookies from Meta, TikTok, Snapchat and Google to see which ads bring you here.{' '}
        <Link href="/help/privacy" className="underline underline-offset-2">
          Privacy & cookies
        </Link>
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button variant="outline" size="sm" onClick={() => choose('denied')}>
          Reject
        </Button>
        <Button size="sm" onClick={() => choose('granted')}>
          Accept
        </Button>
      </div>
      {consent && <p className="mt-2 text-xs text-muted-foreground">Current choice: {consent === 'granted' ? 'accepted' : 'rejected'}.</p>}
    </section>
  )
}

/** Footer link that reopens the banner. */
export function CookieSettingsLink() {
  return (
    <button type="button" onClick={openConsentSettings} className="min-h-11 underline-offset-2 hover:text-white hover:underline">
      Cookie settings
    </button>
  )
}

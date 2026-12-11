'use client'

import { usePathname, useSearchParams } from 'next/navigation'
import { Suspense, useEffect, useRef } from 'react'
import { anyPixel, useMarketingConfig } from '@/features/marketing'
import { captureClickIds, persistClicks, setLoadedPixels, trackPageView, useConsent } from '@/lib/tracking'
import { loadGoogle, loadMeta, loadSnap, loadTikTok } from '@/lib/tracking/pixels'

/**
 * Loads the switched-on ad pixels (Admin → Integrations) once the shopper accepts
 * cookies, then sends a page view on every route change.
 * Rejecting after accepting stops all events straight away; the scripts already
 * downloaded are gone after the next full page load.
 */
function Pixels() {
  const consent = useConsent()
  const { data: cfg } = useMarketingConfig()
  const pathname = usePathname()
  const search = useSearchParams()
  const started = useRef(false)

  // Click IDs from ad links (?fbclid=, ?ttclid=, ?ScCid=, ?gclid=) on every page
  useEffect(() => {
    captureClickIds()
  }, [pathname, search])

  useEffect(() => {
    persistClicks()
    if (consent !== 'granted') {
      setLoadedPixels(null)
      return
    }
    if (!cfg || !anyPixel(cfg) || started.current) return
    started.current = true
    try {
      if (cfg.meta) loadMeta(cfg.meta.pixelId)
      if (cfg.tiktok) loadTikTok(cfg.tiktok.pixelId)
      if (cfg.snapchat) loadSnap(cfg.snapchat.pixelId)
      if (cfg.google) loadGoogle(cfg.google)
    } catch {
      /* a blocked loader must not break the shop */
    }
    setLoadedPixels(cfg) // also sends the first page view and anything queued
  }, [consent, cfg])

  // Later route changes (the first view is sent right after loading)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    trackPageView()
  }, [pathname, search])

  return null
}

export function MarketingPixels() {
  // useSearchParams needs a Suspense boundary so pages can still be statically rendered
  return (
    <Suspense fallback={null}>
      <Pixels />
    </Suspense>
  )
}

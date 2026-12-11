/* eslint-disable @typescript-eslint/no-explicit-any */
import { getConsent } from './consent'
import type { MarketingConfig } from './pixels'

/**
 * One call, four platforms: track('AddToCart', {...}) sends the right event name and
 * fields to each pixel that's loaded. Does nothing until the shopper accepts cookies.
 *
 * Purchase uses event ID "purchase-<order number>", the same ID the server sends after
 * Paystack confirms, so each platform counts the sale once.
 */

export type TrackEvent = 'ViewContent' | 'AddToCart' | 'InitiateCheckout' | 'AddPaymentInfo' | 'Purchase' | 'Search' | 'Lead' | 'CompleteRegistration'

export interface TrackItem {
  id: string
  name: string
  price: number
  quantity: number
}

export interface TrackData {
  items?: TrackItem[]
  /** Defaults to the items' total */
  value?: number
  searchTerm?: string
  orderNumber?: string
}

/* ───────── Which pixels are running (set by <MarketingPixels />) ───────── */
let loaded: MarketingConfig | null = null
// Events fired before the pixels finish loading (page effects run before the layout's),
// or while the cookie banner is still open. Sent once loaded; dropped if the shopper rejects.
let queue: [TrackEvent, TrackData][] = []

/** Called by <MarketingPixels /> after loading (sends the first page view, then anything queued) or with null to stop. */
export const setLoadedPixels = (cfg: MarketingConfig | null) => {
  loaded = cfg
  if (!cfg) {
    if (getConsent() === 'denied') queue = []
    return
  }
  trackPageView()
  const pending = queue
  queue = []
  for (const [e, d] of pending) track(e, d)
}

/* ───────── Ad click IDs: kept 90 days, only once consent is given ───────── */
const CLICK_KEY = 'fbi-ad-clicks-v1'
const CLICK_DAYS = 90
const CLICK_PARAMS = { fbclid: 'fbclid', ttclid: 'ttclid', ScCid: 'sccid', sccid: 'sccid', gclid: 'gclid' } as const
type ClickKey = 'fbclid' | 'ttclid' | 'sccid' | 'gclid'
type Clicks = Partial<Record<ClickKey, { v: string; ts: number }>>

// Held in memory until the shopper chooses, so a click from an ad isn't lost if they tap Accept on the next page
let pendingClicks: Clicks = {}

function readClicks(): Clicks {
  try {
    const raw = JSON.parse(localStorage.getItem(CLICK_KEY) || '{}') as Clicks
    const cutoff = Date.now() - CLICK_DAYS * 86_400_000
    return Object.fromEntries(Object.entries(raw).filter(([, x]) => x && x.ts > cutoff)) as Clicks
  } catch {
    return {}
  }
}

/** Call on every page load / route change. */
export function captureClickIds() {
  try {
    const q = new URLSearchParams(window.location.search)
    for (const [param, key] of Object.entries(CLICK_PARAMS)) {
      const v = q.get(param)
      if (v && v.length < 500) pendingClicks[key as ClickKey] = { v, ts: Date.now() }
    }
    persistClicks()
  } catch {
    /* ignore */
  }
}

/** Saves held click IDs once consent is granted; clears everything when denied. */
export function persistClicks() {
  const c = getConsent()
  try {
    if (c === 'denied') {
      pendingClicks = {}
      localStorage.removeItem(CLICK_KEY)
    } else if (c === 'granted' && Object.keys(pendingClicks).length) {
      localStorage.setItem(CLICK_KEY, JSON.stringify({ ...readClicks(), ...pendingClicks }))
      pendingClicks = {}
    }
  } catch {
    /* storage blocked */
  }
}

const cookie = (name: string) => {
  const m = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`))
  return m ? decodeURIComponent(m[1]) : undefined
}

/**
 * Sent with the checkout request and stored on the order, so the server's Purchase event
 * can be matched to the ad click. Only "consent" is sent when the shopper said no.
 */
export function getCheckoutTracking() {
  const consent = getConsent()
  if (consent !== 'granted') return { consent: 'denied' as const }
  const c = { ...readClicks(), ...pendingClicks }
  const fbclid = c.fbclid
  // _ga looks like GA1.1.123456789.1700000000; GA4 wants "123456789.1700000000"
  const ga = cookie('_ga')?.split('.').slice(-2).join('.')
  const out = {
    consent,
    fbp: cookie('_fbp'),
    fbc: cookie('_fbc') ?? (fbclid ? `fb.1.${fbclid.ts}.${fbclid.v}` : undefined),
    ttclid: c.ttclid?.v,
    ttp: cookie('_ttp'),
    scid: cookie('_scid'),
    sccid: c.sccid?.v,
    gclid: c.gclid?.v,
    gaClientId: ga && /^\d+\.\d+$/.test(ga) ? ga : undefined,
    pageUrl: window.location.origin + window.location.pathname,
  }
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v)) as typeof out
}

/* ───────── Sending ───────── */

const SNAP: Record<TrackEvent, string> = {
  ViewContent: 'VIEW_CONTENT',
  AddToCart: 'ADD_CART',
  InitiateCheckout: 'START_CHECKOUT',
  AddPaymentInfo: 'ADD_BILLING',
  Purchase: 'PURCHASE',
  Search: 'SEARCH',
  Lead: 'SUBSCRIBE',
  CompleteRegistration: 'SIGN_UP',
}
const GA: Record<TrackEvent, string> = {
  ViewContent: 'view_item',
  AddToCart: 'add_to_cart',
  InitiateCheckout: 'begin_checkout',
  AddPaymentInfo: 'add_payment_info',
  Purchase: 'purchase',
  Search: 'search',
  Lead: 'generate_lead',
  CompleteRegistration: 'sign_up',
}

const newId = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`)

export function track(event: TrackEvent, data: TrackData = {}) {
  if (typeof window === 'undefined') return
  const consent = getConsent()
  if (consent === 'denied') return
  if (!loaded || consent !== 'granted') {
    if (queue.length < 20) queue.push([event, data])
    return
  }
  const win = window as any
  const items = data.items ?? []
  const value = data.value ?? items.reduce((s, i) => s + i.price * i.quantity, 0)
  const eventId = event === 'Purchase' && data.orderNumber ? `purchase-${data.orderNumber}` : `${event.toLowerCase()}-${newId()}`
  const hasMoney = items.length > 0 || data.value !== undefined

  try {
    if (loaded.meta && win.fbq) {
      win.fbq(
        'track',
        event,
        {
          ...(hasMoney && { currency: 'NGN', value }),
          ...(items.length && { content_type: 'product', content_ids: items.map(i => i.id), contents: items.map(i => ({ id: i.id, quantity: i.quantity, item_price: i.price })), num_items: items.reduce((s, i) => s + i.quantity, 0) }),
          ...(data.searchTerm && { search_string: data.searchTerm }),
          ...(data.orderNumber && { order_id: data.orderNumber }),
        },
        { eventID: eventId }
      )
    }
    if (loaded.tiktok && win.ttq) {
      win.ttq.track(
        event,
        {
          ...(hasMoney && { currency: 'NGN', value }),
          ...(items.length && { content_type: 'product', contents: items.map(i => ({ content_id: i.id, content_name: i.name, quantity: i.quantity, price: i.price })) }),
          ...(data.searchTerm && { search_string: data.searchTerm }),
          ...(data.orderNumber && { order_id: data.orderNumber }),
        },
        { event_id: eventId }
      )
    }
    if (loaded.snapchat && win.snaptr) {
      win.snaptr('track', SNAP[event], {
        ...(hasMoney && { currency: 'NGN', price: value }),
        ...(items.length && { item_ids: items.map(i => i.id), number_items: items.reduce((s, i) => s + i.quantity, 0) }),
        ...(data.searchTerm && { search_string: data.searchTerm }),
        ...(data.orderNumber && { transaction_id: data.orderNumber }),
        client_dedup_id: eventId,
      })
    }
    if (loaded.google && win.gtag) {
      win.gtag('event', GA[event], {
        ...(hasMoney && { currency: 'NGN', value }),
        ...(items.length && { items: items.map(i => ({ item_id: i.id, item_name: i.name, price: i.price, quantity: i.quantity })) }),
        ...(data.searchTerm && { search_term: data.searchTerm }),
        ...(data.orderNumber && { transaction_id: data.orderNumber }),
        ...(event === 'CompleteRegistration' && { method: 'email' }),
      })
      const g = loaded.google
      if (event === 'Purchase' && g.adsId && g.adsLabel) {
        win.gtag('event', 'conversion', { send_to: `${g.adsId}/${g.adsLabel}`, value, currency: 'NGN', transaction_id: data.orderNumber })
      }
    }
  } catch {
    // A blocked or broken pixel must never break the shop
  }
}

/** Route changes: a page view on every loaded pixel. */
export function trackPageView() {
  if (!loaded || getConsent() !== 'granted') return
  const win = window as any
  try {
    if (loaded.meta) win.fbq?.('track', 'PageView')
    if (loaded.tiktok) win.ttq?.page()
    if (loaded.snapchat) win.snaptr?.('track', 'PAGE_VIEW')
    if (loaded.google) win.gtag?.('event', 'page_view', { page_location: window.location.href, page_title: document.title })
  } catch {
    /* ignore */
  }
}

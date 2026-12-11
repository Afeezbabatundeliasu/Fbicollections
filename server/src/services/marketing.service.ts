import { createHash, randomUUID } from 'node:crypto'
import logger from '../config/logger.js'
import { env } from '../config/keys.js'
import { MarketingModel, type ActiveIntegration, type Platform } from '../models/marketing.js'
import type { OrderRow } from '../models/order.js'

/**
 * Server-side conversion events (Conversions API) for Meta, TikTok, Snapchat and Google.
 *
 * The browser pixels send the full journey (views, add to cart, checkout). The server
 * sends the Purchase, after Paystack confirms, so it counts even with ad blockers,
 * iPhone tracking limits or a closed tab. Both use the same event ID
 * (purchase-<order number>), so each platform keeps one copy.
 *
 * Personal data (email, phone, name, city) is SHA-256 hashed before it leaves the server,
 * as each platform requires. Nothing is sent for shoppers who rejected marketing cookies.
 */

/** What the browser captured at checkout (orders.tracking), plus the request's IP and user agent. */
export interface Tracking {
  consent?: 'granted' | 'denied'
  fbp?: string
  fbc?: string
  ttclid?: string
  ttp?: string
  scid?: string
  sccid?: string
  gclid?: string
  gaClientId?: string
  pageUrl?: string
  ip?: string
  userAgent?: string
}

type EventName = 'Purchase' | 'Test'

interface ServerEvent {
  name: EventName
  eventId: string
  eventTime: number
  url: string
  user: {
    email?: string
    phone?: string
    firstName?: string
    lastName?: string
    city?: string
    state?: string
    externalId?: string
  }
  tracking: Tracking
  order?: { id: string; value: number; items: { id: string; name: string; price: number; quantity: number }[] }
}

const sha = (v?: string | null) => (v ? createHash('sha256').update(v.trim().toLowerCase()).digest('hex') : undefined)
/** Nigerian numbers to international digits: 0803… → 234803… */
const phoneDigits = (p?: string) => {
  const d = (p ?? '').replace(/\D/g, '')
  if (!d) return undefined
  if (d.startsWith('234')) return d
  if (d.startsWith('0') && d.length === 11) return `234${d.slice(1)}`
  return d
}
const compact = <T extends Record<string, unknown>>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== '')) as Partial<T>

const TIMEOUT_MS = 3000

async function post(url: string, body: unknown, headers: Record<string, string> = {}) {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS)
  try {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body), signal: ctrl.signal })
    const text = await res.text()
    let json: any = null
    try {
      json = text ? JSON.parse(text) : null
    } catch {
      /* not JSON */
    }
    return { status: res.status, ok: res.ok, json, text }
  } finally {
    clearTimeout(t)
  }
}

/* ───────────── One sender per platform ───────────── */

async function sendMeta(i: ActiveIntegration, e: ServerEvent) {
  const u = e.user
  const body = compact({
    data: [
      compact({
        event_name: e.name === 'Test' ? 'PageView' : 'Purchase',
        event_time: e.eventTime,
        event_id: e.eventId,
        action_source: 'website',
        event_source_url: e.url,
        user_data: compact({
          em: u.email ? [sha(u.email)] : undefined,
          ph: phoneDigits(u.phone) ? [sha(phoneDigits(u.phone))] : undefined,
          fn: sha(u.firstName),
          ln: sha(u.lastName),
          ct: sha(u.city?.replace(/\s+/g, '')),
          st: sha(u.state?.replace(/\s+/g, '')),
          country: [sha('ng')],
          external_id: u.externalId ? [sha(u.externalId)] : undefined,
          client_ip_address: e.tracking.ip,
          client_user_agent: e.tracking.userAgent,
          fbp: e.tracking.fbp,
          fbc: e.tracking.fbc,
        }),
        custom_data: e.order
          ? {
              currency: 'NGN',
              value: e.order.value,
              order_id: e.order.id,
              content_type: 'product',
              content_ids: e.order.items.map(x => x.id),
              contents: e.order.items.map(x => ({ id: x.id, quantity: x.quantity, item_price: x.price })),
              num_items: e.order.items.reduce((s, x) => s + x.quantity, 0),
            }
          : undefined,
      }),
    ],
    test_event_code: i.testEventCode,
  })
  const r = await post(`https://graph.facebook.com/v25.0/${encodeURIComponent(i.pixelId)}/events?access_token=${encodeURIComponent(i.token)}`, body)
  return { ok: r.ok && !r.json?.error, status: r.status, error: r.json?.error?.message ?? (r.ok ? null : r.text.slice(0, 300)) }
}

async function sendTikTok(i: ActiveIntegration, e: ServerEvent) {
  const u = e.user
  const ph = phoneDigits(u.phone)
  const body = compact({
    event_source: 'web',
    event_source_id: i.pixelId,
    test_event_code: i.testEventCode,
    data: [
      compact({
        event: e.name === 'Test' ? 'ViewContent' : 'Purchase',
        event_time: e.eventTime,
        event_id: e.eventId,
        user: compact({
          email: sha(u.email),
          phone: ph ? sha(`+${ph}`) : undefined,
          external_id: sha(u.externalId),
          ip: e.tracking.ip,
          user_agent: e.tracking.userAgent,
          ttclid: e.tracking.ttclid,
          ttp: e.tracking.ttp,
        }),
        page: { url: e.url },
        properties: e.order
          ? {
              currency: 'NGN',
              value: e.order.value,
              order_id: e.order.id,
              content_type: 'product',
              contents: e.order.items.map(x => ({ content_id: x.id, content_name: x.name, price: x.price, quantity: x.quantity })),
            }
          : undefined,
      }),
    ],
  })
  const r = await post('https://business-api.tiktok.com/open_api/v1.3/event/track/', body, { 'Access-Token': i.token })
  // TikTok answers 200 with { code: 0 } on success and a non-zero code on errors
  const ok = r.ok && r.json?.code === 0
  return { ok, status: r.status, error: ok ? null : (r.json?.message ?? r.text.slice(0, 300)) }
}

async function sendSnapchat(i: ActiveIntegration, e: ServerEvent) {
  const u = e.user
  const ph = phoneDigits(u.phone)
  const body = {
    data: [
      compact({
        event_name: e.name === 'Test' ? 'PAGE_VIEW' : 'PURCHASE',
        event_time: e.eventTime,
        event_id: e.eventId,
        action_source: 'WEB',
        event_source_url: e.url,
        user_data: compact({
          em: u.email ? [sha(u.email)] : undefined,
          ph: ph ? [sha(ph)] : undefined,
          fn: sha(u.firstName),
          ln: sha(u.lastName),
          ct: sha(u.city?.replace(/\s+/g, '')),
          st: sha(u.state?.replace(/\s+/g, '')),
          country: [sha('ng')],
          external_id: u.externalId ? [sha(u.externalId)] : undefined,
          client_ip_address: e.tracking.ip,
          client_user_agent: e.tracking.userAgent,
          sc_click_id: e.tracking.sccid,
          sc_cookie1: e.tracking.scid,
        }),
        custom_data: e.order
          ? {
              currency: 'NGN',
              value: e.order.value,
              order_id: e.order.id,
              content_ids: e.order.items.map(x => x.id),
              num_items: e.order.items.reduce((s, x) => s + x.quantity, 0),
            }
          : undefined,
      }),
    ],
  }
  // The validate endpoint checks the payload without recording an event: used by "Send test event"
  const path = e.name === 'Test' ? 'events/validate' : 'events'
  const r = await post(`https://tr.snapchat.com/v3/${encodeURIComponent(i.pixelId)}/${path}?access_token=${encodeURIComponent(i.token)}`, body)
  const failed = r.json?.status === 'FAILED' || r.json?.status === 'INVALID' || (Array.isArray(r.json?.errors) && r.json.errors.length > 0)
  const ok = r.ok && !failed
  return { ok, status: r.status, error: ok ? null : (r.json?.reason ?? r.json?.errors?.[0]?.message ?? r.text.slice(0, 300)) }
}

/** GA4 Measurement Protocol. "token" is the Measurement Protocol API secret; pixelId is the G-… measurement ID. */
async function sendGoogle(i: ActiveIntegration, e: ServerEvent) {
  const clientId = e.tracking.gaClientId || `${Math.floor(Math.random() * 1e9)}.${Math.floor(Date.now() / 1000)}`
  const body = compact({
    client_id: clientId,
    user_id: e.user.externalId,
    timestamp_micros: e.eventTime * 1_000_000,
    events: [
      e.name === 'Test'
        ? { name: 'integration_test', params: { engagement_time_msec: 1 } }
        : {
            name: 'purchase',
            params: {
              transaction_id: e.order!.id,
              value: e.order!.value,
              currency: 'NGN',
              engagement_time_msec: 1,
              items: e.order!.items.map(x => ({ item_id: x.id, item_name: x.name, price: x.price, quantity: x.quantity })),
            },
          },
    ],
  })
  // GA4 answers 204 even for bad payloads; the debug endpoint reports problems, so tests use it
  const base = e.name === 'Test' ? 'https://www.google-analytics.com/debug/mp/collect' : 'https://www.google-analytics.com/mp/collect'
  const r = await post(`${base}?measurement_id=${encodeURIComponent(i.pixelId)}&api_secret=${encodeURIComponent(i.token)}`, body)
  const problems = r.json?.validationMessages ?? []
  const ok = r.ok && problems.length === 0
  return { ok, status: r.status, error: ok ? null : (problems[0]?.description ?? r.text.slice(0, 300) ?? `HTTP ${r.status}`) }
}

const SENDERS: Record<Platform, (i: ActiveIntegration, e: ServerEvent) => Promise<{ ok: boolean; status: number; error: string | null }>> = {
  meta: sendMeta,
  tiktok: sendTikTok,
  snapchat: sendSnapchat,
  google: sendGoogle,
}

async function dispatch(targets: ActiveIntegration[], e: ServerEvent) {
  const results = await Promise.allSettled(
    targets.map(async i => {
      try {
        const r = await SENDERS[i.platform](i, e)
        await MarketingModel.recordResult(i.platform, e.name, e.eventId, r.ok, r.status, r.error)
        return { platform: i.platform, ...r }
      } catch (err) {
        const msg = (err as Error).name === 'AbortError' ? `No answer within ${TIMEOUT_MS / 1000}s` : (err as Error).message
        await MarketingModel.recordResult(i.platform, e.name, e.eventId, false, null, msg).catch(() => undefined)
        return { platform: i.platform, ok: false, status: 0, error: msg }
      }
    })
  )
  return results.map(r => (r.status === 'fulfilled' ? r.value : { platform: 'unknown', ok: false, status: 0, error: String(r.reason) }))
}

export const MarketingService = {
  /**
   * Purchase for a paid order. Called once, right after Paystack confirms.
   * Never throws: ad tracking must not affect the order.
   */
  async purchase(order: OrderRow & { tracking?: Tracking | null }) {
    try {
      const tracking: Tracking = order.tracking ?? {}
      if (tracking.consent === 'denied') return
      const targets = await MarketingModel.active()
      if (!targets.length) return
      const [firstName, ...rest] = order.fullname.trim().split(/\s+/)
      await dispatch(targets, {
        name: 'Purchase',
        eventId: `purchase-${order.order_number}`,
        eventTime: Math.floor(Date.now() / 1000),
        url: tracking.pageUrl || `${env.CLIENT_URL}/checkout`,
        user: {
          email: order.email,
          phone: order.phone,
          firstName,
          lastName: rest.join(' ') || undefined,
          city: order.shipping_address?.city,
          state: order.shipping_address?.state,
          externalId: order.user_id ?? order.email,
        },
        tracking,
        order: {
          id: order.order_number,
          value: order.total,
          items: (order.items ?? []).map(it => ({ id: it.product_id ?? it.product_slug, name: it.product_name, price: it.unit_price, quantity: it.quantity })),
        },
      })
    } catch (err) {
      logger.warn({ err, order: order.order_number }, 'Ad conversion events failed')
    }
  },

  /** "Send test event" in Admin → Integrations. Uses the test event code when one is set. */
  async test(platform: Platform) {
    const target = await MarketingModel.forTest(platform)
    if (!target) return { ok: false, error: 'Add the ID and the API token first, then save.' }
    const [r] = await dispatch([target], {
      name: 'Test',
      eventId: `test-${randomUUID()}`,
      eventTime: Math.floor(Date.now() / 1000),
      url: env.CLIENT_URL,
      user: { email: 'test@fbicollections.com', externalId: 'integration-test' },
      tracking: { userAgent: 'FBI Collections integration test', ip: '102.89.0.1' },
    })
    return { ok: r.ok, error: r.error }
  },
}

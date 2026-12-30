import axios from 'axios'
import { supabase } from '../config/database.js'
import { env } from '../config/keys.js'
import logger from '../config/logger.js'

/**
 * Email marketing with Brevo (Admin → Email marketing).
 *
 * - Contacts: people who agreed to marketing emails, with their order details as Brevo
 *   contact fields (ORDERS_COUNT, TOTAL_SPENT, LAST_ORDER_DATE …) for segments.
 * - Events: checkout_started, order_paid, order_delivered. Brevo automations use them
 *   (abandoned checkout, thank-you/review, win-back); Brevo does the waiting, so the
 *   server needs no hourly job.
 * - Everything is OFF until switched on, and only people who agreed to marketing get anything.
 * - Never throws into the shop: failures are logged and shown on the admin page.
 */

const API = 'https://api.brevo.com/v3'
const headers = () => ({ 'api-key': env.BREVO_API_KEY, 'Content-Type': 'application/json', Accept: 'application/json' })
const TIMEOUT = 4000

/** Brevo contact fields this site fills in (created once with "Set up Brevo fields"). */
export const CONTACT_FIELDS: { name: string; type: 'text' | 'float' | 'date' }[] = [
  { name: 'ORDERS_COUNT', type: 'float' },
  { name: 'TOTAL_SPENT', type: 'float' },
  { name: 'FIRST_ORDER_DATE', type: 'date' },
  { name: 'LAST_ORDER_DATE', type: 'date' },
  { name: 'STATE', type: 'text' },
  { name: 'CITY', type: 'text' },
  { name: 'FAVOURITE_CATEGORY', type: 'text' },
  { name: 'SIGNUP_SOURCE', type: 'text' },
]

export interface EmailMarketingSettings {
  syncContacts: boolean
  checkoutEvents: boolean
  orderEvents: boolean
  fieldsReady: boolean
  webhookToken: string
  lastSyncAt: string | null
  lastSyncCount: number | null
  lastEventAt: string | null
  lastEventName: string | null
  lastError: string | null
  lastErrorAt: string | null
}

async function settings(): Promise<EmailMarketingSettings | null> {
  const { data, error } = await supabase.from('email_marketing').select('*').eq('id', 1).maybeSingle()
  if (error || !data) return null // migration 0013 not run yet: everything stays off
  return {
    syncContacts: data.sync_contacts,
    checkoutEvents: data.checkout_events,
    orderEvents: data.order_events,
    fieldsReady: data.fields_ready,
    webhookToken: data.webhook_token,
    lastSyncAt: data.last_sync_at,
    lastSyncCount: data.last_sync_count,
    lastEventAt: data.last_event_at,
    lastEventName: data.last_event_name,
    lastError: data.last_error,
    lastErrorAt: data.last_error_at,
  }
}

const brevoError = (err: unknown) => {
  const e = err as { response?: { status?: number; data?: { message?: string; code?: string } }; code?: string; message?: string }
  // Only Brevo's reply, never the request (it carries the api-key header)
  return e.response ? `Brevo ${e.response.status}: ${e.response.data?.message ?? e.response.data?.code ?? 'error'}` : e.code === 'ECONNABORTED' ? 'Brevo did not answer in time' : (e.message ?? 'Unknown error')
}

async function recordError(message: string) {
  logger.warn({ message }, 'Email marketing (Brevo) failed')
  await supabase.from('email_marketing').update({ last_error: message.slice(0, 300), last_error_at: new Date().toISOString() }).eq('id', 1)
}

const day = (iso: string | null) => (iso ? iso.slice(0, 10) : undefined)
const firstName = (full?: string | null) => full?.trim().split(/\s+/)[0]
const lastName = (full?: string | null) => full?.trim().split(/\s+/).slice(1).join(' ') || undefined

interface ContactRow {
  email: string
  source: string
  fullname: string | null
  orders_count: number
  total_spent: number
  first_order_at: string | null
  last_order_at: string | null
  state: string | null
  city: string | null
  favourite_category: string | null
}

const toAttributes = (c: ContactRow) =>
  Object.fromEntries(
    Object.entries({
      FIRSTNAME: firstName(c.fullname),
      LASTNAME: lastName(c.fullname),
      ORDERS_COUNT: c.orders_count,
      TOTAL_SPENT: c.total_spent,
      FIRST_ORDER_DATE: day(c.first_order_at),
      LAST_ORDER_DATE: day(c.last_order_at),
      STATE: c.state ?? undefined,
      CITY: c.city ?? undefined,
      FAVOURITE_CATEGORY: c.favourite_category ?? undefined,
      SIGNUP_SOURCE: c.source,
    }).filter(([, v]) => v !== undefined && v !== null && v !== '')
  )

const listIds = () => (env.BREVO_LIST_ID ? [Number(env.BREVO_LIST_ID)] : [])

export const BrevoMarketing = {
  settings,

  /** Creates the contact fields in Brevo. Safe to repeat (fields that exist are skipped). */
  async setUpFields(): Promise<{ ok: boolean; error?: string }> {
    for (const f of CONTACT_FIELDS) {
      try {
        await axios.post(`${API}/contacts/attributes/normal/${f.name}`, { type: f.type }, { headers: headers(), timeout: 8000 })
      } catch (err) {
        const e = err as { response?: { status?: number; data?: { message?: string } } }
        const exists = e.response?.status === 400 && /exist|unique|duplicate/i.test(e.response.data?.message ?? '')
        if (!exists) {
          const message = brevoError(err)
          await recordError(`Setting up field ${f.name}: ${message}`)
          return { ok: false, error: message }
        }
      }
    }
    await supabase.from('email_marketing').update({ fields_ready: true }).eq('id', 1)
    return { ok: true }
  },

  /**
   * Sends every person who agreed to marketing, with their order details, to Brevo in one import.
   * Brevo processes it in the background (a few minutes for thousands). Updates people already there;
   * never re-subscribes anyone who unsubscribed in Brevo.
   */
  async syncAll(opts: { force?: boolean } = {}): Promise<{ ok: boolean; count: number; error?: string }> {
    const s = await settings()
    if (!s || (!s.syncContacts && !opts.force)) return { ok: false, count: 0, error: 'Contact sync is off' }
    if (!s.fieldsReady) {
      const set = await BrevoMarketing.setUpFields()
      if (!set.ok) return { ok: false, count: 0, error: set.error }
    }
    const rows: ContactRow[] = []
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase.from('marketing_contacts').select('*').range(from, from + 999)
      if (error) return { ok: false, count: 0, error: error.message }
      rows.push(...((data ?? []) as ContactRow[]))
      if (!data || data.length < 1000) break
    }
    if (!rows.length) {
      await supabase.from('email_marketing').update({ last_sync_at: new Date().toISOString(), last_sync_count: 0 }).eq('id', 1)
      return { ok: true, count: 0 }
    }
    try {
      // Brevo's import takes up to 8 MB per call; 5,000 contacts is far under that
      for (let i = 0; i < rows.length; i += 5000) {
        await axios.post(
          `${API}/contacts/import`,
          {
            jsonBody: rows.slice(i, i + 5000).map(c => ({ email: c.email, attributes: toAttributes(c) })),
            ...(listIds().length ? { listIds: listIds() } : {}),
            updateExistingContacts: true,
            emptyContactsAttributes: false,
          },
          { headers: headers(), timeout: 20000 }
        )
      }
      await supabase
        .from('email_marketing')
        .update({ last_sync_at: new Date().toISOString(), last_sync_count: rows.length, last_error: null, last_error_at: null })
        .eq('id', 1)
      return { ok: true, count: rows.length }
    } catch (err) {
      const message = brevoError(err)
      await recordError(`Contact sync: ${message}`)
      return { ok: false, count: 0, error: message }
    }
  },

  /** Updates one person in Brevo straight away (after an order is paid, sign-up with consent). Only if they agreed. */
  async syncOne(email: string) {
    try {
      const s = await settings()
      if (!s?.syncContacts) return
      const { data } = await supabase.from('marketing_contacts').select('*').eq('email', email.trim().toLowerCase()).maybeSingle()
      if (!data) return // didn't agree to marketing, or unsubscribed
      await axios.post(
        `${API}/contacts`,
        { email: data.email, attributes: toAttributes(data as ContactRow), ...(listIds().length ? { listIds: listIds() } : {}), updateEnabled: true },
        { headers: headers(), timeout: TIMEOUT }
      )
    } catch (err) {
      await recordError(`Contact update: ${brevoError(err)}`)
    }
  },

  /**
   * Sends an event to Brevo for a person who agreed to marketing.
   * kind 'checkout' needs "Checkout events" on; 'order' needs "Order events" on.
   * force: the admin "Send test" (switches and consent skipped, to the admin's own email).
   */
  async event(
    kind: 'checkout' | 'order',
    name: 'checkout_started' | 'order_paid' | 'order_delivered',
    email: string,
    props: Record<string, unknown>,
    opts: { force?: boolean; contact?: Record<string, unknown> } = {}
  ): Promise<{ ok: boolean; error?: string }> {
    try {
      const s = await settings()
      if (!s) return { ok: false, error: 'Run migration 0013 first' }
      if (!opts.force) {
        if (kind === 'checkout' ? !s.checkoutEvents : !s.orderEvents) return { ok: false, error: 'Switched off' }
        const { data } = await supabase.from('marketing_contacts').select('email').eq('email', email.trim().toLowerCase()).maybeSingle()
        if (!data) return { ok: false, error: 'No marketing consent' }
      }
      await axios.post(
        `${API}/events`,
        {
          event_name: name,
          event_date: new Date().toISOString(),
          identifiers: { email_id: email.trim().toLowerCase() },
          ...(opts.contact && { contact_properties: opts.contact }),
          event_properties: props,
        },
        { headers: headers(), timeout: TIMEOUT }
      )
      await supabase.from('email_marketing').update({ last_event_at: new Date().toISOString(), last_event_name: name }).eq('id', 1)
      return { ok: true }
    } catch (err) {
      const message = brevoError(err)
      await recordError(`Event ${name}: ${message}`)
      return { ok: false, error: message }
    }
  },

  /** Brevo webhook: someone unsubscribed, complained or bounced hard. They're never emailed or re-added again. */
  async optOut(email: string) {
    const e = email.trim().toLowerCase()
    const now = new Date().toISOString()
    await Promise.all([
      supabase.from('newsletter_subscribers').update({ unsubscribed_at: now }).ilike('email', e).is('unsubscribed_at', null),
      supabase.from('users').update({ marketing_opt_in: false, marketing_opted_out_at: now }).ilike('email', e),
    ])
  },
}

/** Order lines as event properties: what an abandoned-checkout or thank-you email shows. */
export const orderItemsForEmail = (items: { product_name: string; product_slug: string; size: string; color: string; unit_price: number; quantity: number; image_url?: string | null }[]) =>
  items.map(i => ({
    name: i.product_name,
    size: i.size,
    colour: i.color,
    price: i.unit_price,
    quantity: i.quantity,
    image: i.image_url ?? undefined,
    url: `${env.CLIENT_URL.replace(/\/+$/, '')}/products/${i.product_slug}`,
  }))

import { timingSafeEqual } from 'node:crypto'
import type { Request, Response } from 'express'
import { supabase } from '../config/database.js'
import logger from '../config/logger.js'
import { AppError, sendSuccess } from '../lib/responseHandler.js'
import tryCatchWrapper from '../lib/tryCatchWrapper.js'
import type { StaffContext } from '../middlewares/auth.middleware.js'
import { BrevoMarketing, orderItemsForEmail } from '../services/brevo-marketing.service.js'

/** GET /admin/email-marketing: switches, status and how many people agreed to marketing. */
export const getEmailMarketing = tryCatchWrapper(async (_req: Request, res: Response) => {
  const s = await BrevoMarketing.settings()
  if (!s) throw new AppError('Run migration 0013 (email marketing) in Supabase first', 500)
  const { count } = await supabase.from('marketing_contacts').select('email', { count: 'exact', head: true })
  sendSuccess(res, 200, 'Email marketing', { ...s, consentedContacts: count ?? 0 })
})

/** PUT /admin/email-marketing { syncContacts?, checkoutEvents?, orderEvents? } */
export const updateEmailMarketing = tryCatchWrapper(async (req: Request, res: Response) => {
  const b = req.body as { syncContacts?: boolean; checkoutEvents?: boolean; orderEvents?: boolean }
  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() }
  if (b.syncContacts !== undefined) patch.sync_contacts = b.syncContacts
  if (b.checkoutEvents !== undefined) patch.checkout_events = b.checkoutEvents
  if (b.orderEvents !== undefined) patch.order_events = b.orderEvents
  const { error } = await supabase.from('email_marketing').update(patch).eq('id', 1)
  if (error) throw new AppError(error.message, 400)

  // Switching contact sync on: create the Brevo fields and send everyone who agreed, straight away
  if (b.syncContacts === true) {
    const r = await BrevoMarketing.syncAll()
    if (!r.ok) throw new AppError(`Saved, but the first sync failed: ${r.error}`, 400)
    return sendSuccess(res, 200, `Contact sync is on: ${r.count} contact${r.count === 1 ? '' : 's'} sent to Brevo (Brevo takes a few minutes to show them)`)
  }
  sendSuccess(res, 200, 'Saved')
})

/** POST /admin/email-marketing/sync: send everyone again now. */
export const syncNow = tryCatchWrapper(async (_req: Request, res: Response) => {
  const r = await BrevoMarketing.syncAll()
  if (!r.ok) throw new AppError(r.error ?? 'Sync failed', 400)
  sendSuccess(res, 200, `${r.count} contact${r.count === 1 ? '' : 's'} sent to Brevo (Brevo takes a few minutes to show them)`, { count: r.count })
})

/**
 * POST /admin/email-marketing/test { event }: sends a sample event to YOUR email, so you can
 * build and test the Brevo automation before turning events on for customers.
 */
export const sendTest = tryCatchWrapper(async (req: Request, res: Response) => {
  const staff = res.locals.staff as StaffContext
  const { event, email } = req.body as { event: 'checkout_started' | 'order_paid' | 'order_delivered'; email?: string }
  // Test address typed on the page, or the staff member's own email when left empty
  const to = email || staff.email
  const isOwn = to === staff.email.toLowerCase()
  const sample = orderItemsForEmail([{ product_name: 'Adaeze Linen Wrap Dress', product_slug: 'adaeze-linen-wrap-dress', size: '12', color: 'Sand', unit_price: 38500, quantity: 1 }])
  const r = await BrevoMarketing.event(
    event === 'checkout_started' ? 'checkout' : 'order',
    event,
    to,
    { order_number: 'FBI-TEST01', total: 42000, currency: 'NGN', item_count: 1, items: sample, test: true, ...(event === 'checkout_started' && { checkout_url: 'https://www.fbicollections.com/cart' }) },
    { force: true, ...(isOwn && { contact: { FIRSTNAME: staff.fullname.split(/\s+/)[0] } }) }
  )
  if (!r.ok) throw new AppError(`Test failed: ${r.error}`, 400)
  sendSuccess(res, 200, `Test "${event}" sent to ${to}. In Brevo it shows under that contact's activity.`)
})

const safeEqual = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))

/**
 * POST /v1/email/brevo-webhook?token=…  (set up once in Brevo → Webhooks; the URL is on the admin page)
 * Unsubscribes, spam complaints and hard bounces: that person is never emailed or re-added again.
 * Always on: it only ever stops emails.
 */
export const brevoWebhook = tryCatchWrapper(async (req: Request, res: Response) => {
  const s = await BrevoMarketing.settings()
  const token = typeof req.query.token === 'string' ? req.query.token : ''
  if (!s || !token || !safeEqual(token, s.webhookToken)) return res.status(401).json({ ok: false })
  const items = Array.isArray(req.body) ? req.body : [req.body]
  let n = 0
  for (const it of items as { event?: string; email?: string }[]) {
    const ev = String(it?.event ?? '').toLowerCase().replace(/[^a-z]/g, '')
    if (it?.email && ['unsubscribed', 'unsubscribe', 'spam', 'complaint', 'hardbounce', 'blocked'].includes(ev)) {
      await BrevoMarketing.optOut(it.email)
      n++
    }
  }
  if (n) logger.info({ n }, 'Brevo webhook: marketing opt-outs recorded')
  res.status(200).json({ ok: true })
})

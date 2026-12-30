import axios from 'axios'
import type { Request, Response } from 'express'
import { supabase } from '../config/database.js'
import { env } from '../config/keys.js'
import logger from '../config/logger.js'
import { sendSuccess } from '../lib/responseHandler.js'
import tryCatchWrapper from '../lib/tryCatchWrapper.js'
import { BrevoMarketing } from '../services/brevo-marketing.service.js'

/** Adds the email to the Brevo list (if BREVO_LIST_ID is set). Failures are logged, never shown. */
const syncToBrevo = async (email: string) => {
  if (!env.BREVO_LIST_ID) return false
  try {
    await axios.post(
      'https://api.brevo.com/v3/contacts',
      { email, listIds: [Number(env.BREVO_LIST_ID)], updateEnabled: true },
      { headers: { 'api-key': env.BREVO_API_KEY, 'Content-Type': 'application/json' }, timeout: 8000 }
    )
    return true
  } catch (err) {
    logger.warn({ status: (err as { response?: { status?: number } }).response?.status }, 'Brevo contact sync failed')
    return false
  }
}

/** Public: subscribe. Always answers the same way, so it can't be used to check who's subscribed. */
export const subscribe = tryCatchWrapper(async (req: Request, res: Response) => {
  const { email, source } = req.body as { email: string; source: string }
  const { data: existing } = await supabase.from('newsletter_subscribers').select('id, brevo_synced, unsubscribed_at').eq('email', email).maybeSingle()
  if (!existing) {
    await supabase.from('newsletter_subscribers').insert({ email, source })
  } else if (existing.unsubscribed_at) {
    await supabase.from('newsletter_subscribers').update({ unsubscribed_at: null }).eq('id', existing.id)
  }
  // Signed-in shoppers: tick their marketing consent too.
  if (req.session.userId) await supabase.from('users').update({ marketing_opt_in: true }).eq('id', req.session.userId)

  // Awaited: Vercel may freeze the function once the response is sent.
  if (!existing?.brevo_synced && (await syncToBrevo(email))) {
    await supabase.from('newsletter_subscribers').update({ brevo_synced: true }).eq('email', email)
  }
  await BrevoMarketing.syncOne(email)
  sendSuccess(res, 200, "You're on the list — look out for our next drop.")
})

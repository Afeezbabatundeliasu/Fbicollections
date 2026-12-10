import { supabase } from '../config/database.js'
import logger from '../config/logger.js'
import sendEmail from '../email/send-email.js'

const MAX_RETRIES = 5
const BATCH = 25

/** Retries emails Brevo rejected earlier (daily on Hobby; every 15 min on Pro). Backoff: 5m → 10m → 20m → 40m → 80m, then marked failed. */
export const processEmailQueue = async () => {
  const { data: due, error } = await supabase
    .from('email_queue')
    .select('*')
    .eq('status', 'queued')
    .lte('next_retry_at', new Date().toISOString())
    .order('priority')
    .order('created_at')
    .limit(BATCH)
  if (error) throw new Error(error.message)

  let sent = 0
  let failed = 0
  for (const item of due ?? []) {
    const result = await sendEmail({ to: item.to_email, subject: item.subject, html: item.html })
    if (result.success) {
      sent++
      await supabase.from('email_queue').update({ status: 'sent' }).eq('id', item.id)
      continue
    }
    const retryCount = item.retry_count + 1
    const giveUp = retryCount >= MAX_RETRIES
    if (giveUp) failed++
    await supabase
      .from('email_queue')
      .update({
        retry_count: retryCount,
        status: giveUp ? 'failed' : 'queued',
        last_error: result.error ?? null,
        next_retry_at: new Date(Date.now() + 5 * 60 * 1000 * 2 ** retryCount).toISOString(),
      })
      .eq('id', item.id)
  }
  logger.info({ processed: due?.length ?? 0, sent, failed }, 'Email queue processed')
  return { processed: due?.length ?? 0, sent, failed }
}

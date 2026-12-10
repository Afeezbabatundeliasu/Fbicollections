import axios from 'axios'
import { env } from '../config/keys.js'
import logger from '../config/logger.js'

const BREVO_API_URL = 'https://api.brevo.com/v3/smtp/email'

export interface SendEmailOptions {
  to: string | string[]
  subject: string
  html: string
  attachments?: { filename: string; content: Buffer | string }[]
}

export interface SendEmailResult {
  success: boolean
  messageId?: string
  error?: string
}

const toTextFallback = (html: string): string =>
  html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#8358;/g, '₦')
    .replace(/\s+/g, ' ')
    .trim()

/** Low-level Brevo send. Never throws — callers decide whether to queue a retry. */
export const sendEmail = async ({ to, subject, html, attachments }: SendEmailOptions): Promise<SendEmailResult> => {
  try {
    const payload: Record<string, unknown> = {
      sender: { name: env.EMAIL_SENDER_NAME || 'FBI Collections', email: env.EMAIL_OWNER || 'hello@fbicollections.com' },
      to: (Array.isArray(to) ? to : [to]).map(email => ({ email })),
      subject,
      htmlContent: html,
      textContent: toTextFallback(html),
    }
    // Customers who hit "Reply" reach the support inbox, not the sending address.
    if (env.EMAIL_REPLY_TO) payload.replyTo = { email: env.EMAIL_REPLY_TO, name: env.EMAIL_SENDER_NAME || 'FBI Collections' }
    if (attachments?.length) {
      payload.attachment = attachments.map(a => ({
        name: a.filename,
        content: (typeof a.content === 'string' ? Buffer.from(a.content) : a.content).toString('base64'),
      }))
    }

    const { data } = await axios.post(BREVO_API_URL, payload, {
      headers: { 'api-key': env.BREVO_API_KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
      timeout: 15000,
    })
    logger.debug({ messageId: data.messageId, subject }, 'Email sent via Brevo')
    return { success: true, messageId: data.messageId }
  } catch (error) {
    // Log ONLY status + Brevo's reply — the full axios error contains the api-key header.
    const err = error as { message?: string; response?: { status?: number; data?: unknown } }
    logger.error({ status: err.response?.status, details: err.response?.data, subject }, 'Brevo email failed')
    return { success: false, error: err.response?.data ? JSON.stringify(err.response.data) : err.message }
  }
}

export default sendEmail

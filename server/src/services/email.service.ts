import { supabase } from '../config/database.js'
import { orderAlertEmail } from '../config/keys.js'
import logger from '../config/logger.js'
import sendEmail from '../email/send-email.js'
import { SettingsModel } from '../models/settings.js'
import {
  adminNewOrderTemplate,
  dailySummaryTemplate,
  staffInviteTemplate,
  type DailySummaryData,
  orderConfirmationTemplate,
  orderStatusTemplate,
  otpTemplate,
  type OrderEmailData,
} from '../lib/emailTemplates.js'

type Priority = 'high' | 'normal'

/**
 * Every email goes out immediately via Brevo; if Brevo fails it lands in the
 * email_queue table and the cron (jobs/emailCron.ts) retries with backoff.
 * Callers never fail because an email didn't send.
 */
const deliver = async (to: string, subject: string, html: string, priority: Priority = 'normal') => {
  const result = await sendEmail({ to, subject, html })
  if (result.success) return { sent: true, queued: false }

  const { error } = await supabase.from('email_queue').insert({
    to_email: to,
    subject,
    html,
    priority,
    last_error: result.error ?? null,
    next_retry_at: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
  })
  if (error) logger.error({ err: error }, 'Could not queue failed email')
  return { sent: false, queued: !error }
}

export class EmailService {
  static sendOtp(email: string, name: string, code: string, purpose: 'verify_email' | 'reset_password' | 'guest_orders') {
    const subject = {
      verify_email: `${code} is your FBI Collections code`,
      reset_password: 'Reset your FBI Collections password',
      guest_orders: 'Your FBI Collections order code',
    }[purpose]
    return deliver(email, subject, otpTemplate(name, code, purpose), 'high')
  }

  static sendOrderConfirmation(email: string, data: OrderEmailData) {
    return deliver(email, `Order ${data.orderNumber} confirmed`, orderConfirmationTemplate(data), 'high')
  }

  static sendOrderStatus(
    email: string,
    fullname: string,
    orderNumber: string,
    status: 'shipped' | 'delivered' | 'cancelled' | 'refunded',
    extra?: { courier?: string | null; trackingNumber?: string | null; note?: string | null }
  ) {
    const subject = {
      shipped: `Order ${orderNumber} has shipped`,
      delivered: `Order ${orderNumber} was delivered`,
      cancelled: `Order ${orderNumber} was cancelled`,
      refunded: `Refund for order ${orderNumber}`,
    }[status]
    return deliver(email, subject, orderStatusTemplate(fullname, orderNumber, status, extra))
  }

  static async notifyAdminNewOrder(orderNumber: string, total: number, itemsCount: number) {
    const to = orderAlertEmail()
    if (!to) return { sent: false, queued: false }
    if (!(await SettingsModel.get().catch(() => null))?.notifyNewOrder) return { sent: false, queued: false }
    return deliver(to, `New order ${orderNumber}`, adminNewOrderTemplate(orderNumber, total, itemsCount))
  }

  static sendStaffInvite(email: string, inviterName: string, roleLabel: string, link: string) {
    return deliver(email, `${inviterName} invited you to FBI Collections admin`, staffInviteTemplate(inviterName, roleLabel, link), 'high')
  }

  static sendDailySummary(to: string, data: DailySummaryData) {
    return deliver(to, `FBI today: ${data.orders} orders`, dailySummaryTemplate(data))
  }
}

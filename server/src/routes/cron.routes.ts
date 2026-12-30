import { Router } from 'express'
import { runDailySummary, runEmailQueue, runExpirePendingOrders } from '../controllers/cron.controller.js'
import { brevoWebhook } from '../controllers/email-marketing.controller.js'
import { paystackWebhook } from '../controllers/payment.controller.js'

/**
 * Lean routes mounted BEFORE session/CORS/rate-limit middleware:
 * crons and webhooks are server-to-server and must not create sessions.
 */
const router = Router()

router.get('/cron-email-queue', runEmailQueue)
router.get('/cron-expire-pending-orders', runExpirePendingOrders)
router.get('/cron-daily-summary', runDailySummary)
router.post('/v1/payments/paystack/webhook', paystackWebhook)
// Brevo: unsubscribes / spam complaints / hard bounces (URL with its token is on Admin → Email marketing)
router.post('/v1/email/brevo-webhook', brevoWebhook)

export default router

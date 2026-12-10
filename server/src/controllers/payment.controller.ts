import type { Request, Response } from 'express'
import logger from '../config/logger.js'
import { PaystackService } from '../services/paystack.service.js'
import { OrderService } from '../services/order.service.js'

/**
 * POST /payments/paystack/webhook — set this URL in Paystack Dashboard →
 * Settings → API Keys & Webhooks. Always 200s quickly once the signature is
 * valid; Paystack retries on non-2xx, and confirmPayment is idempotent anyway.
 */
export const paystackWebhook = async (req: Request, res: Response) => {
  const signature = req.headers['x-paystack-signature'] as string | undefined
  if (!PaystackService.isValidSignature(req.rawBody, signature)) {
    logger.warn('Paystack webhook with invalid signature')
    res.sendStatus(401)
    return
  }

  const event = req.body as { event: string; data?: { reference?: string } }
  if (event.event === 'charge.success' && event.data?.reference) {
    try {
      await OrderService.confirmPayment(event.data.reference)
    } catch (err) {
      logger.error({ err, reference: event.data.reference }, 'Webhook payment confirmation failed')
      res.sendStatus(500) // let Paystack retry
      return
    }
  }
  res.sendStatus(200)
}

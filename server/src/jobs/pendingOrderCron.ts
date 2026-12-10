import logger from '../config/logger.js'
import { OrderModel } from '../models/order.js'
import { OrderService } from '../services/order.service.js'

/**
 * Runs daily (switch to hourly on Vercel Pro): orders left "pending" for 2h+ are either paid (webhook was missed →
 * confirm them now) or abandoned (→ mark failed so they leave the queue).
 * Stock is never held by pending orders, so nothing needs releasing.
 */
export const expirePendingOrders = async () => {
  const stale = await OrderModel.findStalePending(120)
  let confirmed = 0
  let expired = 0

  for (const order of stale) {
    try {
      const result = await OrderService.confirmPayment(order.paystack_reference)
      if (result.status === 'pending') {
        await OrderModel.setStatus(order.id, 'failed', 'Payment not completed — order expired')
        expired++
      } else {
        confirmed++
      }
    } catch (err) {
      // Paystack returns an error for references that never reached a payment
      // attempt. After 24h, treat those as abandoned too.
      const ageHours = (Date.now() - new Date(order.created_at).getTime()) / 3_600_000
      if (ageHours >= 24) {
        await OrderModel.setStatus(order.id, 'failed', 'Payment not started — order expired')
        expired++
      } else {
        logger.warn({ err, orderId: order.id }, 'Could not resolve stale pending order')
      }
    }
  }
  logger.info({ checked: stale.length, confirmed, expired }, 'Pending orders swept')
  return { checked: stale.length, confirmed, expired }
}

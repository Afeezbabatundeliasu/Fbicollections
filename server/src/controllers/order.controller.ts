import type { Request, Response } from 'express'
import { AppError, sendSuccess } from '../lib/responseHandler.js'
import tryCatchWrapper from '../lib/tryCatchWrapper.js'
import { OrderModel, toApiOrder } from '../models/order.js'
import { UserModel } from '../models/user.js'
import { OrderService, quoteCart } from '../services/order.service.js'

/** POST /cart/quote — live prices, stock and delivery for the cart and checkout summary. */
export const getCartQuote = tryCatchWrapper(async (req: Request, res: Response) => {
  const { items, state, area, street, deliveryMethod, discountCode, email } = req.body
  const { discountId: _id, ...quote } = await quoteCart(items, { state, area, street, method: deliveryMethod, discountCode, email })
  void _id
  sendSuccess(res, 200, 'Quote', quote)
})

/** POST /orders/checkout — guest or signed-in. Returns what the client needs to open Paystack. */
export const checkout = tryCatchWrapper(async (req: Request, res: Response) => {
  // The storefront proxies /api/v1 to this server, so the shopper's IP is the first one in the forwarded chain.
  // Only used to help ad platforms match the Purchase (spoofing it gains nothing).
  const fwd = (req.get('x-vercel-forwarded-for') || req.get('x-forwarded-for') || '').split(',')[0]?.trim()
  const result = await OrderService.startCheckout(req.body, req.session.userId, { ip: fwd || req.ip, userAgent: req.get('user-agent'), origin: req.get('origin') })
  sendSuccess(res, 201, 'Order created', result)
})

/**
 * GET /orders/reference/:reference — polled by /checkout/callback. Re-verifies
 * with Paystack on each call while still pending. Possession of the random
 * reference is the access check here (it's only ever shown to the payer).
 */
export const getOrderByReference = tryCatchWrapper(async (req: Request, res: Response) => {
  const reference = String(req.params.reference)
  let order
  try {
    order = await OrderService.confirmPayment(reference)
  } catch (err) {
    // Paystack hiccup while verifying: return the order as it stands so the
    // callback page keeps polling instead of erroring out.
    if ((err as AppError).statusCode === 404) throw err
    order = await OrderModel.findByReference(reference)
    if (!order) throw new AppError('Order not found', 404)
  }
  sendSuccess(res, 200, 'Order', toApiOrder(order))
})

export const listMyOrders = tryCatchWrapper(async (req: Request, res: Response) => {
  const user = await UserModel.findById(req.session.userId!)
  if (!user) throw new AppError('Account not found', 404)
  sendSuccess(res, 200, 'Orders', await OrderModel.listForUser(user.id, user.email))
})

export const getMyOrder = tryCatchWrapper(async (req: Request, res: Response) => {
  const user = await UserModel.findById(req.session.userId!)
  const order = await OrderModel.findByNumber(String(req.params.orderNumber).toUpperCase())
  if (!user || !order || (order.user_id !== user.id && order.email !== user.email)) {
    throw new AppError('Order not found', 404)
  }
  sendSuccess(res, 200, 'Order', toApiOrder(order))
})

/** POST /orders/track — guest tracking with email + order number (both must match). */
export const trackOrder = tryCatchWrapper(async (req: Request, res: Response) => {
  const order = await OrderModel.findByNumber(req.body.orderNumber)
  if (!order || order.email.toLowerCase() !== req.body.email || order.status === 'pending') {
    throw new AppError('We could not find an order with those details. Check the order number in your confirmation email.', 404)
  }
  sendSuccess(res, 200, 'Order', toApiOrder(order))
})

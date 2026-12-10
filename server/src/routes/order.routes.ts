import { Router } from 'express'
import { createReturnRequest } from '../controllers/admin-orders.controller.js'
import { returnCreateSchema } from '../lib/adminSchemas.js'
import * as orders from '../controllers/order.controller.js'
import { cartQuoteSchema, checkoutSchema, guestOrderLookupSchema } from '../lib/schemaValidation.js'
import { verifySession } from '../middlewares/auth.middleware.js'
import { authLimiter } from '../middlewares/rateLimit.middleware.js'
import { validate } from '../middlewares/schema.middleware.js'

const router = Router()

router.post('/cart/quote', validate(cartQuoteSchema), orders.getCartQuote)
router.post('/orders/checkout', validate(checkoutSchema), orders.checkout)
router.get('/orders/reference/:reference', orders.getOrderByReference)
router.post('/orders/track', authLimiter, validate(guestOrderLookupSchema), orders.trackOrder)
router.get('/orders/mine', verifySession, orders.listMyOrders)
router.get('/orders/mine/:orderNumber', verifySession, orders.getMyOrder)
router.post('/orders/mine/:orderNumber/returns', verifySession, validate(returnCreateSchema), createReturnRequest)

export default router

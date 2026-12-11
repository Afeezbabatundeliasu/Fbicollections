import { Router } from 'express'
import { listCategories, listDeliveryZones } from '../controllers/product.controller.js'
import { acceptInvite, getPublishedContent, lookupInvite, recordVisit } from '../controllers/admin-store.controller.js'
import { publicConfig as marketingConfig } from '../controllers/marketing.controller.js'
import { subscribe } from '../controllers/newsletter.controller.js'
import { acceptInviteSchema } from '../lib/adminSchemas.js'
import { newsletterSchema } from '../lib/schemaValidation.js'
import { cacheMiddleware } from '../middlewares/cache.middleware.js'
import { authLimiter } from '../middlewares/rateLimit.middleware.js'
import { validate } from '../middlewares/schema.middleware.js'

const router = Router()

router.get('/categories', cacheMiddleware('categories', 3600), listCategories)
router.get('/delivery-zones', cacheMiddleware('delivery', 3600), listDeliveryZones)
router.get('/content/:key', cacheMiddleware('content', 600), getPublishedContent)
// Public pixel IDs for the storefront (tokens never leave the server)
router.get('/marketing/config', cacheMiddleware('marketing', 600), marketingConfig)
router.post('/visit', recordVisit)
router.post('/newsletter', authLimiter, validate(newsletterSchema), subscribe)
router.get('/staff-invites/lookup', authLimiter, lookupInvite)
router.post('/staff-invites/accept', authLimiter, validate(acceptInviteSchema), acceptInvite)

export default router

import { Router } from 'express'
import * as products from '../controllers/product.controller.js'
import { createReview } from '../controllers/user.controller.js'
import { productQuerySchema, reviewSchema } from '../lib/schemaValidation.js'
import { verifySession } from '../middlewares/auth.middleware.js'
import { cacheMiddleware } from '../middlewares/cache.middleware.js'
import { validate } from '../middlewares/schema.middleware.js'

const router = Router()

router.get('/', validate(productQuerySchema, 'query'), cacheMiddleware('products', 120), products.listProducts)
router.get('/facets', cacheMiddleware('products', 600), products.getFacets)
router.get('/:slug', cacheMiddleware('products', 120), products.getProduct)
router.get('/:slug/related', cacheMiddleware('products', 600), products.getRelated)
router.get('/:slug/reviews', cacheMiddleware('products', 300), products.getProductReviews)
router.post('/:slug/reviews', verifySession, validate(reviewSchema), createReview)

export default router

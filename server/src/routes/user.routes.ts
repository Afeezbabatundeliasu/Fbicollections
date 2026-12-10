import { Router } from 'express'
import * as users from '../controllers/user.controller.js'
import { addressSchema } from '../lib/schemaValidation.js'
import { verifySession } from '../middlewares/auth.middleware.js'
import { validate } from '../middlewares/schema.middleware.js'
import { uploadImages } from '../middlewares/upload.middleware.js'

const router = Router()
router.use(verifySession)

router.get('/wishlist', users.getWishlist)
router.put('/wishlist/:productId', users.addToWishlist)
router.delete('/wishlist/:productId', users.removeFromWishlist)

router.get('/addresses', users.listAddresses)
router.post('/addresses', validate(addressSchema), users.createAddress)
router.put('/addresses/:id', validate(addressSchema), users.updateAddress)
router.delete('/addresses/:id', users.deleteAddress)

router.post('/avatar', uploadImages.single('image'), users.uploadAvatar)

export default router

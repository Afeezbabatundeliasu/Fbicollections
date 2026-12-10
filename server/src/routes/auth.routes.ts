import { Router } from 'express'
import * as auth from '../controllers/auth.controller.js'
import { verifySession } from '../middlewares/auth.middleware.js'
import { authLimiter, otpLimiter } from '../middlewares/rateLimit.middleware.js'
import { validate } from '../middlewares/schema.middleware.js'
import {
  changePasswordSchema,
  emailOnlySchema,
  googleAuthSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  updateProfileSchema,
  verifyEmailSchema,
} from '../lib/schemaValidation.js'

const router = Router()

router.post('/register', authLimiter, validate(registerSchema), auth.register)
router.post('/verify-email', authLimiter, validate(verifyEmailSchema), auth.verifyEmail)
router.post('/resend-verification', otpLimiter, validate(emailOnlySchema), auth.resendVerification)
router.post('/login', authLimiter, validate(loginSchema), auth.login)
router.post('/google', authLimiter, validate(googleAuthSchema), auth.googleAuth)
router.post('/logout', auth.logout)
router.post('/logout-all', verifySession, auth.logoutAll)
router.get('/me', auth.me)
router.post('/forgot-password', otpLimiter, validate(emailOnlySchema), auth.forgotPassword)
router.post('/reset-password', authLimiter, validate(resetPasswordSchema), auth.resetPassword)
router.patch('/me', verifySession, validate(updateProfileSchema), auth.updateProfile)
router.post('/change-password', verifySession, authLimiter, validate(changePasswordSchema), auth.changePassword)

export default router

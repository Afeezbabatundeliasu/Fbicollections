import bcrypt from 'bcryptjs'
import type { Request, Response } from 'express'
import { AppError, sendError, sendSuccess } from '../lib/responseHandler.js'
import { REMEMBER_ME_MS, SESSION_COOKIE, sessionCookieOptions } from '../config/session.js'
import tryCatchWrapper from '../lib/tryCatchWrapper.js'
import { OtpModel } from '../models/otp.js'
import { sanitizeUser, UserModel, type UserRow } from '../models/user.js'
import { EmailService } from '../services/email.service.js'
import { GoogleAuthService } from '../services/google-auth.service.js'
import { BrevoMarketing } from '../services/brevo-marketing.service.js'

const BCRYPT_ROUNDS = 12

/**
 * Regenerates the session id on login (prevents session fixation), then stores who's signed in.
 * remember=false → cookie ends when the browser closes; remember=true → cookie lasts REMEMBER_ME_MS.
 */
const startSession = (req: Request, user: UserRow, remember = false): Promise<void> =>
  new Promise((resolve, reject) => {
    req.session.regenerate(err => {
      if (err) return reject(err)
      req.session.userId = user.id
      req.session.role = user.role
      req.session.authAt = Date.now()
      req.session.remember = remember
      if (remember) req.session.cookie.maxAge = REMEMBER_ME_MS
      req.session.save(saveErr => (saveErr ? reject(saveErr) : resolve()))
    })
  })

/** Deletes the session row, then tells the browser to drop the cookie. */
const endSession = async (req: Request, res: Response) => {
  await new Promise<void>(resolve => req.session.destroy(() => resolve()))
  res.clearCookie(SESSION_COOKIE, sessionCookieOptions)
}

export const register = tryCatchWrapper(async (req: Request, res: Response) => {
  const { fullname, email, phone, password, marketingOptIn } = req.body
  const existing = await UserModel.findByEmail(email)

  if (existing?.email_verified) {
    throw new AppError('An account with this email already exists. Sign in instead.', 409)
  }

  const password_hash = await bcrypt.hash(password, BCRYPT_ROUNDS)
  const user = existing
    ? await UserModel.update(existing.id, { fullname, phone: phone ?? null, password_hash, marketing_opt_in: marketingOptIn })
    : await UserModel.create({ fullname, email, phone: phone ?? null, password_hash, marketing_opt_in: marketingOptIn })

  const code = await OtpModel.issue(user.email, 'verify_email')
  await EmailService.sendOtp(user.email, user.fullname, code, 'verify_email')

  sendSuccess(res, 201, 'We sent a 6-digit code to your email', { email: user.email })
})

export const verifyEmail = tryCatchWrapper(async (req: Request, res: Response) => {
  const { email, code } = req.body
  const user = await UserModel.findByEmail(email)
  if (!user) throw new AppError('That code is incorrect. Check the email and try again.', 400)

  await OtpModel.consume(user.email, 'verify_email', code)
  const verified = await UserModel.update(user.id, { email_verified: true })
  // Email marketing: only if switched on and they ticked "send me offers"
  await BrevoMarketing.syncOne(verified.email)
  await startSession(req, verified)
  sendSuccess(res, 200, 'Email confirmed. Welcome to FBI Collections!', sanitizeUser(verified))
})

export const resendVerification = tryCatchWrapper(async (req: Request, res: Response) => {
  const user = await UserModel.findByEmail(req.body.email)
  // Same reply either way so this can't be used to discover which emails have accounts.
  if (user && !user.email_verified) {
    const code = await OtpModel.issue(user.email, 'verify_email')
    await EmailService.sendOtp(user.email, user.fullname, code, 'verify_email')
  }
  sendSuccess(res, 200, 'If that email needs confirming, a new code is on its way')
})

export const login = tryCatchWrapper(async (req: Request, res: Response) => {
  const { email, password, remember } = req.body
  const user = await UserModel.findByEmail(email)
  const invalid = 'Email or password is incorrect'

  if (!user) throw new AppError(invalid, 401)
  if (!user.password_hash) throw new AppError('This account uses Google sign-in. Continue with Google instead.', 400)
  if (!(await bcrypt.compare(password, user.password_hash))) throw new AppError(invalid, 401)

  if (!user.email_verified) {
    const code = await OtpModel.issue(user.email, 'verify_email')
    await EmailService.sendOtp(user.email, user.fullname, code, 'verify_email')
    return sendError(res, 403, 'Please confirm your email first. We just sent you a new code.', { needsVerification: true, email: user.email })
  }

  await startSession(req, user, remember)
  sendSuccess(res, 200, `Welcome back, ${user.fullname.split(' ')[0]}`, sanitizeUser(user))
})

export const googleAuth = tryCatchWrapper(async (req: Request, res: Response) => {
  const profile = await GoogleAuthService.verifyAccessToken(req.body.accessToken)

  let user = (await UserModel.findByGoogleId(profile.googleId)) ?? (await UserModel.findByEmail(profile.email))
  if (user) {
    // Link Google to an existing email account; Google has verified the address.
    user = await UserModel.update(user.id, {
      google_id: profile.googleId,
      email_verified: true,
      avatar_url: user.avatar_url ?? profile.avatarUrl,
    })
  } else {
    user = await UserModel.create({
      fullname: profile.fullname,
      email: profile.email,
      google_id: profile.googleId,
      avatar_url: profile.avatarUrl,
      email_verified: true,
    })
  }

  await startSession(req, user, req.body.remember)
  sendSuccess(res, 200, `Welcome, ${user.fullname.split(' ')[0]}`, sanitizeUser(user))
})

export const logout = tryCatchWrapper(async (req: Request, res: Response) => {
  await endSession(req, res)
  sendSuccess(res, 200, 'Signed out')
})

/** "Sign out everywhere": deletes every session row for this account, this one included. */
export const logoutAll = tryCatchWrapper(async (req: Request, res: Response) => {
  await UserModel.destroySessions(req.session.userId!)
  await endSession(req, res)
  sendSuccess(res, 200, 'Signed out on every device')
})

export const me = tryCatchWrapper(async (req: Request, res: Response) => {
  const user = req.session.userId ? await UserModel.findById(req.session.userId) : null
  if (!user) return sendError(res, 401, 'Not signed in')
  sendSuccess(res, 200, 'OK', sanitizeUser(user))
})

export const forgotPassword = tryCatchWrapper(async (req: Request, res: Response) => {
  const user = await UserModel.findByEmail(req.body.email)
  if (user) {
    const code = await OtpModel.issue(user.email, 'reset_password')
    await EmailService.sendOtp(user.email, user.fullname, code, 'reset_password')
  }
  sendSuccess(res, 200, 'If an account exists for that email, we sent a reset code')
})

export const resetPassword = tryCatchWrapper(async (req: Request, res: Response) => {
  const { email, code, password } = req.body
  const user = await UserModel.findByEmail(email)
  if (!user) throw new AppError('That code is incorrect. Check the email and try again.', 400)

  await OtpModel.consume(user.email, 'reset_password', code)
  const updated = await UserModel.update(user.id, { password_hash: await bcrypt.hash(password, BCRYPT_ROUNDS), email_verified: true })
  await UserModel.destroySessions(user.id) // sign out every other device
  await startSession(req, updated)
  sendSuccess(res, 200, 'Password updated. You are now signed in.', sanitizeUser(updated))
})

export const updateProfile = tryCatchWrapper(async (req: Request, res: Response) => {
  const { fullname, phone, marketingOptIn } = req.body
  const user = await UserModel.update(req.session.userId!, {
    ...(fullname !== undefined && { fullname }),
    ...(phone !== undefined && { phone }),
    ...(marketingOptIn !== undefined && { marketing_opt_in: marketingOptIn }),
  })
  sendSuccess(res, 200, 'Profile updated', sanitizeUser(user))
})

export const changePassword = tryCatchWrapper(async (req: Request, res: Response) => {
  const user = await UserModel.findById(req.session.userId!)
  if (!user) throw new AppError('Account not found', 404)
  if (user.password_hash && !(await bcrypt.compare(req.body.currentPassword, user.password_hash))) {
    throw new AppError('Your current password is incorrect', 400, [{ path: 'currentPassword', message: 'Incorrect password' }])
  }
  await UserModel.update(user.id, { password_hash: await bcrypt.hash(req.body.newPassword, BCRYPT_ROUNDS) })
  await UserModel.destroySessions(user.id, req.sessionID)
  sendSuccess(res, 200, 'Password changed. Other devices have been signed out.')
})

import type { Request } from 'express'
import { ipKeyGenerator, rateLimit } from 'express-rate-limit'

const FIFTEEN_MINUTES = 15 * 60 * 1000

const keyGenerator = (req: Request): string =>
  req.session?.userId ? `user:${req.session.userId}` : `ip:${ipKeyGenerator(req.ip ?? 'unknown')}`

const limiter = (limit: number, windowMs: number, message: string) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator,
    message: { success: false, message },
  })

// Note: the default in-memory store is per serverless instance, so these are
// a speed bump, not a hard guarantee. Swap in a shared store if abuse shows up.
export const globalLimiter = limiter(300, FIFTEEN_MINUTES, 'Too many requests. Please slow down and try again.')
export const authLimiter = limiter(10, FIFTEEN_MINUTES, 'Too many attempts. Please wait a few minutes and try again.')
export const otpLimiter = limiter(5, FIFTEEN_MINUTES, 'Too many codes requested. Please wait a few minutes.')

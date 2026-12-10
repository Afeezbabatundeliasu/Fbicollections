import type { Request } from 'express'
import { env } from '../config/keys.js'

/**
 * Vercel Cron sends `Authorization: Bearer <CRON_SECRET>` automatically when
 * CRON_SECRET is set. `x-cron-secret` is accepted for manual curl testing.
 */
export const isAuthorizedCronCall = (req: Request): boolean => {
  if (req.headers.authorization === `Bearer ${env.CRON_SECRET}`) return true
  const manual = req.headers['x-cron-secret']
  return Boolean(manual) && manual === env.CRON_SECRET
}

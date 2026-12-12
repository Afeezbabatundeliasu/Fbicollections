import { env } from './keys.js'

/**
 * Web addresses the storefront runs on. Requests from these are accepted
 * (login, checkout, everything), and Paystack sends shoppers back to the same
 * one they paid from.
 *
 * - CLIENT_URL: the main address (used in emails). Set it to https://www.fbicollections.com
 * - ALLOWED_ORIGINS (optional): extra addresses, comma-separated,
 *   e.g. https://fbicollections.vercel.app
 * - The live domain (with and without www) and localhost are always allowed.
 */
export const normalizeOrigin = (url: string) => url.trim().replace(/\/+$/, '').toLowerCase()

export const allowedOrigins = [
  env.CLIENT_URL,
  ...String(env.ALLOWED_ORIGINS ?? '').split(','),
  'https://www.fbicollections.com',
  'https://fbicollections.com',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
]
  .filter(x => x && x.trim())
  .map(normalizeOrigin)
  .filter((x, i, all) => all.indexOf(x) === i)

export const isAllowedOrigin = (origin?: string | null) => Boolean(origin && allowedOrigins.includes(normalizeOrigin(origin)))

/** The storefront address this request came from, if it's one of ours; otherwise CLIENT_URL. */
export const storefrontUrl = (origin?: string | null) => (origin && isAllowedOrigin(origin) ? normalizeOrigin(origin) : normalizeOrigin(env.CLIENT_URL))
